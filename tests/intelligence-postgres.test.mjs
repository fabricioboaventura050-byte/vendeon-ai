import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const migration = await readFile(new URL("../migrations/20261209_02_test_vendeon_intelligence.sql", import.meta.url), "utf8");
const orgA = "20000000-0000-4000-8000-000000000001";
const orgB = "20000000-0000-4000-8000-000000000002";
const ownerA = "10000000-0000-4000-8000-000000000001";
const ownerB = "10000000-0000-4000-8000-000000000002";
const analystA = "10000000-0000-4000-8000-000000000003";
const agentA = "30000000-0000-4000-8000-000000000001";

async function createTestDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create schema vendeon_private;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table public.organizations (id uuid primary key, name text not null);
    create table public.organization_members (organization_id uuid references organizations(id), user_id uuid references auth.users(id), role text not null, primary key (organization_id,user_id));
    create table public.simulated_subscriptions (id uuid primary key default gen_random_uuid(), organization_id uuid references organizations(id), status text not null, plan text not null);
    create table public.products (id uuid primary key default gen_random_uuid(), organization_id uuid references organizations(id), name text not null, description text, price numeric not null default 0, active boolean not null default true);
    create function vendeon_private.user_has_org_role(p_organization_id uuid, p_roles text[]) returns boolean language sql security definer set search_path='' as $$ select exists(select 1 from public.organization_members m where m.organization_id=p_organization_id and m.user_id=(select auth.uid()) and m.role=any(p_roles)) $$;
    grant usage on schema public, auth, vendeon_private to authenticated, anon;
    grant execute on function auth.uid(), vendeon_private.user_has_org_role(uuid,text[]) to authenticated, anon;
    grant select on public.organizations, public.organization_members, public.simulated_subscriptions, public.products to authenticated;
    grant insert, update, delete on public.products to authenticated;
    alter table public.organization_members enable row level security;
    create policy member_self_read on public.organization_members for select to authenticated using (user_id=(select auth.uid()));
    alter table public.organizations enable row level security;
    create policy org_members_read on public.organizations for select to authenticated using (vendeon_private.user_has_org_role(id,array['owner','admin','agent','analyst']));
    alter table public.simulated_subscriptions enable row level security;
    create policy subscriptions_read on public.simulated_subscriptions for select to authenticated using (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst']));
    alter table public.products enable row level security;
    create policy products_all on public.products for all to authenticated using (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst'])) with check (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst']));
    insert into auth.users values ('${ownerA}'), ('${ownerB}'), ('${analystA}');
    insert into organizations values ('${orgA}','Empresa A'),('${orgB}','Empresa B');
    insert into organization_members values ('${orgA}','${ownerA}','owner'),('${orgB}','${ownerB}','owner'),('${orgA}','${analystA}','analyst');
  `);
  return db;
}

async function as(db, userId, callback) {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${userId}';`);
  try { return await callback(); }
  finally { await db.exec("reset role; reset request.jwt.claim.sub;"); }
}

test("PostgreSQL migration is idempotent and enforces tenant RLS, permissions, disabled AI and atomic quotas", async () => {
  const db = await createTestDatabase();
  try {
    await db.exec(migration);
    await db.exec(migration);
    const policies = await db.query("select tablename from pg_policies where schemaname='public' and tablename like 'intelligence_%' group by tablename");
    assert.equal(policies.rows.length, 5, "each intelligence table has RLS policies after replay");
    await as(db, ownerA, () => db.query("insert into intelligence_agents(id,organization_id,slug,name) values ($1,$2,'test','Agent A')", [agentA, orgA]));
    await as(db, ownerB, () => db.query("insert into intelligence_agents(organization_id,slug,name) values ($1,'test','Agent B')", [orgB]));

    assert.equal((await as(db, ownerB, () => db.query("select count(*)::int n from intelligence_agents where organization_id=$1", [orgA]))).rows[0].n, 0);
    assert.equal((await as(db, ownerA, () => db.query("select count(*)::int n from intelligence_agents where organization_id=$1", [orgB]))).rows[0].n, 0);
    await assert.rejects(as(db, ownerA, () => db.query("insert into intelligence_agents(organization_id,slug,name) values ($1,'cross','Cross')", [orgB])), /row-level security/i);
    await assert.rejects(as(db, analystA, () => db.query("insert into intelligence_agents(organization_id,slug,name) values ($1,'unauthorized','Unauthorized')", [orgA])), /row-level security/i);
    await assert.rejects(as(db, ownerA, () => db.query("insert into intelligence_agents(organization_id,slug,name,execution_enabled) values ($1,'enabled','Enabled',true)", [orgA])), /row-level security/i);
    await assert.rejects(as(db, ownerA, () => db.query("insert into intelligence_audit_events(organization_id,actor_id,action,resource_type) values ($1,$2,'agent.created','agent')", [orgA, ownerA])), /permission denied/i);
    const simulatedAudit = await as(db, analystA, () => db.query("select record_intelligence_audit_event($1,$2,'agent.simulated','agent',$3,'{\"intent\":\"general\"}'::jsonb) as id", [orgA, analystA, agentA]));
    assert.ok(simulatedAudit.rows[0].id, "analysts may append a validated simulation audit event");
    await assert.rejects(as(db, analystA, () => db.query("select record_intelligence_audit_event($1,$2,'agent.deleted','agent',$3,'{}'::jsonb)", [orgA, analystA, agentA])), /Forbidden/i);
    await assert.rejects(as(db, ownerA, () => db.query("select record_intelligence_audit_event($1,$2,'anything','agent',$3,'{}'::jsonb)", [orgA, ownerA, agentA])), /Invalid audit action/i);
    await assert.rejects(as(db, ownerA, () => db.query("insert into intelligence_usage_events(organization_id,mode) values ($1,'provider')", [orgA])), /permission denied|row-level security/i);

    await as(db, ownerA, () => db.query("insert into intelligence_usage_limits(organization_id,plan_code,monthly_token_limit) values ($1,'custom',15)", [orgA]));
    const accepted = await as(db, ownerA, () => db.query("select * from record_intelligence_simulation($1,$2,$3,5,5)", [orgA, agentA, ownerA]));
    assert.equal(accepted.rows[0].allowed, true);
    const blocked = await as(db, ownerA, () => db.query("select * from record_intelligence_simulation($1,$2,$3,4,2)", [orgA, agentA, ownerA]));
    assert.equal(blocked.rows[0].allowed, false);
    assert.equal(Number(blocked.rows[0].used_tokens), 10);
    await assert.rejects(as(db, ownerB, () => db.query("select * from record_intelligence_simulation($1,$2,$3,1,1)", [orgA, agentA, ownerB])), /Forbidden|Unauthorized/i);
    await assert.rejects(as(db, ownerA, () => db.query("select * from record_intelligence_simulation($1,$2,$3,0,1)", [orgA, agentA, ownerA])), /Invalid token estimate/i);
    const result = await db.query("select (select count(*)::int from intelligence_agents where organization_id=$1) agents, (select count(*)::int from intelligence_usage_events where organization_id=$1 and blocked) blocked", [orgA]);
    assert.deepEqual(result.rows[0], { agents: 1, blocked: 1 });
  } finally { await db.close(); }
});

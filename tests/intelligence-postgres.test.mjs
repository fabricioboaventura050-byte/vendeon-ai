import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { createProviderUsageCallbacks } from "../lib/intelligence/integrations.mjs";

const migration = await readFile(new URL("../migrations/20261209_04_test_vendeon_intelligence.sql", import.meta.url), "utf8");
const orgA = "20000000-0000-4000-8000-000000000001";
const orgB = "20000000-0000-4000-8000-000000000002";
const ownerA = "10000000-0000-4000-8000-000000000001";
const ownerB = "10000000-0000-4000-8000-000000000002";
const analystA = "10000000-0000-4000-8000-000000000003";
const multiCompanyUser = "10000000-0000-4000-8000-000000000004";
const agentA = "30000000-0000-4000-8000-000000000001";
const reservationKeys = ["40000000-0000-4000-8000-000000000001", "40000000-0000-4000-8000-000000000002", "40000000-0000-4000-8000-000000000003"];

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
    insert into auth.users values ('${ownerA}'), ('${ownerB}'), ('${analystA}'), ('${multiCompanyUser}');
    insert into organizations values ('${orgA}','Empresa A'),('${orgB}','Empresa B');
    insert into organization_members values ('${orgA}','${ownerA}','owner'),('${orgB}','${ownerB}','owner'),('${orgA}','${analystA}','analyst'),('${orgA}','${multiCompanyUser}','agent'),('${orgB}','${multiCompanyUser}','agent');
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
    const protectedTable = await db.query("select relrowsecurity from pg_class where oid='public.intelligence_provider_reservations'::regclass");
    assert.equal(protectedTable.rows[0].relrowsecurity, true, "provider reservation ledger has RLS enabled");
    await assert.rejects(as(db, ownerA, () => db.query("select * from intelligence_provider_reservations")), /permission denied/i);
    const policies = await db.query("select tablename from pg_policies where schemaname='public' and tablename like 'intelligence_%' group by tablename");
    assert.equal(policies.rows.length, 5, "each intelligence table has RLS policies after replay");
    await as(db, ownerA, () => db.query("insert into intelligence_agents(id,organization_id,slug,name) values ($1,$2,'test','Agent A')", [agentA, orgA]));
    await as(db, ownerB, () => db.query("insert into intelligence_agents(organization_id,slug,name) values ($1,'test','Agent B')", [orgB]));

    const multiMemberships = await as(db, multiCompanyUser, () => db.query("select organization_id from organization_members where user_id=$1 order by organization_id", [multiCompanyUser]));
    assert.deepEqual(multiMemberships.rows.map((row) => row.organization_id), [orgA, orgB], "multi-company member resolves both memberships without choosing one implicitly");
    assert.equal((await as(db, multiCompanyUser, () => db.query("select count(*)::int n from intelligence_agents where organization_id=$1", [orgA]))).rows[0].n, 1);
    assert.equal((await as(db, multiCompanyUser, () => db.query("select count(*)::int n from intelligence_agents where organization_id=$1", [orgB]))).rows[0].n, 1);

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

test("provider quota RPC serializes concurrent reservations, is idempotent, finalizes once and reconciles uncertain usage", async () => {
  const db = await createTestDatabase();
  try {
    await db.exec(migration);
    await db.exec(migration);
    await as(db, ownerA, () => db.query("insert into intelligence_agents(id,organization_id,slug,name) values ($1,$2,'live-test','Provider Test Agent')", [agentA, orgA]));
    await db.query("update public.intelligence_agents set execution_enabled=true where organization_id=$1 and id=$2", [orgA, agentA]);
    await as(db, ownerA, () => db.query("insert into intelligence_usage_limits(organization_id,plan_code,monthly_token_limit) values ($1,'custom',20)", [orgA]));

    const concurrent = await as(db, ownerA, () => Promise.all(reservationKeys.map((key) => db.query(
      "select * from reserve_intelligence_provider_usage($1,$2,$3,$4,'mock-model',4,4)", [orgA, agentA, ownerA, key],
    ))));
    const rows = concurrent.map((result) => result.rows[0]);
    assert.equal(rows.filter((row) => row.allowed).length, 2, "the 20-token org limit admits exactly two concurrent 8-token reservations");
    assert.equal(rows.filter((row) => row.reason === "quota_exceeded").length, 1);
    const accepted = rows.filter((row) => row.allowed);
    const first = accepted[0];
    const firstKey = reservationKeys[rows.indexOf(first)];
    const replay = await as(db, ownerA, () => db.query(
      "select * from reserve_intelligence_provider_usage($1,$2,$3,$4,'mock-model',4,4)", [orgA, agentA, ownerA, firstKey],
    ));
    assert.equal(replay.rows[0].allowed, false);
    assert.equal(replay.rows[0].replayed, true);
    assert.equal(replay.rows[0].reservation_id, first.reservation_id);

    const completed = await as(db, ownerA, () => db.query(
      "select * from finalize_intelligence_provider_usage($1,$2,$3,'completed',3,2)", [orgA, first.reservation_id, ownerA],
    ));
    assert.equal(completed.rows[0].status, "completed");
    assert.equal(completed.rows[0].reconciliation_required, false);
    const completedReplay = await as(db, ownerA, () => db.query(
      "select * from finalize_intelligence_provider_usage($1,$2,$3,'completed',3,2)", [orgA, first.reservation_id, ownerA],
    ));
    assert.equal(completedReplay.rows[0].replayed, true);
    assert.equal((await db.query("select count(*)::int n from intelligence_usage_events where provider_reservation_id=$1", [first.reservation_id])).rows[0].n, 1);

    const second = accepted[1];
    const timeout = await as(db, ownerA, () => db.query(
      "select * from finalize_intelligence_provider_usage($1,$2,$3,'timeout',null,null)", [orgA, second.reservation_id, ownerA],
    ));
    assert.equal(timeout.rows[0].reconciliation_required, true);
    assert.equal(timeout.rows[0].input_tokens + timeout.rows[0].output_tokens, 8, "unknown usage is provisionally charged at the reservation maximum");
    await assert.rejects(as(db, ownerB, () => db.query(
      "select * from reconcile_intelligence_provider_usage($1,$2,$3,2,1)", [orgA, second.reservation_id, ownerB],
    )), /Unauthorized|Forbidden/i);
    const reconciled = await as(db, ownerA, () => db.query(
      "select * from reconcile_intelligence_provider_usage($1,$2,$3,2,1)", [orgA, second.reservation_id, ownerA],
    ));
    assert.equal(reconciled.rows[0].status, "reconciled");
    assert.equal(reconciled.rows[0].replayed, false);
    const reconciliationReplay = await as(db, ownerA, () => db.query(
      "select * from reconcile_intelligence_provider_usage($1,$2,$3,2,1)", [orgA, second.reservation_id, ownerA],
    ));
    assert.equal(reconciliationReplay.rows[0].replayed, true);
    await assert.rejects(as(db, ownerA, () => db.query(
      "select * from reconcile_intelligence_provider_usage($1,$2,$3,9,9)", [orgA, second.reservation_id, ownerA],
    )), /Reconciliation already finalized/i);
    assert.equal((await db.query("select count(*)::int n from intelligence_audit_events where organization_id=$1 and action='usage.provider_reconciled'", [orgA])).rows[0].n, 1);

    const orphan = await as(db, ownerA, () => db.query(
      "select * from reserve_intelligence_provider_usage($1,$2,$3,$4,'mock-model',2,2)", [orgA, agentA, ownerA, "40000000-0000-4000-8000-000000000004"],
    ));
    await assert.rejects(as(db, ownerA, () => db.query(
      "select * from reconcile_intelligence_provider_usage($1,$2,$3,1,1)", [orgA, orphan.rows[0].reservation_id, ownerA],
    )), /not eligible for reconciliation/i);
    await db.query("update intelligence_provider_reservations set created_at=now()-interval '16 minutes' where id=$1", [orphan.rows[0].reservation_id]);
    await db.exec(`
      create function public.reject_provider_reconcile_audit() returns trigger language plpgsql as $$
      begin if new.action='usage.provider_reconciled' then raise exception 'simulated audit failure'; end if; return new; end $$;
      create trigger reject_provider_reconcile_audit before insert on public.intelligence_audit_events
      for each row execute function public.reject_provider_reconcile_audit();
    `);
    await assert.rejects(as(db, ownerA, () => db.query(
      "select * from reconcile_intelligence_provider_usage($1,$2,$3,1,1)", [orgA, orphan.rows[0].reservation_id, ownerA],
    )), /simulated audit failure/i);
    const afterAuditFailure = await db.query("select status,reconciliation_required from intelligence_provider_reservations where id=$1", [orphan.rows[0].reservation_id]);
    assert.deepEqual(afterAuditFailure.rows[0], { status: "reserved", reconciliation_required: false }, "failed audit rolls back reconciliation and keeps the reservation blocking quota");
    await db.exec("drop trigger reject_provider_reconcile_audit on public.intelligence_audit_events; drop function public.reject_provider_reconcile_audit();");
    const orphanReconciled = await as(db, ownerA, () => db.query(
      "select * from reconcile_intelligence_provider_usage($1,$2,$3,1,1)", [orgA, orphan.rows[0].reservation_id, ownerA],
    ));
    assert.equal(orphanReconciled.rows[0].status, "reconciled");
    const totals = await db.query("select sum(input_tokens)::int input, sum(output_tokens)::int output from intelligence_usage_events where organization_id=$1 and mode='provider'", [orgA]);
    assert.deepEqual(totals.rows[0], { input: 6, output: 4 });
    await assert.rejects(as(db, ownerA, () => db.query(
      "select * from reserve_intelligence_provider_usage($1,$2,$3,$4,'mock-model',1,1)", [orgB, agentA, ownerA, "40000000-0000-4000-8000-000000000004"],
    )), /Forbidden|Agent execution/i);
  } finally { await db.close(); }
});

test("production quota callbacks call the real transactional SQL RPCs in PostgreSQL", async () => {
  const db = await createTestDatabase();
  try {
    await db.exec(migration);
    await as(db, ownerA, () => db.query("insert into intelligence_agents(id,organization_id,slug,name) values ($1,$2,'rpc-adapter','RPC adapter test')", [agentA, orgA]));
    await db.query("update public.intelligence_agents set execution_enabled=true where organization_id=$1 and id=$2", [orgA, agentA]);
    await as(db, ownerA, () => db.query("insert into intelligence_usage_limits(organization_id,plan_code,monthly_token_limit) values ($1,'custom',40)", [orgA]));
    const rpcClient = {
      async rpc(name, args) {
        const calls = {
          reserve_intelligence_provider_usage: "select * from public.reserve_intelligence_provider_usage($1,$2,$3,$4,$5,$6,$7)",
          finalize_intelligence_provider_usage: "select * from public.finalize_intelligence_provider_usage($1,$2,$3,$4,$5,$6)",
        };
        if (!calls[name]) return { data: null, error: { message: "unexpected RPC" } };
        const values = name === "reserve_intelligence_provider_usage"
          ? [args.p_organization_id,args.p_agent_id,args.p_actor_id,args.p_idempotency_key,args.p_model,args.p_input_tokens,args.p_output_tokens]
          : [args.p_organization_id,args.p_reservation_id,args.p_actor_id,args.p_status,args.p_input_tokens,args.p_output_tokens];
        try { return { data: (await db.query(calls[name], values)).rows, error: null }; }
        catch (error) { return { data: null, error: { message: error.message } }; }
      },
    };
    const callbacks = createProviderUsageCallbacks(rpcClient);
    const reservation = await as(db, ownerA, () => callbacks.reserveUsage({
      organizationId: orgA, agentId: agentA, actorId: ownerA,
      idempotencyKey: "40000000-0000-4000-8000-000000000005", model: "mock-model", inputTokens: 10, outputTokens: 10,
    }));
    assert.equal(reservation.allowed, true);
    assert.ok(reservation.id);
    await as(db, ownerA, () => callbacks.finalizeUsage({
      organizationId: orgA, reservationId: reservation.id, actorId: ownerA,
      status: "completed", inputTokens: 8, outputTokens: 3,
    }));
    const event = await db.query("select mode,input_tokens,output_tokens from intelligence_usage_events where organization_id=$1 and provider_reservation_id=$2", [orgA, reservation.id]);
    assert.deepEqual(event.rows[0], { mode: "provider", input_tokens: 8, output_tokens: 3 });
    assert.equal((await db.query("select status from intelligence_provider_reservations where id=$1", [reservation.id])).rows[0].status, "completed");
  } finally { await db.close(); }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const auth = await readFile(new URL("../../api/admin/_auth.ts", import.meta.url), "utf8");
const overview = await readFile(new URL("../../api/admin/overview/route.ts", import.meta.url), "utf8");
const actions = await readFile(new URL("../../api/admin/actions/route.ts", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/20261209_vendeon_admin.sql", import.meta.url), "utf8");

test("admin server authorization uses a server-side user ID allowlist", () => {
  assert.match(auth, /VENDEON_ADMIN_USER_IDS/);
  assert.match(auth, /auth\.getUser\(token\)/);
  assert.match(auth, /ids\.includes\(data\.user\.id\)/);
  assert.match(auth, /, 403\)/);
  assert.match(auth, /cache-control.*no-store/);
  assert.doesNotMatch(auth, /user_metadata|app_metadata/);
});

test("the service-role client is created only after the owner check", () => {
  assert.ok(auth.indexOf("if (!ids.includes(data.user.id))") < auth.indexOf("createClient(url, serviceKey"));
});

test("overview and writes both require server authorization", () => {
  assert.match(overview, /requirePlatformAdmin\(request\)/);
  assert.match(actions, /requirePlatformAdmin\(request\)/);
});

test("money, notifications, plans, and support changes validate and persist via admin API", () => {
  for (const action of ["expense.create", "plan.save", "ticket.create", "ticket.update", "notification.create", "notification.read", "affiliate.create", "commission.create", "settings.save", "admin.request", "company.set-status"]) {
    assert.ok(actions.includes(action), `Missing admin action: ${action}`);
  }
  assert.match(actions, /Number\.isFinite/);
});

test("company suspension requires explicit confirmation, reason, atomic RPC, and retains data", () => {
  assert.match(actions, /body\.confirmed !== true/);
  assert.match(actions, /company\.set-status/);
  assert.match(actions, /admin_set_company_status/);
  assert.match(migration, /insert into public\.admin_audit_logs/);
  assert.match(migration, /on conflict\(organization_id\) do update/);
  assert.doesNotMatch(migration, /delete\s+from\s+public\.organizations/i);
  assert.match(migration, /status text not null default 'active' check \(status in \('active','suspended'\)\)/);
  assert.match(migration, /revoke all on function public\.admin_set_company_status[\s\S]*?from public,anon,authenticated/);
});

test("monitoring reads Work 5 and Work 4 sources without secrets or outbound actions", async () => {
  const overview = await readFile(new URL("../../api/admin/overview/route.ts", import.meta.url), "utf8");
  assert.match(overview, /intelligence_usage_events/);
  assert.match(overview, /estimated_cost_usd/);
  assert.match(overview, /mode === "simulation"/);
  assert.match(overview, /whatsapp_accounts/);
  assert.match(overview, /whatsapp_usage_events/);
  assert.doesNotMatch(overview, /whatsapp_secrets|access_token|OPENAI_API_KEY/);
  assert.match(overview, /externalNotifications: false/);
});

test("internal notification reads are scoped to the authenticated admin", () => {
  assert.match(actions, /notification\.read/);
  assert.match(actions, /admin_user_id: userId/);
  assert.match(migration, /primary key \(notification_id,admin_user_id\)/);
  assert.match(migration, /revoke all on public\.admin_company_controls,public\.admin_notification_reads from public,anon,authenticated/);
});

test("tenant helper denies suspended organizations and finance routes fail closed", async () => {
  const finance = await readFile(new URL("../../api/billing/_shared.ts", import.meta.url), "utf8");
  assert.match(migration, /create or replace function vendeon_private\.user_has_org_role/);
  assert.match(migration, /c\.status='suspended'/);
  assert.match(finance, /admin_company_controls/);
  assert.match(finance, /status === "suspended"/);
  assert.match(finance, /Controle de acesso da empresa indisponível/);
});

test("legacy WhatsApp webhook rejects suspended companies before saving messages", async () => {
  const webhook = await readFile(new URL("../../api/whatsapp/route.ts", import.meta.url), "utf8");
  assert.match(webhook, /admin_company_controls/);
  assert.match(webhook, /companyStatus === "suspended"/);
  assert.ok(webhook.indexOf("companyStatus === \"suspended\"") < webhook.indexOf("whatsapp_messages?on_conflict"));
  assert.match(webhook, /Controle administrativo indisponível[\s\S]*?status: 503/);
});

test("security hardening policy migration tolerates the clean schema and reruns", async () => {
  const hardening = await readFile(new URL("../../../migrations/20261205_test_security_hardening.sql", import.meta.url), "utf8");
  assert.match(hardening, /drop policy if exists customers_admin_delete on public\.customers;\s*create policy customers_admin_delete/);
});

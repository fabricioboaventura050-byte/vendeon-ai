import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const auth = await readFile(new URL("../../api/admin/_auth.ts", import.meta.url), "utf8");
const overview = await readFile(new URL("../../api/admin/overview/route.ts", import.meta.url), "utf8");
const actions = await readFile(new URL("../../api/admin/actions/route.ts", import.meta.url), "utf8");
const migration = await readFile(new URL("../../../migrations/20261209_test_vendeon_admin.sql", import.meta.url), "utf8");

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
  for (const action of ["expense.create", "plan.save", "ticket.create", "ticket.update", "notification.create", "notification.read", "affiliate.create", "affiliate.assign-company", "commission.calculate", "commission.approve", "notification.prepare-external", "settings.save", "admin.request", "company.set-status"]) {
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
  assert.match(actions, /p_actor_id: userId/);
  assert.match(migration, /notification\.read/);
  assert.match(migration, /admin_user_id/);
  assert.match(migration, /primary key \(notification_id,admin_user_id\)/);
  assert.match(migration, /revoke all on public\.admin_company_controls,public\.admin_notification_reads,public\.admin_affiliate_organizations,public\.admin_notification_outbox from public,anon,authenticated/);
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



test("writeAudit rejects PostgREST failures and unexpected transport failures", async () => {
  const { writeAudit } = await import("../../api/admin/audit.mjs");
  const postgrestFailure = { from: () => ({ insert: async () => ({ error: { code: "23514" } }) }) };
  const transportFailure = { from: () => ({ insert: async () => { throw new Error("transport"); } }) };
  await assert.rejects(writeAudit(postgrestFailure, "actor", "admin.test"), /ADMIN_AUDIT_WRITE_FAILED/);
  await assert.rejects(writeAudit(transportFailure, "actor", "admin.test"), /ADMIN_AUDIT_WRITE_FAILED/);
});

test("all non-company admin mutations use the audited atomic RPC", () => {
  assert.ok(actions.includes('db.rpc("admin_write_audited_action"'));
  assert.ok(actions.includes("if (result.error)"));
  assert.ok(actions.includes("catch {"));
  assert.ok(actions.includes("status: 503"));
  assert.ok(!actions.includes("await writeAudit("));
  assert.ok(migration.includes("admin_write_audited_action"));
  assert.ok(migration.includes("insert into public.admin_audit_logs(actor_id,action,details)"));
});

test("company suspension and reactivation have explicit atomic audit paths", () => {
  assert.ok(actions.includes("admin_set_company_status"));
  assert.ok(migration.includes("company.suspended"));
  assert.ok(migration.includes("company.reactivated"));
  assert.ok(migration.includes("create or replace function public.admin_write_audited_action"));
  assert.ok(migration.includes("revoke all on function public.admin_write_audited_action(uuid,text,jsonb)"));
});


test("financial plan editor is the checkout catalog contract and sandbox remains fail-closed", async () => {
  const checkout = await readFile(new URL("../../api/billing/checkout/route.ts", import.meta.url), "utf8");
  const helper = await readFile(new URL("../../api/billing/managed-plan.mjs", import.meta.url), "utf8");
  assert.match(checkout, /admin_plans/);
  assert.match(checkout, /managedPlanFromRow/);
  assert.match(checkout, /amount: managedPlan\.amount/);
  assert.match(checkout, /items: \[\{ name: managedPlan\.label, quantity: 1, value: managedPlan\.amount \}\]/);
  assert.match(checkout, /if \(!sandboxReady\(\)\)/);
  assert.match(helper, /Inicial.*Profissional.*Empresarial/);
  assert.match(migration, /on conflict\(id\) do nothing/);
});

test("commission contract calculates only confirmed payments once and approval is audited without payout", () => {
  assert.match(migration, /admin_calculate_commission/);
  assert.match(migration, /lower\(v_payment\.status\) not in \('paid','received','confirmed'\)/);
  assert.match(migration, /round\(v_payment\.amount \* v_affiliate\.commission_percent \/ 100,2\)/);
  assert.match(migration, /admin_commissions_payment_id_uq/);
  assert.match(migration, /commission\.calculated/);
  assert.match(migration, /admin_approve_commission/);
  assert.match(migration, /commission\.approved/);
  assert.match(migration, /check \(status in \('pending','approved','paid','void'\)\)/);
  assert.doesNotMatch(migration, /admin_(transfer|payout)/i);
});

test("external notifications are inert drafts and administrator requests cannot elevate access", () => {
  assert.match(actions, /notification\.prepare-external/);
  assert.match(migration, /delivery_status = 'prepared_disabled'/);
  assert.match(migration, /'prepared_disabled'/);
  assert.doesNotMatch(actions, /sendgrid|resend|messages\.create|whatsapp.*POST/i);
  assert.match(migration, /admin\.request/);
  assert.match(migration, /pending_allowlist/);
  assert.match(migration, /Unsupported administrative request role/);
  assert.match(auth, /VENDEON_ADMIN_USER_IDS/);
  assert.doesNotMatch(auth, /admin_users/);
});

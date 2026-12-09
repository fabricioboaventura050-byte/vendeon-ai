import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const shared = await read("../app/api/billing/_shared.ts");
const checkout = await read("../app/api/billing/checkout/route.ts");
const cancel = await read("../app/api/billing/cancel/route.ts");
const webhook = await read("../app/api/asaas/webhook/route.ts");
const migration = await read("../migrations/20261205_test_asaas_billing.sql");

test("billing remains closed unless the sandbox flag and all test credentials are present", () => {
  assert.match(shared, /process\.env\.ASAAS_SANDBOX_ENABLED === "true"/);
  for (const name of [
    "ASAAS_SANDBOX_API_KEY",
    "ASAAS_SANDBOX_WEBHOOK_TOKEN",
    "ASAAS_SANDBOX_ACCOUNT_ID",
    "ASAAS_SANDBOX_RETURN_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]) assert.ok(shared.includes(name), name);
  assert.match(shared, /webhookToken\.length >= 32/);
  assert.match(shared, /webhookToken\.length <= 255/);
  assert.ok(shared.includes("!/\\s/.test(webhookToken)"));
  assert.match(checkout, /if \(!sandboxReady\(\)\)[\s\S]{0,180}status: 503/);
  assert.match(cancel, /if \(!sandboxReady\(\)\)[\s\S]{0,120}status: 503/);
  assert.match(webhook, /if \(!sandboxReady\(\)\)[\s\S]{0,120}status: 503/);
});

test("the provider base URL is fixed to Asaas Sandbox", () => {
  assert.match(shared, /https:\/\/api-sandbox\.asaas\.com\/v3/);
  assert.doesNotMatch(shared, /https:\/\/api\.asaas\.com\/v3/);
});

test("payment creation is manager-authorized and hosted card checkout is used", () => {
  const authorization = checkout.indexOf("authorizeManager(request");
  const providerCall = checkout.indexOf("asaasRequest<ProviderCustomer>");
  assert.ok(authorization >= 0 && providerCall > authorization);
  assert.match(checkout, /billingTypes: \["CREDIT_CARD"\]/);
  assert.match(checkout, /chargeTypes: \["RECURRENT"\]/);
  assert.match(checkout, /sandbox\.asaas\.com\/checkoutSession\/show/);
  assert.doesNotMatch(checkout, /creditCardNumber|ccv|cardNumber/i);
});

test("webhook rejects invalid credentials, wrong account, oversized or malformed events", () => {
  assert.match(webhook, /timingSafeEqual/);
  assert.match(webhook, /asaas-access-token/);
  assert.match(webhook, /Buffer\.byteLength\(body, "utf8"\) > 256_000/);
  assert.match(webhook, /account\?\.id !== process\.env\.ASAAS_SANDBOX_ACCOUNT_ID/);
  assert.match(webhook, /JSON\.parse\(body\)/);
  assert.match(webhook, /rpc\("process_asaas_webhook"/);
});

test("database constraints stop duplicate requests, subscriptions, payments, and events", () => {
  assert.match(migration, /unique \(organization_id, request_id\)/i);
  assert.match(migration, /asaas_subscription_id text unique/i);
  assert.match(migration, /asaas_payment_id text not null unique/i);
  assert.match(migration, /provider_event_id text not null unique/i);
  assert.match(migration, /create unique index if not exists billing_one_open_contract_per_org/i);
  assert.match(migration, /on conflict\(provider_event_id\) do nothing/i);
});

test("billing tables keep tenant RLS and privileged webhook execution server-only", () => {
  for (const table of ["billing_contracts", "asaas_billing_customers", "billing_payments", "asaas_webhook_events"]) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`, "i"), table);
  }
  assert.match(migration, /coalesce\(auth\.role\(\),\s*''\)\s*<>\s*'service_role'/i);
  assert.match(migration, /revoke all on function public\.process_asaas_webhook\(jsonb\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.process_asaas_webhook\(jsonb\) to service_role/i);
});

const financialAccessMigration = await read("../migrations/20261209_asaas_financial_read_restriction.sql");

test("financial records are readable only by organization owners and admins after the prepared correction", () => {
  assert.match(financialAccessMigration, /billing_contracts_read[\\s\\S]{0,180}array\\['owner','admin'\\]/i);
  assert.match(financialAccessMigration, /billing_payments_read[\\s\\S]{0,180}array\\['owner','admin'\\]/i);
  assert.doesNotMatch(financialAccessMigration, /'agent'|'analyst'/i);
  assert.match(financialAccessMigration, /do not apply until the test backup is restorable/i);
});

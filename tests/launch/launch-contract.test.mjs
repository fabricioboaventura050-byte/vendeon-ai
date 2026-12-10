import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (path) => readFileSync(path, "utf8");
const aiRoute = read("app/api/ai-agent/route.ts");
const sendRoute = read("app/api/send-message/route.ts");
const billingShared = read("app/api/billing/_shared.ts");
const checkout = read("app/api/billing/checkout/route.ts");
const billingWebhook = read("app/api/asaas/webhook/route.ts");
const whatsapp = read("app/api/whatsapp/route.ts");
const messages = read("app/api/messages/route.ts");
const whatsappSecurity = read("app/lib/whatsapp-server.ts");
const whatsappMeta = read("app/lib/whatsapp-meta.mjs");
const billingMigration = read("migrations/20261205_test_asaas_billing.sql");
const securityMigration = read("migrations/20261205_test_security_hardening.sql");

test("AI and outbound WhatsApp remain hard-disabled", () => {
  assert.match(aiRoute, /status:\s*403/);
  assert.match(aiRoute, /Agente de IA desativado/);
  assert.doesNotMatch(aiRoute, /openai|api\.openai\.com|responses\.create|chat\.completions/i);
  assert.match(sendRoute, /WHATSAPP_SEND_ENABLED\s*!==\s*"true"/);
  assert.match(sendRoute, /ApiError\(403,/);
  assert.match(sendRoute, /Envio real permanece desativado/);
});

test("billing is pinned to Asaas Sandbox and requires an explicit Preview gate", () => {
  assert.match(billingShared, /https:\/\/api-sandbox\.asaas\.com\/v3/);
  assert.match(billingShared, /ASAAS_SANDBOX_ENABLED\s*===\s*"true"/);
  assert.match(billingShared, /hostname\.endsWith\("\.vercel\.app"\)/);
  assert.match(billingShared, /hostname\s*!==\s*"vendeon-ai\.vercel\.app"/);
  assert.match(checkout, /authorizeManager\(request,\s*body\.organizationId\)/);
  assert.match(checkout, /23505/);
  assert.match(checkout, /billingType\s*===\s*"CREDIT_CARD"/);
  assert.match(checkout, /sandbox\.asaas\.com\/checkoutSession/);
});

test("billing webhook authenticates token and account, bounds payload, and calls idempotent RPC", () => {
  assert.match(billingWebhook, /sandboxReady\(\)/);
  assert.match(billingWebhook, /timingSafeEqual/);
  assert.match(billingWebhook, /256_000/);
  assert.match(billingWebhook, /ASAAS_SANDBOX_ACCOUNT_ID/);
  assert.match(billingWebhook, /process_asaas_webhook/);
});

test("tenant-facing billing authorization authenticates the user and manager role", () => {
  assert.match(billingShared, /auth\.getUser\(token\)/);
  assert.match(billingShared, /\["owner",\s*"admin"\]/);
  assert.match(billingShared, /organization_members/);
  assert.match(billingShared, /organization_id",\s*organizationId/);
});

test("Meta webhook validates the HMAC and avoids timing-sensitive comparison", () => {
  assert.match(whatsapp, /verifyMetaSignature\(body,\s*signature,\s*secret\)/);
  assert.match(whatsappMeta, /createHmac\("sha256",\s*appSecret\)/);
  assert.match(whatsappMeta, /timingSafeEqual/);
  assert.match(whatsapp, /x-hub-signature-256/);
  assert.match(whatsapp, /WHATSAPP_VERIFY_TOKEN/);
  assert.match(whatsapp, /META_APP_SECRET/);
});

test("message API requires a verified user and relies on tenant RLS", () => {
  assert.match(messages, /organizationAccess\(request,\s*organizationId\)/);
  assert.match(messages, /whatsapp_messages/);
  assert.match(whatsappSecurity, /authClient\.auth\.getUser\(token\)/);
  assert.match(whatsappSecurity, /organization_members/);
  assert.doesNotMatch(messages, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("billing tables have RLS, service-role writes, and unique webhook event IDs", () => {
  for (const table of ["billing_contracts", "asaas_billing_customers", "billing_payments", "asaas_webhook_events"]) {
    assert.match(billingMigration, new RegExp("alter table public\\." + table + " enable row level security", "i"), table);
  }
  assert.match(billingMigration, /provider_event_id\s+text\s+not null\s+unique/i);
  assert.match(billingMigration, /auth\.role\(\).*service_role/s);
  assert.match(billingMigration, /grant all on public\.billing_contracts[\s\S]*to service_role/i);
});

test("security hardening isolates privileged helpers and contains no destructive table drop", () => {
  assert.match(securityMigration, /create schema if not exists vendeon_private/i);
  assert.match(securityMigration, /set search_path\s*=\s*''/i);
  assert.match(securityMigration, /revoke all on schema vendeon_private from public, anon/i);
  const migrationFiles = readdirSync("migrations").filter((name) => name.endsWith(".sql"));
  for (const name of migrationFiles) {
    const sql = read(join("migrations", name));
    assert.doesNotMatch(sql, /drop\s+table\b/i, name);
  }
});

test("safe environment template contains placeholders and keeps provider switches off", () => {
  const env = read(".env.example");
  assert.match(env, /ASAAS_SANDBOX_ENABLED=false/);
  assert.match(env, /NEXT_PUBLIC_SUPABASE_URL=https:\/\/SEU-PROJETO/);
  assert.doesNotMatch(env, /(?:sk-[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{30,}\.)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = {
  app: await readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  schema: await readFile(new URL("../schema.sql", import.meta.url), "utf8"),
  billing: await readFile(new URL("../app/api/billing/_shared.ts", import.meta.url), "utf8"),
  checkout: await readFile(new URL("../app/api/billing/checkout/route.ts", import.meta.url), "utf8"),
  cancel: await readFile(new URL("../app/api/billing/cancel/route.ts", import.meta.url), "utf8"),
  webhook: await readFile(new URL("../app/api/asaas/webhook/route.ts", import.meta.url), "utf8"),
  send: await readFile(new URL("../app/api/send-message/route.ts", import.meta.url), "utf8"),
  whatsappSend: await readFile(new URL("../app/api/whatsapp/messages/route.ts", import.meta.url), "utf8"),
  env: await readFile(new URL("../.env.example", import.meta.url), "utf8"),
};

test("cadastro cria organização e associação de proprietário no bootstrap", () => {
  assert.match(files.app, /signUp/);
  assert.match(files.app, /company_name/);
  assert.match(files.schema, /create trigger vendeon_auth_user_bootstrap/i);
  assert.match(files.schema, /insert into public\.organization_members[\s\S]*?'owner'/i);
});

test("planos do contrato financeiro correspondem aos preços públicos provisórios", () => {
  assert.match(files.billing, /Inicial:\s*\{\s*amount:\s*59\.9/);
  assert.match(files.billing, /Profissional:\s*\{\s*amount:\s*129\.9/);
  assert.match(files.billing, /Empresarial:\s*\{\s*amount:\s*249\.9/);
  assert.match(files.checkout, /\.eq\("active",\s*true\)/);
});

test("checkout exige Sandbox pronto e autorização por organização e papel", () => {
  assert.match(files.checkout, /if\s*\(!sandboxReady\(\)\)/);
  assert.match(files.checkout, /authorizeManager\(request,\s*body\.organizationId\)/);
  assert.match(files.billing, /authClient\.auth\.getUser\(token\)/);
  assert.match(files.billing, /membership\.role/);
  assert.match(files.billing, /owner.*admin/);
  assert.match(files.billing, /api-sandbox\.asaas\.com/);
});

test("cancelamento permanece ligado à organização e ao webhook", () => {
  assert.match(files.cancel, /\.eq\("id",\s*body\.contractId\)\.eq\("organization_id",\s*body\.organizationId\)/);
  assert.match(files.cancel, /cancel_requested/);
  assert.match(files.webhook, /asaas-access-token/);
  assert.match(files.webhook, /ASAAS_SANDBOX_ACCOUNT_ID/);
  assert.match(files.webhook, /process_asaas_webhook/);
});

test("envios reais de WhatsApp exigem habilitação e destinatário de teste", () => {
  assert.match(files.whatsappSend, /WHATSAPP_SEND_ENABLED !== "true"/);
  assert.match(files.whatsappSend, /WHATSAPP_TEST_RECIPIENTS/);
  assert.match(files.env, /^WHATSAPP_SEND_ENABLED=false$/m);
});

test("simula margem com taxas arredondadas por cobrança e equilíbrio técnico", () => {
  const fixedMonthly = 45 * 5.6853 + 40 / 12;
  const fee = (price) => Math.round((0.49 + 0.0199 * price) * 100) / 100;
  const contribution = (price) => Math.round((price - fee(price) - price * 0.10) * 100) / 100;
  const plans = [
    { price: 59.90, expected: 52.23, breakEven: 5 },
    { price: 129.90, expected: 113.83, breakEven: 3 },
    { price: 249.90, expected: 219.45, breakEven: 2 },
  ];
  for (const plan of plans) {
    assert.equal(contribution(plan.price), plan.expected);
    assert.equal(Math.ceil(fixedMonthly / plan.expected), plan.breakEven);
  }
  const mixGross = 4 * 59.90 + 4 * 129.90 + 2 * 249.90;
  const mixFees = 4 * fee(59.90) + 4 * fee(129.90) + 2 * fee(249.90);
  const mixCommissions = mixGross * 0.10;
  const remainder = Math.round((mixGross - mixFees - mixCommissions - fixedMonthly) * 100) / 100;
  assert.equal(mixGross, 1259);
  assert.equal(mixFees, 29.96);
  assert.equal(remainder, 843.97);
});

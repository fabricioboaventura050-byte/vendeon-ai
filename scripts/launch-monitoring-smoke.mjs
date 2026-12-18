import assert from "node:assert/strict";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const billingResponse = await fetch(new URL("/api/billing/status", base), { cache: "no-store" });
assert.equal(billingResponse.status, 200, "billing status endpoint should be available");
const billing = await billingResponse.json();
assert.equal(billing.ready, false, "Sandbox operations must remain disabled in local homologation");
assert.equal(billing.environment, "sandbox");
console.log("PASS: local billing readiness reports disabled Sandbox mode");

const healthResponse = await fetch(new URL("/api/whatsapp/health?organization_id=11111111-1111-4111-8111-111111111111", base), { cache: "no-store" });
assert.equal(healthResponse.status, 401, "health check must reject anonymous callers");
const healthBody = await healthResponse.text();
assert.doesNotMatch(healthBody, /stack|service_role|access_token|secret/i, "health response must not expose internals");
console.log("PASS: unauthenticated health probe is denied without leaking internals");

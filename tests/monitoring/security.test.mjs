import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { extractBearerToken, verifyBearerSession } from "../../lib/security/session.mjs";
import { consumeDistributedRateLimit, hashRateLimitSubject } from "../../lib/security/rate-limit.mjs";
import { recordMonitoringEvent, recordUsageThresholdAlert } from "../../lib/monitoring/telemetry.mjs";

const read = path => readFile(new URL(`../../${path}`, import.meta.url), "utf8");
const makeSink = () => {
  const records = [];
  const push = value => records.push(JSON.parse(value));
  return { records, error: push, warn: push, info: push };
};

test("bearer parsing rejects missing, duplicated, comma-joined and whitespace-injected credentials", () => {
  assert.equal(extractBearerToken(null), null);
  assert.equal(extractBearerToken("Basic token"), null);
  assert.equal(extractBearerToken("Bearer token another"), null);
  assert.equal(extractBearerToken("Bearer token, Bearer second"), null);
  assert.equal(extractBearerToken("Bearer\ntoken"), null);
  assert.equal(extractBearerToken("Bearer opaque-token_1"), "opaque-token_1");
});
test("session verification asks Supabase Auth for every token and returns only the verified user", async () => {
  let calls = 0;
  const result = await verifyBearerSession("Bearer synthetic-access-token", {
    auth: { async getUser(token) { calls += 1; assert.equal(token, "synthetic-access-token"); return { data: { user: { id: "user-1" } }, error: null }; } },
  });
  assert.equal(calls, 1);
  assert.equal(result.ok, true);
  assert.equal(result.user.id, "user-1");
});

test("expired and revoked sessions fail closed with identical generic results", async () => {
  for (const message of ["JWT expired", "session revoked"]) {
    const result = await verifyBearerSession("Bearer synthetic-invalid-token", {
      auth: { async getUser() { return { data: { user: null }, error: new Error(message) }; } },
    });
    assert.deepEqual({ ok: result.ok, status: result.status, reason: result.reason }, { ok: false, status: 401, reason: "invalid" });
    assert.doesNotMatch(JSON.stringify(result), /expired|revoked|synthetic-invalid-token/i);
  }
});

test("authentication provider failure returns unavailable without leaking provider errors", async () => {
  const sink = makeSink();
  const priorWarn = console.warn;
  const priorError = console.error;
  const priorInfo = console.info;
  console.warn = sink.warn; console.error = sink.error; console.info = sink.info;
  try {
    const result = await verifyBearerSession("Bearer synthetic-token", { auth: { async getUser() { throw new Error("secret response body"); } } });
    assert.deepEqual({ ok: result.ok, status: result.status }, { ok: false, status: 503 });
    assert.doesNotMatch(JSON.stringify(sink.records), /secret response body|synthetic-token/);
  } finally { console.warn = priorWarn; console.error = priorError; console.info = priorInfo; }
});

test("distributed rate limit adapter hashes subjects, enforces denials and fails closed on RPC failures", async () => {
  assert.match(hashRateLimitSubject("org-1:user-1"), /^[a-f0-9]{64}$/);
  assert.notEqual(hashRateLimitSubject("org-1:user-1"), "org-1:user-1");
  let args;
  const allowed = await consumeDistributedRateLimit({ async rpc(name, input) { args = { name, input }; return { data: [{ allowed: true, remaining: 7, retry_after_seconds: 0 }], error: null }; } }, {
    subject: "org-1:user-1", scope: "billing_manager", limit: 8, windowSeconds: 60,
  });
  assert.deepEqual(allowed, { status: "allowed", remaining: 7, retryAfterSeconds: 0 });
  assert.equal(args.name, "consume_vendeon_api_rate_limit");
  assert.equal(args.input.p_key_hash, hashRateLimitSubject("org-1:user-1"));
  const aiAllowed = await consumeDistributedRateLimit({ async rpc(name, input) {
    assert.equal(name, "consume_vendeon_api_rate_limit");
    assert.equal(input.p_scope, "intelligence_simulation");
    return { data: [{ allowed: true, remaining: 29, retry_after_seconds: 0 }], error: null };
  } }, { subject: "org-1:user-1", scope: "intelligence_simulation", limit: 30, windowSeconds: 60 });
  assert.deepEqual(aiAllowed, { status: "allowed", remaining: 29, retryAfterSeconds: 0 });
  const denied = await consumeDistributedRateLimit({ async rpc() { return { data: [{ allowed: false, remaining: 0, retry_after_seconds: 9 }], error: null }; } }, {
    subject: "user-1", scope: "messages_read", limit: 120, windowSeconds: 60,
  });
  assert.deepEqual(denied, { status: "limited", remaining: 0, retryAfterSeconds: 9 });
  const unavailable = await consumeDistributedRateLimit({ async rpc() { return { data: null, error: new Error("private db details") }; } }, {
    subject: "user-1", scope: "messages_read", limit: 120, windowSeconds: 60,
  });
  assert.deepEqual(unavailable, { status: "unavailable" });
  assert.deepEqual(await consumeDistributedRateLimit(null, { subject: "user-1", scope: "messages_read", limit: 120, windowSeconds: 60 }), { status: "unavailable" });
});

test("structured alerts redact arbitrary payloads and usage alerts respect the configured threshold", () => {
  const sink = makeSink();
  assert.equal(recordMonitoringEvent({ event: "request.rate_limited", status: 429, code: "MESSAGES_READ", message: "private conversation", token: "secret", organizationId: "tenant-secret" }, sink), true);
  assert.equal(recordUsageThresholdAlert({ used: 79, limit: 100, thresholdPercent: 80 }, sink), false);
  assert.equal(recordUsageThresholdAlert({ used: 80, limit: 100, thresholdPercent: 80 }, sink), true);
  assert.equal(recordUsageThresholdAlert({ used: 0, limit: 0 }), false);
  assert.equal(recordMonitoringEvent({ event: "unregistered.event", token: "ignored" }, sink), false);
  const output = JSON.stringify(sink.records);
  assert.doesNotMatch(output, /private conversation|secret|tenant-secret|organizationId|token/);
  assert.equal(sink.records[1].usage_percent, 80);
});

test("health endpoint is liveness only and does not reveal server configuration", async () => {
  const source = (await read("app/api/health/route.ts")).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  assert.match(source, /status: "ok"/);
  assert.match(source, /cache-control.*no-store/);
  assert.doesNotMatch(source, /process\.env|SUPABASE|API_KEY|organization|userId|database/i);
});

test("security-sensitive routes check sessions and quotas before returning protected data or authorizing finance", async () => {
  const messages = await read("app/api/messages/route.ts");
  const billing = await read("app/api/billing/_shared.ts");
  const intelligence = await read("app/api/intelligence/simulate/route.ts");
  assert.match(messages, /await organizationAccess[\\s\\S]*await consumeDistributedRateLimit[\\s\\S]*whatsapp_messages/);
  assert.match(billing, /await consumeDistributedRateLimit[\\s\\S]*return \\{ db, userId/);
  assert.ok(messages.indexOf("consumeDistributedRateLimit") < messages.indexOf(".from(\\"whatsapp_messages\\")"));
  assert.match(messages, /status: 429[\\s\\S]*?retry-after/);
  assert.match(billing, /\\["owner", "admin"\\]/);
  assert.ok(billing.indexOf("consumeDistributedRateLimit") < billing.indexOf("return { db, userIdtest("rate-limit migration is private, fail-closed, atomic and replay-safe", async () => {
  const sql = await read("migrations/20261210_test_monitoring_rate_limits.sql");
  assert.doesNotMatch(sql, /revoke .*on schema vendeon_private/i);
  assert.match(sql, /create table if not exists vendeon_private\\.api_rate_limit_windows/i);
  assert.match(sql, /security definer[\\s\\S]*set search_path = ''/i);
  assert.match(sql, /coalesce\\(auth\\.role\\(\\), ''\\) <> 'service_role'/i);
  assert.match(sql, /on conflict \\(scope, key_hash, window_start\\)[\\s\\S]*do update set hit_count = current_window\\.hit_count \\+ 1/i);
  assert.match(sql, /revoke all on function public\\.consume_vendeon_api_rate_limit[\\s\\S]*from public, anon, authenticated/i);
  assert.match(sql, /grant execute on function public\\.consume_vendeon_api_rate_limit[\\s\\S]*to service_role/i);
  assert.doesNotMatch(sql, /drop table|truncate\\s/i);
  const extension = await read("migrations/20261218_test_intelligence_rate_limit_scope.sql");
  assert.match(extension, /intelligence_simulation/);
  assert.match(extension, /create or replace function public\\.consume_vendeon_api_rate_limit/i);
  assert.match(extension, /service_role/i);
});

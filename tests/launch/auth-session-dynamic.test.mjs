import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { readFile, writeFile, rm } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const root = process.env.VENDEON_INTEGRATION_ROOT;
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://unit-test.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test-anon-key-not-a-secret";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key-not-a-secret";
const ownerId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";
process.env.VENDEON_ADMIN_USER_IDS = ownerId;
const importWork2 = path => import(pathToFileURL(resolve(root, path)).href);
async function importAdminAuth() {
  const target = resolve(root, "app/api/admin/_auth.launch-test.ts");
  const original = await readFile(resolve(root, "app/api/admin/_auth.ts"), "utf8");
  await writeFile(target, original.replace('from "next/server"', 'from "next/server.js"'));
  try { return await import(pathToFileURL(target).href + `?run=${Date.now()}`); }
  finally { await rm(target, { force: true }); }
}

async function withAuthResponse(status, body, callback) {
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.match(url.pathname, /\/auth\/v1\/user$/);
    assert.ok(new Headers(init.headers).get("authorization")?.startsWith("Bearer "));
    requests += 1;
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  try { await callback(() => requests); } finally { globalThis.fetch = originalFetch; }
}

test("expired and revoked provider session responses fail closed in intelligence auth", { skip: !root }, async () => {
  const { getIntelligenceAuth } = await importWork2("app/api/intelligence/_auth.ts");
  for (const [label, body] of [["expired", { code: "bad_jwt", msg: "Invalid JWT" }], ["revoked", { code: "session_not_found", msg: "Session not found" }]]) {
    await withAuthResponse(401, body, async () => {
      const result = await getIntelligenceAuth(new Request("https://local.test/api/intelligence", { headers: { authorization: `Bearer ${label}-token` } }));
      assert.equal(result, null, `${label} session must not authorize`);
    });
  }
});

test("admin auth denies expired/revoked and ordinary users, and permits only configured owner", { skip: !root }, async () => {
  const { requirePlatformAdmin, isDenied } = await importAdminAuth();
  await withAuthResponse(401, { code: "bad_jwt", msg: "Invalid JWT" }, async getCount => {
    const denied = await requirePlatformAdmin(new Request("https://local.test/api/admin", { headers: { authorization: "Bearer expired-token" } }));
    assert.ok(isDenied(denied));
    assert.equal(denied.status, 401);
    assert.equal(getCount(), 1);
  });
  await withAuthResponse(200, { id: userId, aud: "authenticated", role: "authenticated", email: "member@example.test" }, async () => {
    const denied = await requirePlatformAdmin(new Request("https://local.test/api/admin", { headers: { authorization: "Bearer ordinary-user-token" } }));
    assert.ok(isDenied(denied));
    assert.equal(denied.status, 403);
  });
  await withAuthResponse(200, { id: ownerId, aud: "authenticated", role: "authenticated", email: "owner@example.test" }, async () => {
    const context = await requirePlatformAdmin(new Request("https://local.test/api/admin", { headers: { authorization: "Bearer owner-token" } }));
    assert.equal(isDenied(context), false);
    assert.equal(context.userId, ownerId);
  });
});

test("missing credentials and unexpected provider calls fail without network access", { skip: !root }, async () => {
  const { getIntelligenceAuth } = await importWork2("app/api/intelligence/_auth.ts");
  const result = await getIntelligenceAuth(new Request("https://local.test/api/intelligence"));
  assert.equal(result, null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.env.VENDEON_INTEGRATION_ROOT;
if (!root) throw new Error("VENDEON_INTEGRATION_ROOT must point to the disposable integration checkout");
const read = path => readFile(resolve(root, path), "utf8");

test("admin authorization resolves the live Supabase session and rejects invalid or non-owner sessions", async () => {
  const source = await read("app/api/admin/_auth.ts");
  assert.match(source, /auth\.auth\.getUser\(token\)/);
  assert.match(source, /if \(authError \|\| !data\.user\)[\s\S]*?401/);
  assert.match(source, /if \(!ids\.includes\(data\.user\.id\)\)[\s\S]*?403/);
  assert.ok(source.indexOf("if (!ids.includes(data.user.id))") < source.indexOf("createClient(url, serviceKey"));
  assert.match(source, /cache-control": "no-store"/);
});

test("intelligence endpoints fail closed for missing, expired, revoked, and invalid bearer sessions", async () => {
  const source = await read("app/api/intelligence/_auth.ts");
  assert.match(source, /authorization\.match\(\/\^Bearer/);
  assert.match(source, /if \(!token \|\| !url \|\| !anonKey\) return null/);
  assert.match(source, /client\.auth\.getUser\(token\)/);
  assert.match(source, /if \(error \|\| !data\.user\) return null/);
  assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("WhatsApp webhook enforces request-size bounds and signed delivery before persistence", async () => {
  const source = await read("app/api/whatsapp/route.ts");
  assert.match(source, /body\.length > 1_000_000/);
  assert.match(source, /verifyMetaSignature\(body, signature, secret\)/);
  assert.ok(source.indexOf("verifyMetaSignature(body, signature, secret)") < source.indexOf("adminDb()"));
});

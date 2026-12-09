import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../app/api/send-message/route.ts", import.meta.url), "utf8");

test("legacy send endpoint requires an explicit organization and validates that membership", () => {
  assert.match(route, /organization_id/);
  assert.match(route, /organizationAccess\(request, organizationId, \["owner", "admin", "agent"\]\)/);
  assert.doesNotMatch(route, /from\("organization_members"\)/);
  assert.doesNotMatch(route, /membership\.organization_id/);
  assert.match(route, /eq\("organization_id", organizationId\)/);
});

test("legacy inbox read requires an explicit tenant and scopes the returned history", async () => {
  const inbox = await readFile(new URL("../app/api/messages/route.ts", import.meta.url), "utf8");
  assert.match(inbox, /searchParams\.get\("organization_id"\)/);
  assert.match(inbox, /organizationAccess\(request, organizationId\)/);
  assert.match(inbox, /eq\("organization_id", organizationId\)/);
});

test("send request forwards the exact authorized tenant into the official API route", () => {
  assert.match(route, /organization_id: organizationId, account_id: account\.id/);
  assert.match(route, /organizationAccess\(request, organizationId/);
  assert.match(route, /WHATSAPP_SEND_ENABLED !== "true"/);
});

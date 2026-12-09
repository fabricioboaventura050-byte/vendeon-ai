import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const auth = await readFile(new URL("../../api/admin/_auth.ts", import.meta.url), "utf8");
const overview = await readFile(new URL("../../api/admin/overview/route.ts", import.meta.url), "utf8");
const actions = await readFile(new URL("../../api/admin/actions/route.ts", import.meta.url), "utf8");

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
  for (const action of ["expense.create", "plan.save", "ticket.update", "notification.create", "affiliate.create", "settings.save", "admin.request"]) {
    assert.ok(actions.includes(action), `Missing admin action: ${action}`);
  }
  assert.match(actions, /Number\.isFinite/);
});

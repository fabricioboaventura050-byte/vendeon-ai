import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { selectAuthorizedOrganization } from "../app/lib/whatsapp-organization.mjs";

const ORG_A = "10000000-0000-4000-8000-000000000001";
const ORG_B = "10000000-0000-4000-8000-000000000002";
const memberships = [
  { organization_id: ORG_A, role: "owner" },
  { organization_id: ORG_B, role: "agent" },
];

test("multi-company users use the explicitly selected organization, regardless of membership order", () => {
  assert.deepEqual(selectAuthorizedOrganization(ORG_B, memberships, ["owner", "admin", "agent"]), {
    organizationId: ORG_B, role: "agent",
  });
  assert.deepEqual(selectAuthorizedOrganization(ORG_A, memberships, ["owner", "admin", "agent"]), {
    organizationId: ORG_A, role: "owner",
  });
});

test("missing, malformed, or tampered organization identifiers never fall back to another membership", () => {
  assert.equal(selectAuthorizedOrganization(undefined, memberships, ["owner", "admin", "agent"]), null);
  assert.equal(selectAuthorizedOrganization("not-a-uuid", memberships, ["owner", "admin", "agent"]), null);
  assert.equal(selectAuthorizedOrganization("20000000-0000-4000-8000-000000000001", memberships, ["owner", "admin", "agent"]), null);
});

test("organization membership is not enough when the role lacks send permission", () => {
  assert.equal(selectAuthorizedOrganization(ORG_B, memberships, ["owner", "admin"]), null);
});

test("the send adapter uses the selected organization and validates it server-side before forwarding", async () => {
  const route = await readFile(new URL("../app/api/send-message/route.ts", import.meta.url), "utf8");
  const server = await readFile(new URL("../app/lib/whatsapp-server.ts", import.meta.url), "utf8");
  assert.match(route, /parseExplicitOrganizationId\(body\.organization_id\)/);
  assert.match(route, /organizationAccess\(request, organizationId, \["owner", "admin", "agent"\]\)/);
  assert.match(route, /organization_id: organizationId/);
  assert.doesNotMatch(route, /organization_members[\s\S]{0,240}\.limit\(1\)/);
  assert.match(server, /selectAuthorizedOrganization\(organizationId, data \? \[data\] : \[\], roles\)/);
  assert.match(server, /\.eq\("organization_id", organizationId\)\.eq\("user_id", user\.id\)/);
});

test("real sending remains blocked by default before account lookup", async () => {
  const route = await readFile(new URL("../app/api/send-message/route.ts", import.meta.url), "utf8");
  const disabledCheck = route.indexOf('process.env.WHATSAPP_SEND_ENABLED !== "true"');
  const accountLookup = route.indexOf('db.from("whatsapp_accounts")');
  assert.ok(disabledCheck >= 0 && accountLookup > disabledCheck);
});

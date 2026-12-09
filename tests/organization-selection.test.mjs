import test from "node:test";
import assert from "node:assert/strict";
import { resolveActiveOrganization, isMemberOfOrganization } from "../app/lib/organization-selection.mjs";

const memberships = [
  { organization_id: "org-a", role: "owner" },
  { organization_id: "org-b", role: "agent" },
];

test("multiple memberships require an explicit active organization", () => {
  assert.equal(resolveActiveOrganization(memberships), "");
});

test("a saved active organization is restored only when membership still exists", () => {
  assert.equal(resolveActiveOrganization(memberships, "org-b"), "org-b");
  assert.equal(resolveActiveOrganization(memberships, "org-outsider"), "");
});

test("switch authorization accepts only a current organization membership", () => {
  assert.equal(isMemberOfOrganization(memberships, "org-a"), true);
  assert.equal(isMemberOfOrganization(memberships, "org-b"), true);
  assert.equal(isMemberOfOrganization(memberships, "org-outsider"), false);
});

test("a user with a single organization can safely use that only organization", () => {
  assert.equal(resolveActiveOrganization([{ organization_id: "org-a" }]), "org-a");
});

test("duplicate join rows do not create an ambiguous selector", () => {
  assert.equal(resolveActiveOrganization([...memberships, memberships[0]]), "");
});

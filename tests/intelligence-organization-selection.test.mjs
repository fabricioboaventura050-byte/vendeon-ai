import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ACTIVE_INTELLIGENCE_ORGANIZATION_KEY, resolveIntelligenceOrganization } from "../lib/intelligence/organization-selection.mjs";

const organizations = [
  { id: "org-a", name: "Empresa A", role: "owner" },
  { id: "org-b", name: "Empresa B", role: "agent" },
];

test("multi-company users require an explicit active company and valid saved choice", () => {
  assert.equal(ACTIVE_INTELLIGENCE_ORGANIZATION_KEY, "vendeon-intelligence.activeOrganization");
  assert.equal(resolveIntelligenceOrganization(organizations), "", "never choose the first membership implicitly");
  assert.equal(resolveIntelligenceOrganization(organizations, "org-a"), "org-a", "select first authorized company explicitly");
  assert.equal(resolveIntelligenceOrganization(organizations, "org-b"), "org-b");
  assert.equal(resolveIntelligenceOrganization(organizations, "org-a"), "org-a", "switch back to another authorized company");
  assert.equal(resolveIntelligenceOrganization(organizations, "org-unauthorized"), "", "ignore stale or unauthorized local preference");
});

test("a single membership is selected safely and duplicate membership rows are normalized", () => {
  assert.equal(resolveIntelligenceOrganization([organizations[0]]), "org-a");
  assert.equal(resolveIntelligenceOrganization([organizations[0], organizations[0]]), "org-a");
  assert.equal(resolveIntelligenceOrganization([]), "");
});

test("agents page scopes workspace reads and writes, clears tenant state, and fences stale loads", async () => {
  const page = await readFile(new URL("../app/agentes/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(page, /organization_members[\s\S]{0,160}?\.limit\(1\)/, "do not take the first company membership");
  assert.match(page, /resolveIntelligenceOrganization\(choices, saved\)/);
  assert.match(page, /Empresa ativa/);
  assert.match(page, /membership\.id === organizationId/);
  assert.match(page, /setAgents\(\[\]\); setSelected\(null\); setKnowledge\(\[\]\); setResponse\(null\); setSimulationHistory\(\[\]\)/);
  assert.match(page, /generation !== loadGeneration\.current \|\| activeOrganization\.current !== orgId/);
  for (const table of ["intelligence_agents", "intelligence_knowledge_entries", "intelligence_usage_limits", "intelligence_usage_events"]) {
    assert.match(page, new RegExp(`from\\(\\"${table}\\"\\)[^\\n]*organization_id`), `${table} must be tenant filtered`);
  }
  assert.match(page, /\.eq\("organization_id", organizationId\)/, "mutations must include active organization");
  assert.match(page, /execution_enabled: false/);
});

test("intelligence APIs validate exact organization membership and tenant-scope all agent data", async () => {
  const simulate = await readFile(new URL("../app/api/intelligence/simulate/route.ts", import.meta.url), "utf8");
  const knowledge = await readFile(new URL("../app/api/intelligence/knowledge/import/route.ts", import.meta.url), "utf8");
  assert.match(simulate, /\.eq\("organization_id", organizationId\)\.eq\("user_id", auth\.userId\)/);
  assert.match(simulate, /!membership \|\| !canSimulateRole\(membership\.role\)/);
  assert.match(simulate, /\.eq\("organization_id", organizationId\)/g);
  assert.match(knowledge, /\.eq\("organization_id", organizationId\)\.eq\("user_id", auth\.userId\)/);
  assert.match(knowledge, /organizationId/);
  assert.match(knowledge, /record_intelligence_audit_event/);
});

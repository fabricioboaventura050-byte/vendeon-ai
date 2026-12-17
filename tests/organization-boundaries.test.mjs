import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("every signed-in data page uses the selected organization instead of the first membership", async () => {
  const pages = [
    ["../app/page.tsx", "useActiveOrganization", "eq(\"organization_id\", orgId)"],
    ["../app/empresa/page.tsx", "useActiveOrganization", "eq(\"id\", organizationId)"],
    ["../app/empresa/whatsapp/page.tsx", "useActiveOrganization", "organizationId"],
    ["../app/equipe/page.tsx", "useActiveOrganization", "eq(\"organization_id\",targetOrganizationId)"],
    ["../app/agente/page.tsx", "useActiveOrganization", "eq(\"organization_id\",organizationId)"],
    ["../app/planos/page.tsx", "useActiveOrganization", "eq(\"organization_id\",organizationId)"],
    ["../app/relatorios/page.tsx", "useActiveOrganization", "eq(\"organization_id\",organizationId)"],
  ];
  for (const [path, selector, scope] of pages) {
    const source = await read(path);
    assert.ok(source.includes(selector), path);
    assert.ok(source.includes(scope), path);
    assert.doesNotMatch(source, /organization_members[\s\S]{0,250}?limit\(1\)/, path);
  }
});

test("switching company hides old CRM data until the selected company's data is loaded", async () => {
  const source = await read("../app/page.tsx");
  assert.match(source, /dataOrganizationId !== organizationId/);
  assert.match(source, /setConversations\(\[\]\)/);
  assert.match(source, /setActiveChat\(/);
  assert.match(source, /activeOrganizationRef\.current !== orgAtStart/);
  assert.match(source, /organization_id: orgAtStart/);
});

test("WhatsApp setup hides numbers and never requests registration on switch and aborts stale reads", async () => {
  const source = await read("../app/empresa/whatsapp/page.tsx");
  assert.doesNotMatch(source, /setPin|Registrar número|action: "register"/);
  assert.match(source, /accountsOrganizationId === organizationId/);
  assert.match(source, /activeOrganization\.current !== orgId/);
  assert.doesNotMatch(source, /organization_members/);
  assert.doesNotMatch(source, /limit\(1\)/);
});

test("legacy message history requires the explicit company and server-side membership check", async () => {
  const source = await read("../app/api/messages/route.ts");
  assert.match(source, /searchParams\.get\("organization_id"\)/);
  assert.match(source, /organizationAccess\(request, organizationId\)/);
  assert.match(source, /eq\("organization_id", organizationId\)/);
});

test("WhatsApp endpoints authorize the exact requested company before accessing tenant data", async () => {
  const routes = [
    "../app/api/whatsapp/accounts/route.ts",
    "../app/api/whatsapp/consents/route.ts",
    "../app/api/whatsapp/conversations/route.ts",
    "../app/api/whatsapp/health/route.ts",
    "../app/api/whatsapp/hours/route.ts",
    "../app/api/whatsapp/media/route.ts",
    "../app/api/whatsapp/media/[mediaId]/route.ts",
    "../app/api/whatsapp/messages/route.ts",
    "../app/api/whatsapp/signup/route.ts",
    "../app/api/whatsapp/templates/route.ts",
    "../app/api/whatsapp/usage/route.ts",
  ];
  for (const path of routes) {
    const source = await read(path);
    assert.match(source, /organizationAccess\(request,/, path);
  }
});

test("AI stays disabled and scoped to the active tenant", async () => {
  const page = await read("../app/agente/page.tsx");
  const api = await read("../app/api/ai-agent/route.ts");
  assert.match(page, /active:false/);
  assert.match(page, /organizationId/);
  assert.match(api, /503|desativad|disabled|return/);
});

test("organization provider requires an explicit choice for multi-company users and drops stale user reads", async () => {
  const provider = await read("../app/lib/active-organization.tsx");
  assert.match(provider, /resolveActiveOrganization\(nextOrganizations, saved\)/);
  assert.match(provider, /const currentUserId = useRef\(""\)/);
  assert.match(provider, /const refreshVersion = useRef\(0\)/);
  assert.match(provider, /requestVersion !== refreshVersion\.current/);
  assert.match(provider, /currentUserId\.current && currentUserId\.current !== user\.id/);
  assert.match(provider, /organizations\.length > 1 && !organizationId/);
  assert.match(provider, /selectOrganization\(event\.target\.value\)/);
});

test("conversation assignment and agent mode remain tenant-scoped and reject nonmembers or disabled AI", async () => {
  const route = await read("../app/api/whatsapp/conversations/route.ts");
  assert.match(route, /organizationAccess\(request, organizationId, \["owner", "admin", "agent"\]\)/);
  assert.match(route, /eq\("organization_id", organizationId\)\.eq\("user_id", assignee\)/);
  assert.match(route, /if \(!member\) throw new ApiError\(400, "Funcionário não pertence a esta empresa\."\)/);
  assert.match(route, /WHATSAPP_AI_ENABLED !== "true"/);
});

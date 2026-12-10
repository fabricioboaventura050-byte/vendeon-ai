export const ACTIVE_INTELLIGENCE_ORGANIZATION_KEY = "vendeon-intelligence.activeOrganization";

export function resolveIntelligenceOrganization(memberships, preferredId = "") {
  const ids = [...new Set((Array.isArray(memberships) ? memberships : [])
    .map((membership) => membership?.organization_id ?? membership?.id)
    .filter((id) => typeof id === "string" && id.length > 0))];
  if (preferredId && ids.includes(preferredId)) return preferredId;
  return ids.length === 1 ? ids[0] : "";
}


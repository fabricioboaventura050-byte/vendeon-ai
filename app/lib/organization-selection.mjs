export const ACTIVE_ORGANIZATION_STORAGE_KEY = "vendeon.activeOrganizationId";

export function resolveActiveOrganization(memberships, preferredId = "") {
  const ids = Array.from(new Set((Array.isArray(memberships) ? memberships : [])
    .map(item => item && typeof item.id === "string" ? item.id : item?.organization_id)
    .filter(id => typeof id === "string" && id.length > 0)));
  if (preferredId && ids.includes(preferredId)) return preferredId;
  return ids.length === 1 ? ids[0] : "";
}

export function isMemberOfOrganization(memberships, organizationId) {
  if (!organizationId || !Array.isArray(memberships)) return false;
  return memberships.some(item => item && (item.id === organizationId || item.organization_id === organizationId));
}

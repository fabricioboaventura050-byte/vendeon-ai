const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseExplicitOrganizationId(value) {
  if (typeof value !== "string") return null;
  const id = value.trim();
  return UUID.test(id) ? id.toLowerCase() : null;
}

export function selectAuthorizedOrganization(value, memberships, allowedRoles) {
  const organizationId = parseExplicitOrganizationId(value);
  if (!organizationId || !Array.isArray(memberships)) return null;
  const membership = memberships.find((item) =>
    typeof item?.organization_id === "string" && item.organization_id.toLowerCase() === organizationId,
  );
  if (!membership || typeof membership.role !== "string") return null;
  if (allowedRoles && !allowedRoles.includes(membership.role)) return null;
  return { organizationId, role: membership.role };
}

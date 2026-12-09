export type OrganizationMembership = { organization_id: string; role: string };
export function parseExplicitOrganizationId(value: unknown): string | null;
export function selectAuthorizedOrganization(
  value: unknown,
  memberships: readonly OrganizationMembership[] | null | undefined,
  allowedRoles?: readonly string[],
): { organizationId: string; role: string } | null;

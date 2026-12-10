export const ACTIVE_ORGANIZATION_STORAGE_KEY: string;
export function resolveActiveOrganization(
  memberships: Array<{ id?: string; organization_id?: string }>,
  preferredId?: string,
): string;
export function isMemberOfOrganization(
  memberships: Array<{ id?: string; organization_id?: string }>,
  organizationId: string,
): boolean;

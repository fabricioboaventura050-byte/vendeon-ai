-- Keep a fresh schema installation on the same single-policy path as upgrades.
drop policy if exists organization_members_own_read on public.organization_members;

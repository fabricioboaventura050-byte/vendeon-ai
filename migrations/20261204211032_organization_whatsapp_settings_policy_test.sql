drop policy if exists organizations_owner_admin_update on public.organizations;
create policy organizations_owner_admin_update on public.organizations
for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organizations.id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin')
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = organizations.id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin')
));
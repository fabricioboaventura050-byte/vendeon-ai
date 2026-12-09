-- Prepared security correction; do not apply until the test backup is restorable and application is authorized.
-- Financial contracts and payment records are visible only to organization owners/admins.
drop policy if exists billing_contracts_read on public.billing_contracts;
create policy billing_contracts_read on public.billing_contracts
  for select to authenticated
  using (vendeon_private.user_has_org_role(organization_id, array['owner','admin']));

drop policy if exists billing_payments_read on public.billing_payments;
create policy billing_payments_read on public.billing_payments
  for select to authenticated
  using (vendeon_private.user_has_org_role(organization_id, array['owner','admin']));

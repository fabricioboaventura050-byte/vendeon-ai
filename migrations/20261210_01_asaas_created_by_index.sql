-- Prepared correction for the Supabase advisor finding on billing_contracts.created_by.
-- Safe to apply in a fresh disposable install; do not apply to shared Supabase without separate authorization.
create index if not exists billing_contracts_created_by_idx
  on public.billing_contracts(created_by);

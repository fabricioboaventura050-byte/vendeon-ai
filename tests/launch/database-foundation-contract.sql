DO $contracts$
DECLARE
  actual_count integer;
  policy_qual text;
BEGIN
  SELECT count(*) INTO actual_count
  FROM public.admin_plans
  WHERE active IS TRUE
    AND ((id='Inicial' AND monthly_price=59.90)
      OR (id='Profissional' AND monthly_price=129.90)
      OR (id='Empresarial' AND monthly_price=249.90));
  IF actual_count <> 3 THEN RAISE EXCEPTION 'admin plans do not match financial checkout catalog'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname='public' AND tablename='billing_contracts'
      AND indexname='billing_contracts_created_by_idx'
  ) THEN RAISE EXCEPTION 'billing_contracts.created_by index missing'; END IF;

  SELECT qual INTO policy_qual FROM pg_policies
  WHERE schemaname='public' AND tablename='billing_contracts' AND policyname='billing_contracts_read';
  IF policy_qual IS NULL OR policy_qual !~ 'owner' OR policy_qual !~ 'admin'
     OR policy_qual ~ 'agent|analyst' THEN
    RAISE EXCEPTION 'financial read policy is not restricted to owner/admin';
  END IF;

  IF has_table_privilege('authenticated','public.asaas_billing_customers','select')
     OR has_table_privilege('authenticated','public.asaas_webhook_events','select') THEN
    RAISE EXCEPTION 'authenticated role can read internal financial tables';
  END IF;
END
$contracts$;

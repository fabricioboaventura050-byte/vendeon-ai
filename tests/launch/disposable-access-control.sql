-- Synthetic tenant and authorization checks. Never touches a shared Supabase project.
insert into auth.users(id,email,raw_user_meta_data) values
 ('10000000-0000-4000-8000-000000000001','owner-a@example.test','{"company_name":"Launch Org A"}'),
 ('10000000-0000-4000-8000-000000000002','agent-a@example.test','{"company_name":"Launch Agent"}'),
 ('10000000-0000-4000-8000-000000000003','owner-b@example.test','{"company_name":"Launch Org B"}'),
 ('10000000-0000-4000-8000-000000000004','multi@example.test','{"company_name":"Launch Multi"}'),
 ('10000000-0000-4000-8000-000000000005','admin-a@example.test','{"company_name":"Launch Admin A"}')
on conflict(id) do nothing;

insert into public.organizations(id,name) values
 ('20000000-0000-4000-8000-000000000001','Synthetic Org A'),
 ('20000000-0000-4000-8000-000000000002','Synthetic Org B')
on conflict(id) do nothing;

insert into public.organization_members(organization_id,user_id,role) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','agent'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000005','admin'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','owner'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000004','analyst'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000004','agent')
on conflict(organization_id,user_id) do update set role=excluded.role;

insert into public.customers(id,organization_id,name) values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Synthetic customer A'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Synthetic customer B')
on conflict(id) do nothing;

insert into public.billing_contracts(id,organization_id,request_id,plan,amount,billing_type,status,created_by)
values
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','Inicial',59.90,'PIX','pending_payment','10000000-0000-4000-8000-000000000001'),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000002','Inicial',59.90,'PIX','pending_payment','10000000-0000-4000-8000-000000000003')
on conflict(id) do nothing;

insert into public.asaas_billing_customers(organization_id,asaas_customer_id)
values ('20000000-0000-4000-8000-000000000001','synthetic-customer-a')
on conflict(organization_id) do nothing;
insert into public.asaas_webhook_events(provider_event_id,event_type,organization_id)
values ('synthetic-event-1','PAYMENT_CREATED','20000000-0000-4000-8000-000000000001')
on conflict(provider_event_id) do nothing;
insert into public.intelligence_agents(organization_id,slug,name,agent_type)
values ('20000000-0000-4000-8000-000000000001','vick-ai','VICK AI','official')
on conflict(organization_id,slug) do nothing;

do $launch$
begin
  if not (select relrowsecurity from pg_class where oid='public.billing_contracts'::regclass) then raise exception 'billing_contracts RLS disabled'; end if;
  if not (select relrowsecurity from pg_class where oid='public.asaas_billing_customers'::regclass) then raise exception 'asaas_billing_customers RLS disabled'; end if;
  if has_table_privilege('authenticated','public.asaas_billing_customers','select') then raise exception 'authenticated can SELECT asaas_billing_customers'; end if;
  if has_table_privilege('authenticated','public.asaas_webhook_events','select') then raise exception 'authenticated can SELECT asaas_webhook_events'; end if;
  if has_table_privilege('authenticated','public.whatsapp_secrets','select') then raise exception 'authenticated can SELECT whatsapp_secrets'; end if;
  if has_table_privilege('authenticated','public.whatsapp_signup_states','select') then raise exception 'authenticated can SELECT whatsapp_signup_states'; end if;
  if has_table_privilege('authenticated','public.admin_audit_logs','select') then raise exception 'authenticated can SELECT admin_audit_logs'; end if;
  if has_table_privilege('authenticated','public.admin_company_controls','select') then raise exception 'authenticated can SELECT admin_company_controls'; end if;
  if has_function_privilege('authenticated','public.admin_set_company_status(uuid,text,text,uuid)','execute') then raise exception 'authenticated can execute admin_set_company_status'; end if;
  if has_function_privilege('authenticated','public.admin_write_audited_action(uuid,text,jsonb)','execute') then raise exception 'authenticated can execute admin_write_audited_action'; end if;
  if exists(select 1 from public.intelligence_agents where execution_enabled) then raise exception 'AI execution enabled by default'; end if;
end $launch$;

create or replace function public.launch_test_reject_expense_audit()
returns trigger language plpgsql as $audit$
begin
  if new.action = 'expense.create' then
    raise exception 'Synthetic audit sink failure';
  end if;
  return new;
end
$audit$;
create trigger launch_test_reject_expense_audit
before insert on public.admin_audit_logs
for each row execute function public.launch_test_reject_expense_audit();

set role service_role;
select set_config('request.jwt.claim.role','service_role',false);
do $launch$
declare
  first_result jsonb;
  replay_result jsonb;
begin
  first_result := public.process_asaas_webhook(
    '{"id":"synthetic-webhook-paid-1","event":"PAYMENT_RECEIVED","payment":{"id":"synthetic-payment-1","status":"RECEIVED","value":59.90,"externalReference":"40000000-0000-4000-8000-000000000001","dueDate":"2026-12-31"}}'::jsonb
  );
  replay_result := public.process_asaas_webhook(
    '{"id":"synthetic-webhook-paid-1","event":"PAYMENT_RECEIVED","payment":{"id":"synthetic-payment-1","status":"RECEIVED","value":59.90,"externalReference":"40000000-0000-4000-8000-000000000001","dueDate":"2026-12-31"}}'::jsonb
  );
  if first_result->>'duplicate' <> 'false' or first_result->>'processed' <> 'true' then raise exception 'first webhook not processed'; end if;
  if replay_result->>'duplicate' <> 'true' or replay_result->>'processed' <> 'false' then raise exception 'duplicate webhook not idempotent'; end if;
  if (select count(*) from public.billing_payments where asaas_payment_id='synthetic-payment-1') <> 1 then raise exception 'duplicate created multiple payments'; end if;
  if (select status from public.billing_contracts where id='40000000-0000-4000-8000-000000000001') <> 'active' then raise exception 'payment confirmation did not activate contract'; end if;
end $launch$;
reset role;
set role service_role;
select set_config('request.jwt.claim.role','service_role',false);
do $launch$
declare
  action_failed boolean := false;
begin
  perform public.admin_set_company_status(
    '20000000-0000-4000-8000-000000000001','suspended','Synthetic Launch audit test',
    '10000000-0000-4000-8000-000000000001'
  );
  if (select status from public.admin_company_controls where organization_id='20000000-0000-4000-8000-000000000001') <> 'suspended' then
    raise exception 'company suspend did not persist';
  end if;
  if (select count(*) from public.admin_audit_logs where action='company.suspended') <> 1 then
    raise exception 'suspension audit missing';
  end if;
  perform public.admin_set_company_status(
    '20000000-0000-4000-8000-000000000001','active','Synthetic Launch restore test',
    '10000000-0000-4000-8000-000000000001'
  );
  if (select count(*) from public.admin_audit_logs where action='company.reactivated') <> 1 then
    raise exception 'reactivation audit missing';
  end if;
  begin
    perform public.admin_write_audited_action(
      '10000000-0000-4000-8000-000000000001','expense.create',
      '{"description":"synthetic atomicity test","category":"test","amount":"1.00","expense_date":"2026-12-10"}'::jsonb
    );
  exception when others then
    action_failed := true;
  end;
  if not action_failed then raise exception 'audit sink failure did not reject administrative action'; end if;
  if exists(select 1 from public.admin_expenses where description='synthetic atomicity test') then
    raise exception 'business mutation survived audit failure';
  end if;
  if exists(select 1 from public.admin_audit_logs where action='expense.create') then
    raise exception 'failed audit was persisted';
  end if;
end $launch$;
reset role;
drop trigger launch_test_reject_expense_audit on public.admin_audit_logs;
drop function public.launch_test_reject_expense_audit();
select 'PASS: administrative audit, suspension, reactivation, and rollback checks' as launch_admin_audit_result;
do $launch$
begin
  if has_function_privilege('authenticated','public.process_asaas_webhook(jsonb)','execute') then raise exception 'authenticated can execute finance webhook'; end if;
end $launch$;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',false);
do $launch$
begin
  if (select count(*) from public.customers) <> 1 then raise exception 'agent sees rows outside own org or misses own tenant'; end if;
  if exists(select 1 from public.customers where organization_id='20000000-0000-4000-8000-000000000002') then raise exception 'cross-tenant row visible to agent'; end if;
  if (select count(*) from public.billing_contracts) <> 0 then raise exception 'agent can see financial contracts'; end if;
  begin
    insert into public.customers(organization_id,name) values ('20000000-0000-4000-8000-000000000002','forbidden cross tenant');
    raise exception 'cross-tenant insert unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
end $launch$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',false);
do $launch$
begin
  if (select count(*) from public.customers) <> 2 then raise exception 'multi-org user does not see exactly its two memberships'; end if;
end $launch$;
reset role;

-- The multi-company user is an agent in Org A and an analyst in Org B.
-- Neither role may read financial contracts in either organization.
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',false);
do $launch$
begin
  if (select count(*) from public.billing_contracts) <> 0 then raise exception 'agent/analyst can see financial contracts'; end if;
end $launch$;
reset role;

-- An organization admin may see only its organization's financial contracts.
set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',false);
do $launch$
begin
  if (select count(*) from public.billing_contracts) <> 1 then raise exception 'organization admin cannot read own financial contract'; end if;
  if exists(select 1 from public.billing_contracts where organization_id='20000000-0000-4000-8000-000000000002') then raise exception 'organization admin sees another tenant financial contract'; end if;
end $launch$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',false);
do $launch$
begin
  if (select count(*) from public.billing_contracts) <> 1 then raise exception 'owner financial visibility is not tenant-scoped'; end if;
end $launch$;
reset role;

select 'PASS: synthetic tenant, role, finance, internal-table, and disabled-AI checks' as launch_access_result;

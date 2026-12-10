#!/usr/bin/env bash
set -euo pipefail

# SAFETY: this harness accepts only a local PostgreSQL endpoint and unique disposable databases.
: "${VENDEON_DISPOSABLE:?Set VENDEON_DISPOSABLE=YES for disposable PostgreSQL only}"
[[ "$VENDEON_DISPOSABLE" == "YES" ]] || { echo "Refusing: VENDEON_DISPOSABLE must equal YES"; exit 64; }
# Ignore libpq service/host-address overrides and force TCP to loopback.
unset PGSERVICE PGSERVICEFILE PGHOSTADDR
: "${PGHOST:=127.0.0.1}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"
case "$PGHOST" in
  localhost|127.0.0.1) export PGHOSTADDR=127.0.0.1 ;;
  ::1) export PGHOSTADDR=::1 ;;
  *) echo "Refusing non-local PostgreSQL host"; exit 64 ;;
esac
export PGHOST PGPORT PGUSER

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
suffix="$"
snapshot_db="vendeon_snapshot_$suffix"
migration_db="vendeon_migrations_$suffix"
restore_db=""
snapshot_created=0
migration_created=0
restore_created=0
dump_file=""
cleanup() {
  [[ -z "$dump_file" ]] || rm -f "$dump_file"
  [[ "$restore_created" == 0 ]] || dropdb --if-exists "$restore_db" >/dev/null 2>&1 || true
  [[ "$migration_created" == 0 ]] || dropdb --if-exists "$migration_db" >/dev/null 2>&1 || true
  [[ "$snapshot_created" == 0 ]] || dropdb --if-exists "$snapshot_db" >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

psql -X -v ON_ERROR_STOP=1 -d postgres -Atc "SELECT current_database() = 'postgres'" | grep -qx t

prepare_empty_db() {
  local db="$1"
  createdb "$db"
  case "$db" in
    "$snapshot_db") snapshot_created=1 ;;
    "$migration_db") migration_created=1 ;;
  esac
  psql -X -v ON_ERROR_STOP=1 -d "$db" <<'SQL'
DO $roles$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END
$roles$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY,
  email text UNIQUE,
  raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('request.jwt.claim.role', true),'') $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.role() TO anon, authenticated, service_role;
SQL
}

# Validate schema.sql as a standalone snapshot. Never layer it over the migration chain.
prepare_empty_db "$snapshot_db"
if head -n 1 "$repo_root/schema.sql" | grep -q '^Warning: truncated output'; then
  echo "Invalid tool-output wrapper at top of schema.sql"
  exit 21
fi
psql -X -v ON_ERROR_STOP=1 -d "$snapshot_db" -f "$repo_root/schema.sql"
psql -X -v ON_ERROR_STOP=1 -d "$snapshot_db" <<'SQL'
DO $check$
BEGIN
  IF to_regprocedure('public.accept_organization_invitation(text)') IS NULL THEN
    RAISE EXCEPTION 'schema snapshot omitted invitation acceptance function';
  END IF;
  IF to_regprocedure('public._claim_organization_invitation(text,uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'schema snapshot omitted claim function';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.organizations'::regclass) THEN
    RAISE EXCEPTION 'snapshot organizations RLS is disabled';
  END IF;
END
$check$;
SQL

# Build fresh from the exact historical statements plus the five module migration sources.
prepare_empty_db "$migration_db"
migrations=(
  20261204012609_test_whatsapp_messages_locked.sql
  20261204205128_test_multi_tenant_foundation.sql
  20261204210704_crm_roles_and_signup_bootstrap_test.sql
  20261204210740_revoke_bootstrap_rpc_execute_test.sql
  20261204211032_organization_whatsapp_settings_policy_test.sql
  20261204212845_products_created_at_for_crm_test.sql
  20261204_test_commercial_features.sql
  20261205_test_security_hardening.sql
  20261205_test_fresh_schema_policy_cleanup.sql
  20261205_test_invitation_digest_fix.sql
  20261205_test_asaas_billing.sql
  20261209_01_asaas_financial_read_restriction.sql
  20261209_02_whatsapp_cloud_api.sql
  20261209_03_test_vendeon_admin.sql
  20261209_04_test_vendeon_intelligence.sql
  20261210_01_asaas_created_by_index.sql
)
for name in "${migrations[@]}"; do
  file="$repo_root/migrations/$name"
  [[ -s "$file" ]] || { echo "Missing migration: $name"; exit 22; }
  printf 'APPLY %s\n' "$name"
  psql -X -v ON_ERROR_STOP=1 -d "$migration_db" -f "$file"
done

psql -X -v ON_ERROR_STOP=1 -d "$migration_db" -f "$repo_root/tests/launch/disposable-access-control.sql"
psql -X -v ON_ERROR_STOP=1 -d "$migration_db" -f "$repo_root/tests/launch/database-foundation-contract.sql"
node --test "$repo_root/tests/admin-billing-plan.test.mjs"

# Replay only migrations whose source is designed for direct SQL replay. The first six
# are original one-shot migrations, commercial_features has bare CREATE POLICY statements,
# and Asaas billing would replace the tightened owner/admin policy with its older policy.
replay_safe=(
  20261205_test_security_hardening.sql
  20261205_test_fresh_schema_policy_cleanup.sql
  20261205_test_invitation_digest_fix.sql
  20261209_01_asaas_financial_read_restriction.sql
  20261209_02_whatsapp_cloud_api.sql
  20261209_03_test_vendeon_admin.sql
  20261209_04_test_vendeon_intelligence.sql
  20261210_01_asaas_created_by_index.sql
)
for name in "${replay_safe[@]}"; do
  printf 'REPLAY %s\n' "$name"
  psql -X -v ON_ERROR_STOP=1 -d "$migration_db" -f "$repo_root/migrations/$name"
done
psql -X -v ON_ERROR_STOP=1 -d "$migration_db" -f "$repo_root/tests/launch/database-foundation-contract.sql"

# Synthetic-only pg_dump/pg_restore roundtrip; no Supabase credentials or remote endpoint.
dump_file="${TMPDIR:-/tmp}/vendeon-foundation-$suffix.dump"
pg_dump --format=custom --no-owner --no-acl --file="$dump_file" "$migration_db"
pg_restore --list "$dump_file" >/dev/null
restore_db="vendeon_restore_$suffix"
createdb "$restore_db"
restore_created=1
source_counts="$(psql -X -At -d "$migration_db" -c "select (select count(*) from public.organizations)||':'||(select count(*) from public.customers)||':'||(select count(*) from public.billing_contracts)||':'||(select count(*) from public.intelligence_agents)")"
pg_restore --exit-on-error --no-owner --no-acl --dbname="$restore_db" "$dump_file"
restored_counts="$(psql -X -At -d "$restore_db" -c "select (select count(*) from public.organizations)||':'||(select count(*) from public.customers)||':'||(select count(*) from public.billing_contracts)||':'||(select count(*) from public.intelligence_agents)")"
[[ "$source_counts" == "$restored_counts" ]] || { echo "Restore mismatch"; exit 30; }
printf 'PASS: snapshot bootstrap; 16 ordered migration sources; security, plan/checkout, replay-safe migration and synthetic restore checks (%s)\n' "$restored_counts"

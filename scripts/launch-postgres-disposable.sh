#!/usr/bin/env bash
set -euo pipefail
: "${PGHOST:=127.0.0.1}" "${PGPORT:=5432}" "${PGUSER:=postgres}" "${PGPASSWORD:=postgres}"
: "${POSTGRES_CLIENT_IMAGE:=postgres:17}"
export PGHOST PGPORT PGUSER PGPASSWORD
integration_root="${1:?integration checkout required}"
migration_list="${2:?migration list required}"
repo_root="${3:-.}"
db="vendeon_launch_test"
restore_db="vendeon_launch_restore"
cleanup() {
  dropdb --if-exists "$restore_db" >/dev/null 2>&1 || true
  dropdb --if-exists "$db" >/dev/null 2>&1 || true
  rm -f "${RUNNER_TEMP:-/tmp}/vendeon-launch-synthetic.dump"
}
trap cleanup EXIT
dropdb --if-exists "$db" >/dev/null
createdb "$db"
psql -v ON_ERROR_STOP=1 -d "$db" <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema extensions;
create table auth.users(
  id uuid primary key,
  email text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create extension if not exists pgcrypto with schema extensions;
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create or replace function auth.role() returns text language sql stable as
$$ select nullif(current_setting('request.jwt.claim.role', true),'') $$;
grant usage on schema auth to authenticated, anon, service_role;
grant execute on function auth.uid(), auth.role() to authenticated, anon, service_role;
SQL
schema_warning=0
schema_file="$integration_root/schema.sql"
if head -n 1 "$schema_file" | grep -q '^Warning: truncated output'; then
  echo "::warning::Work 2 schema.sql begins with a tool truncation warning; the disposable test strips only the three wrapper lines to continue independent migration checks."
  sed '1,3d' "$schema_file" > "${RUNNER_TEMP:-/tmp}/vendeon-launch-schema.sql"
  schema_file="${RUNNER_TEMP:-/tmp}/vendeon-launch-schema.sql"
  schema_warning=1
fi
schema_original="$schema_file"
normalized_schema="${RUNNER_TEMP:-/tmp}/vendeon-launch-schema-normalized.sql"
schema_duplicate_count="$(python3 - "$schema_original" "$normalized_schema" <<'PY'
import collections, re, sys
source = open(sys.argv[1], encoding="utf-8", errors="surrogateescape").read()
pattern = re.compile(r"(?im)^create policy\s+([a-z0-9_]+)\s+on\s+([a-z0-9_.]+)")
found = [(m.group(1), m.group(2)) for m in pattern.finditer(source)]
counts = collections.Counter(found)
duplicates = sum(count - 1 for count in counts.values())
for (name, table), count in sorted(counts.items()):
    if count > 1:
        print(f"SCHEMA_DUPLICATE_POLICY: {table}.{name} appears {count} times", file=sys.stderr)
# The disposable copy adds DROP POLICY before each CREATE POLICY so the run can
# continue far enough to exercise isolated migration/security tests. The source is never changed.
normalized = pattern.sub(lambda m: f"drop policy if exists {m.group(1)} on {m.group(2)};\ncreate policy {m.group(1)} on {m.group(2)}", source)
open(sys.argv[2], "w", encoding="utf-8", errors="surrogateescape").write(normalized)
print(duplicates)
PY
)"
if [[ "$schema_duplicate_count" -gt 0 ]]; then
  echo "::warning::Disposable fixture normalized $schema_duplicate_count repeated policy declarations in a temporary copy only; the original integration schema remains blocked."
  schema_warning=1
fi
schema_file="$normalized_schema"
psql -v ON_ERROR_STOP=1 -d "$db" -f "$schema_file"
# The unified schema is a current snapshot. Reset only policies that the collected migrations recreate,
# preserving baseline read policies that are not owned by those migrations.
policy_reset_file="${RUNNER_TEMP:-/tmp}/vendeon-launch-policy-reset.sql"
python3 - "$migration_list" > "$policy_reset_file" <<'PY'
import re, sys
for migration in open(sys.argv[1], encoding="utf-8"):
    path = migration.strip()
    if not path:
        continue
    source = open(path, encoding="utf-8", errors="surrogateescape").read()
    for name, table in re.findall(r"(?im)^\s*create\s+policy\s+([a-z0-9_]+)\s+on\s+([a-z0-9_.]+)", source):
        print(f"drop policy if exists {name} on {table};")
PY
psql -v ON_ERROR_STOP=1 -d "$db" -f "$policy_reset_file"
echo "DISPOSABLE_BASELINE: reset migration-owned policies and preserved baseline reads"
while IFS= read -r migration; do
  printf 'APPLY %s\n' "$migration"
  psql -v ON_ERROR_STOP=1 -d "$db" -f "$migration"
done < "$migration_list"
psql -v ON_ERROR_STOP=1 -d "$db" -f "$repo_root/tests/launch/disposable-access-control.sql"
printf '\nREPLAYING ALL MIGRATIONS FOR IDEMPOTENCY\n'
replay_warning=0
while IFS= read -r migration; do
  printf 'REPLAY %s\n' "$migration"
  if ! psql -v ON_ERROR_STOP=1 -d "$db" -f "$migration"; then
    echo "::error::Migration replay failed; continue with disposable backup/restore evidence."
    replay_warning=1
    break
  fi
done < "$migration_list"
# Synthetic-only backup/restore: no shared project dump or credentials are used.
dump_file="${RUNNER_TEMP:-/tmp}/vendeon-launch-synthetic.dump"
docker run --rm --network host \
  -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD \
  -v "${RUNNER_TEMP:-/tmp}:${RUNNER_TEMP:-/tmp}" \
  "$POSTGRES_CLIENT_IMAGE" \
  pg_dump --format=custom --no-owner --no-acl --file="$dump_file" "$db"
docker run --rm --network host \
  -v "${RUNNER_TEMP:-/tmp}:${RUNNER_TEMP:-/tmp}" \
  "$POSTGRES_CLIENT_IMAGE" pg_restore --list "$dump_file" >/dev/null
createdb "$restore_db"
docker run --rm --network host \
  -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD \
  -v "${RUNNER_TEMP:-/tmp}:${RUNNER_TEMP:-/tmp}" \
  "$POSTGRES_CLIENT_IMAGE" \
  pg_restore --exit-on-error --no-owner --no-acl --dbname="$restore_db" "$dump_file"
source_counts="$(psql -At -d "$db" -c "select (select count(*) from public.organizations)||':'||(select count(*) from public.customers)||':'||(select count(*) from public.billing_contracts)||':'||(select count(*) from public.intelligence_agents)")"
restored_counts="$(psql -At -d "$restore_db" -c "select (select count(*) from public.organizations)||':'||(select count(*) from public.customers)||':'||(select count(*) from public.billing_contracts)||':'||(select count(*) from public.intelligence_agents)")"
[[ "$source_counts" == "$restored_counts" ]] || { echo "RESTORE_MISMATCH source=$source_counts restored=$restored_counts" >&2; exit 30; }
printf 'PASS: disposable PostgreSQL migration replay and synthetic backup restore (%s)\n' "$restored_counts"
if [[ "$replay_warning" == 1 ]]; then
  echo "BLOCKER: migration replay is not idempotent; the migration owner must correct it before launch." >&2
  exit 23
fi
if [[ "$schema_warning" == 1 ]]; then
  echo "BLOCKER: integration schema.sql contains repeated policy definitions or a non-SQL tool warning; Work 2 must repair the original source before fresh-schema homologation." >&2
  exit 22
fi

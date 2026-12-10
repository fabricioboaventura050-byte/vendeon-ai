#!/usr/bin/env bash
set -euo pipefail
# Collects migrations from read-only worktree checkouts. Duplicate filenames must have identical content.
integration_root="${1:?integration checkout required}"
output_dir="${2:?persistent output directory required}"
shift 2
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/files" "$output_dir"
for root in "$integration_root" "$@"; do
  [[ -d "$root/migrations" ]] || continue
  while IFS= read -r -d '' file; do
    name="$(basename "$file")"
    digest="$(sha256sum "$file" | cut -d ' ' -f1)"
    if [[ -f "$tmp/files/$name" ]]; then
      prior="$(sha256sum "$tmp/files/$name" | cut -d ' ' -f1)"
      if [[ "$prior" != "$digest" ]]; then
        printf 'MIGRATION_CONFLICT: %s differs between work branches\n' "$name" >&2
        continue
      fi
    else
      cp "$file" "$tmp/files/$name"
    fi
  done < <(find "$root/migrations" -maxdepth 1 -type f -name '*.sql' -print0 | sort -z)
done
required=(
  20261204_test_commercial_features.sql
  20261205_test_asaas_billing.sql
  20261205_test_fresh_schema_policy_cleanup.sql
  20261205_test_invitation_digest_fix.sql
  20261205_test_security_hardening.sql
  20261209_01_asaas_financial_read_restriction.sql
  20261209_02_whatsapp_cloud_api.sql
  20261209_03_test_vendeon_admin.sql
  20261209_04_test_vendeon_intelligence.sql
  20261209_asaas_financial_read_restriction.sql
  20261209_test_vendeon_admin.sql
  20261209_whatsapp_cloud_api.sql
  20261209_test_vendeon_intelligence.sql
)
for name in "${required[@]}"; do
  if [[ ! -f "$tmp/files/$name" ]]; then
    printf 'MISSING_REQUIRED_MIGRATION: %s\n' "$name" >&2
    exit 21
  fi
done

# Compare integration migrations with the definitive module deliveries; report drift, never overwrite.
declare -A migration_pairs=(
  [20261209_01_asaas_financial_read_restriction.sql]=20261209_asaas_financial_read_restriction.sql
  [20261209_03_test_vendeon_admin.sql]=20261209_test_vendeon_admin.sql
  [20261209_02_whatsapp_cloud_api.sql]=20261209_whatsapp_cloud_api.sql
  [20261209_04_test_vendeon_intelligence.sql]=20261209_test_vendeon_intelligence.sql
)
for integrated in "${!migration_pairs[@]}"; do
  source="${migration_pairs[$integrated]}"
  integrated_path="$integration_root/migrations/$integrated"
  source_path=""
  for root in "$@"; do
    [[ -f "$root/migrations/$source" ]] && source_path="$root/migrations/$source" && break
  done
  [[ -n "$source_path" ]] || { printf 'MISSING_SOURCE_MIGRATION: %s\n' "$source" >&2; exit 22; }
  if ! cmp -s "$integrated_path" "$source_path"; then
    printf 'MIGRATION_DRIFT: integration=%s source=%s integration_sha=%s source_sha=%s\n' >&2 \
      "$integrated" "$source" "$(sha256sum "$integrated_path" | cut -d ' ' -f1)" "$(sha256sum "$source_path" | cut -d ' ' -f1)"
  else
    printf 'MIGRATION_PARITY: %s == %s\n' "$integrated" "$source" >&2
  fi
done
cp "$tmp/files/"*.sql "$output_dir/"
find "$output_dir" -maxdepth 1 -type f -name '*.sql' -print | sort

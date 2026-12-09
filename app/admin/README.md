# VENDEON ADMIN

The `/admin` module reads platform data through server routes. Every route verifies the Supabase access token with Auth and checks the authenticated user ID against the server-only `VENDEON_ADMIN_USER_IDS` allowlist before creating or using a service-role database client. It never trusts editable user metadata or organization role claims.

## Preview-only setup

Set `VENDEON_ADMIN_USER_IDS` to the platform owner's Supabase Auth user UUID, and make `SUPABASE_SERVICE_ROLE_KEY` available to the `feature/vendeon-admin` Preview environment. Keep both out of browser bundles and chat. Existing Supabase URL and publishable key are used only to validate the session. Do not copy a secret from another branch in code.

Administrative tables are described in `migrations/20261209_vendeon_admin.sql`. The migration has not been applied. Apply it only after a complete, restorable backup has been verified and the owner has approved that exact database operation.

## Data boundaries

- Financial figures count provider payments marked confirmed/received; test simulations are explicitly identified and never counted as revenue.
- Costs, AI telemetry, WhatsApp health, commissions, support, and platform settings are read only when real records exist. Empty or absent sources are labeled unavailable.
- Notification records are internal to the administrative console. End-user delivery is not integrated.
- Admin requests are stored as pending only. Adding an email to the request list cannot grant access; the server allowlist remains the authority.
- This branch does not call Meta, Asaas, or an AI provider and cannot initiate real messages, charges, or AI runs.

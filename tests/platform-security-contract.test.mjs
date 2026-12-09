import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const team = await read("../app/equipe/page.tsx");
const reports = await read("../app/relatorios/page.tsx");
const notifications = await read("../app/notificacoes/page.tsx");
const migration = await read("../migrations/20261204_test_commercial_features.sql");

test("employee invitation links use random tokens and store only their hash", () => {
  assert.match(team, /crypto\.getRandomValues/);
  assert.match(team, /crypto\.subtle\.digest\("SHA-256"/);
  assert.match(team, /p_token_hash:\s*tokenHash/);
  assert.match(migration, /token_hash bytea not null unique/i);
  assert.match(migration, /p_role not in \('admin','agent','analyst'\)/);
  assert.match(migration, /p_role = 'admin'[\s\S]{0,180}array\['owner'\]/);
  assert.match(migration, /expires_at[\s\S]{0,100}interval '7 days'/i);
});

test("notifications are per-user and authenticated users can only change read_at", () => {
  assert.match(notifications, /\.eq\("user_id",user\.id\)/);
  assert.match(notifications, /\.eq\("user_id",userId\)/);
  assert.match(migration, /create policy notifications_owner_read[\s\S]{0,180}user_id = \(select auth\.uid\(\)\)/i);
  assert.match(migration, /grant update \(read_at\) on public\.notifications to authenticated/i);
});

test("reporting declares its data ceiling and labels CRM won value as an estimate", () => {
  assert.match(reports, /\.limit\(5000\)/);
  assert.match(reports, /não representa pagamento confirmado nem faturamento/i);
  assert.match(reports, /últimos 7 dias/);
});

test("AI activation stays impossible in the reviewed test schema", () => {
  assert.match(migration, /active boolean not null default false check \(active = false\)/i);
  assert.doesNotMatch(migration, /create policy agent_settings_manager_update[\s\S]{0,250}active = true/i);
});

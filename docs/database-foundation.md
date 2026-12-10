# Database foundation — roteiro de instalação reproduzível

Esta branch foi criada a partir do commit integrado mais recente observado do Work 2: `6439298287259c0ebbdb4678b0812d63741fa5f7`. Ela não altera a branch de integração.

## Ordem versionada do replay

| Ordem | Arquivo | Fonte |
|---:|---|---|
| 1 | `20261204012609_test_whatsapp_messages_locked.sql` | SQL original de `schema_migrations.statements` |
| 2 | `20261204205128_test_multi_tenant_foundation.sql` | SQL original de `schema_migrations.statements` |
| 3 | `20261204210704_crm_roles_and_signup_bootstrap_test.sql` | SQL original de `schema_migrations.statements` |
| 4 | `20261204210740_revoke_bootstrap_rpc_execute_test.sql` | SQL original de `schema_migrations.statements` |
| 5 | `20261204211032_organization_whatsapp_settings_policy_test.sql` | SQL original de `schema_migrations.statements` |
| 6 | `20261204212845_products_created_at_for_crm_test.sql` | SQL original de `schema_migrations.statements` |
| 7 | `20261204_test_commercial_features.sql` | Work 1 operacional |
| 8 | `20261205_test_asaas_billing.sql` | Work 1 financeiro |
| 9 | `20261205_test_fresh_schema_policy_cleanup.sql` | Work 1 / schema |
| 10 | `20261205_test_invitation_digest_fix.sql` | Work 1 / convite |
| 11 | `20261205_test_security_hardening.sql` | Work 1 / segurança |
| 12 | `20261209_01_asaas_financial_read_restriction.sql` | Work 1 financeiro |
| 13 | `20261209_02_whatsapp_cloud_api.sql` | Work 4 |
| 14 | `20261209_03_test_vendeon_admin.sql` | Work 3 |
| 15 | `20261209_04_test_vendeon_intelligence.sql` | Work 5 |
| 16 | `20261210_01_asaas_created_by_index.sql` | Correção preparada do advisory |

Os seis primeiros SQLs vieram da coluna `statements` do Supabase de testes em ordem de versão; a comparação dos arquivos foi byte a byte. Os arquivos recuperados permanecem iguais à fonte. Os valores de `rollback` estavam nulos. A migração do índice é uma preparação nova, explícita e idempotente; não foi aplicada ao banco.

## Bootstrap e erro de claim

O relatório do Work 6 encontrou o texto de aviso de truncamento e falha de sintaxe ao criar `claim_organization_invitation` no commit antigo da integração. No HEAD atual do Work 2 (observado em 10/12/2026), `schema.sql` já não começa com o aviso e a função foi reorganizada como `public._claim_organization_invitation(text,uuid,text)`, com bloco PL/pgSQL `DECLARE ... BEGIN` completo, mais `public.accept_organization_invitation(text)`. Não alterei essa função sem reprodução do erro: o ambiente local desta execução não tem `psql` nem Docker para PostgreSQL. O script independente abaixo executa o snapshot em PostgreSQL 17 quando esse runtime estiver disponível.

O snapshot `schema.sql` é testado isoladamente. A cadeia de migrations é instalada em outro banco limpo com apenas papéis/schemas/funções mínimos de compatibilidade Supabase; o harness não aplica o snapshot antes das migrations, evitando duplicação de tabelas/policies.

## Conflitos e política de replay

- A migration comercial de 04/12 cria policies que a migration de hardening de 05/12 remove/substitui. A ordem inicial é obrigatória.
- As funções de convite/bootstrap são substituídas gradualmente com `CREATE OR REPLACE`; a versão hardening é a final.
- A migration Asaas inicial cria policies para membros; a migration `20261209_01` as restringe a owner/admin e precisa continuar por último em relação àquela migration.
- As seis migrations fundacionais são SQL históricos exatos e não são todas seguras para reaplicar diretamente. A migration comercial também contém `CREATE POLICY` sem `DROP POLICY` prévio. O replay harness não altera esses arquivos históricos: aplica cada versão uma vez e só repete as migrations com replay seguro listado no script. Em operação, a tabela de histórico do Supabase impede reexecução da mesma versão.
- A migration `20261210_01` adiciona índice à FK `billing_contracts.created_by`; não remove índices existentes.
- Migração de cobrança usa planos com IDs `Inicial`, `Profissional`, `Empresarial`; VENDEON ADMIN semeia os preços base R$ 59,90 / R$ 129,90 / R$ 249,90. O teste de contrato confirma os valores. O checkout atualizado do Admin deve continuar sendo canônico, pois lê o valor vigente de `admin_plans` no servidor.
- Tabelas financeiras internas continuam sem grants de leitura para `authenticated`; contratos/pagamentos ficam em RLS owner/admin. O teste usa dois tenants, agente, proprietário e usuário multiempresa.
- IA e cobrança continuam desativadas, e o harness usa somente dados sintéticos.

## Executar em PostgreSQL descartável local

Use uma instância PostgreSQL local descartável. O script recusa host diferente de localhost e exige confirmação explícita `VENDEON_DISPOSABLE=YES`; cria nomes de banco exclusivos do processo e os remove ao terminar:

```bash
VENDEON_DISPOSABLE=YES PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres bash scripts/database-foundation-disposable.sh
```

Não passe URL Supabase, chave de serviço ou credencial remota. Esse teste faz um backup sintético local e restaura em outro banco descartável. Nenhum workflow do GitHub foi disparado nesta etapa.

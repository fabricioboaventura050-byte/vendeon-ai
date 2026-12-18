# Recuperação fiel das migrações fundacionais de testes

Estas seis definições foram copiadas do campo `statements` da tabela `supabase_migrations.schema_migrations` do projeto Supabase de testes `vuwbvibolcmuoecdpuqx`, em consulta SQL somente leitura. Cada arquivo contém o conteúdo SQL armazenado para a linha correspondente, sem reescrita, ordenação ou inferência. A ordem dos arquivos é a ordem crescente de `version` registrada pelo Supabase.

| Versão | Nome | Statements armazenados | Rollback |
| --- | --- | ---: | --- |
| `20261204012609` | `test_whatsapp_messages_locked` | 1 | NULL |
| `20261204205128` | `test_multi_tenant_foundation` | 1 | NULL |
| `20261204210704` | `crm_roles_and_signup_bootstrap_test` | 1 | NULL |
| `20261204210740` | `revoke_bootstrap_rpc_execute_test` | 1 | NULL |
| `20261204211032` | `organization_whatsapp_settings_policy_test` | 1 | NULL |
| `20261204212845` | `products_created_at_for_crm_test` | 1 | NULL |

Os arquivos estão em `recovered-migrations/`, fora das pastas de migrações executáveis, para permitir revisão e comparação sem que ferramentas de migração os apliquem automaticamente. Esta branch é um pacote de recuperação e auditoria, não uma instrução para reaplicar as migrações.

## Limites da fonte recuperada

- O Supabase manteve os textos SQL originais em `statements`; portanto, a recuperação não depende de adivinhação.
- `rollback` está nulo para as seis linhas. Nenhum rollback foi inventado.
- Não foram recuperados metadados de autor/idempotência como conteúdo de migração; os SQLs são os únicos conteúdos necessários às definições originais.
- Nenhum SQL foi executado. Nenhuma migration history, schema, dado ou branch existente foi alterada.

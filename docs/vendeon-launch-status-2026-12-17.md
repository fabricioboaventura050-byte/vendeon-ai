# VENDEON LAUNCH — atualização do estado integrado

**Data da revisão:** 17/12/2026 (BRT)  
**Status:** **bloqueado para lançamento comercial**  
**Branch revisada:** `feature/vendeon-integracao-homologacao`  
**SHA atual da integração:** `f36ef33e9fd22fd8ac76ab4b8a86d380a28127d9`  
**Branch LAUNCH:** `feature/vendeon-launch`, SHA `f754f51c2ffb2000c54798a26a4011dc869c5d44`

Esta atualização complementa os relatórios de 09 e 10/12 sem repetir as suítes que já passaram. As afirmações abaixo vêm de metadados do GitHub, arquivos do commit indicado e resultados existentes de Actions. Nenhuma branch foi integrada por merge.

## Estado das branches e evidências

| Área | Commit observado | Evidência existente |
|---|---|---|
| Integração Work 2 | `f36ef33e9fd22fd8ac76ab4b8a86d380a28127d9` | Actions 48668014166 passou em `disposable-postgres` e `unified-contracts-and-build`. Actions 48668014095, 48668014083 e 48668014191 também passaram. |
| VENDEON LAUNCH | `f754f51c2ffb2000c54798a26a4011dc869c5d44` | Quality gate 48638778550 e validação independente 48638778670 concluíram com sucesso. |
| Monitoramento e segurança | `942d7ebd0d388122e077e678645dfc3b902253b5` | CI 48671843582 e auditoria independente 48671851335 concluíram com sucesso. |
| Asaas Sandbox | `1f809aa8b232978d24ea3946871a506ac5e617d5` | Validação da branch 48671568752 concluída com sucesso. |
| Fundação de banco | `fb29229280082b2495f51f20aa47f6b510a7e67c` | O branch conserva a sequência documentada das migrações. Não houve execução de Action neste SHA. |

A integração atual contém `schema.sql`, as migrações padronizadas de Asaas, WhatsApp, VENDEON ADMIN e VENDEON INTELLIGENCE, além dos arquivos de API de ADMIN e WhatsApp. A verificação do arquivo atual encontrou o bootstrap corrigido. Os workflows do SHA integrado confirmam replay no PostgreSQL descartável. Assim, o erro de sintaxe no bootstrap e a ausência dos módulos ADMIN/WhatsApp registrados no relatório de 10/12 não descrevem mais o estado de `f36ef33`.

As entregas individuais continuam em PRs abertos como rascunho. O último Preview READY da integração corresponde a `af279960c103f830a7aed0ab7680301844e42182`. A tentativa de Preview de `f36ef33` foi cancelada pelo sinal `[vercel skip]`. Nenhum novo deployment foi criado nesta revisão.

## Supabase de testes

O painel da conexão retornou o projeto `vuwbvibolcmuoecdpuqx` como PostgreSQL 17.12. A verificação de advisories retornou todas as categorias como indisponíveis, com indicação de projeto hibernado. A consulta às policies também não produziu resultado. Não foi feita nova consulta nem escrita depois dessas respostas. Portanto, o estado atual das advisories e das policies não está confirmado por esta revisão.

O último estado documentado do banco compartilhado ainda requer confirmação posterior para estes itens:

- A migração de leitura financeira restrita a owner/admin está preparada e passou nos testes descartáveis, mas não há evidência de aplicação ao banco compartilhado.
- A proteção contra senhas vazadas estava desativada no último advisory disponível.
- As tabelas internas Asaas precisam continuar sem leitura por `anon` e `authenticated`.
- O índice da chave estrangeira de `billing_contracts.created_by` permanece uma correção preparada, sem aplicação.
- Os 12 índices anteriormente marcados sem uso não devem ser removidos sem volume e plano de consulta representativos.

Não foi aplicada nenhuma migração.

## Backup criptografado

O PR [vendeon-ai-backup #1](https://github.com/fabricioboaventura050-byte/vendeon-ai-backup/pull/1) continua aberto como rascunho no commit `0b26765a838ba6f63d6f141e97a3f6e7eb634353`. A proposta valida o alvo de testes e prevê restauração em container sem rede. YAML e blocos Bash passaram validação estática. Não há execução manual de backup ou restauração. O teste sintético PostgreSQL do CI não prova a restauração de um backup Supabase cifrado.

O proprietário informou que os secrets dedicados estão configurados. A presença e os valores não são acessíveis à auditoria. O saldo de Actions e a opção de bloqueio de excedentes também não foram confirmados pela conexão. A execução permanece pendente da confirmação de franquia/trava, autorização explícita de merge para disponibilizar `workflow_dispatch` na branch padrão e autorização separada dos dois dispatches.

## Pendências que ainda bloqueiam a aprovação comercial

1. **Restore cifrado do Supabase de testes.** Concluir um backup criptografado e uma restauração válida em PostgreSQL descartável. Isso requer a autorização do proprietário para executar os workflows e a confirmação da proteção contra gastos excedentes.
2. **Menor privilégio financeiro no banco compartilhado.** Confirmar o estado atual e, se necessário, aplicar a migration preparada somente após backup restaurável e autorização específica. Depois, testar owner/admin, agent/analyst e isolamento entre empresas.
3. **Advisories do Supabase.** Reconsultar quando o painel de checks estiver disponível. Confirmar a proteção contra senhas vazadas e as tabelas Asaas privadas. A conexão desta revisão não confirmou o estado.
4. **Homologação externa controlada.** Asaas Sandbox e WhatsApp dependem de Preview atualizado e de autorização específica para os respectivos testes. Cobrança real, envio real e IA seguem desligados. Não há evidência de ativação nesta revisão.
5. **Abuso e alertas operacionais.** A branch de monitoramento contém limites distribuídos e eventos estruturados, porém a migração não foi aplicada ao ambiente compartilhado e a entrega de alertas externos, seus destinos e limiares não foi comprovada.
6. **Revisão jurídica e decisões de lançamento.** Termos, privacidade, base legal, retenção, custos, Beta e critérios de suporte dependem do proprietário e de revisão profissional apropriada.
7. **Preview no SHA final.** O Preview READY atual é anterior a `f36ef33`. Um Preview desse SHA ainda precisa ser gerado quando a etapa de integração estiver autorizada e o uso gratuito da Vercel estiver confirmado.

## Restrições preservadas

Nenhum merge, deployment, migração, backup real, cobrança, mensagem real ou chamada de IA foi executado. Production não foi alterada. Os testes já aprovados foram consultados, sem repetição neste SHA.


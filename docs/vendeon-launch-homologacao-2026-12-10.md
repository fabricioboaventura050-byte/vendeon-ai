# VENDEON LAUNCH — homologação independente e impedimentos

**Coleta:** 10/12/2026 (BRT)  
**Branch de homologação:** `feature/vendeon-launch`  
**Código Launch validado:** `6c87e126faf3f0c303111922ccc6e1d77eca390e`  
**Integração Work 2 avaliada:** `af279960c103f830a7aed0ab7680301844e42182`  
**Status:** **NÃO PRONTA PARA LANÇAMENTO COMERCIAL.** O CI da versão integrada passou em ambiente efêmero. Persistem falhas de menor privilégio no Supabase de testes compartilhado, uma restauração cifrada não comprovada, configurações de autenticação incompletas e homologações externas bloqueadas.

## Snapshot dos Works

| Work | Branch revisada | Commit observado |
|---|---|---|
| 1 — Operação/Asaas | `feature/asaas-financeiro-sandbox` | `f451104e3a8b191d31490e803f85049fde69e261` |
| 2 — Integração | `feature/vendeon-integracao-homologacao` | `af279960c103f830a7aed0ab7680301844e42182` |
| 3 — VENDEON ADMIN | `feature/vendeon-admin` | `d854d9ea2000fd9c91dd5001c915b0bf0a58ec54` |
| 4 — WhatsApp | `feature/whatsapp-integracao-final` | `a435487cdafb01691a598c4c8a060c6a47b493fd` |
| 5 — VENDEON INTELLIGENCE | `feature/vendeon-intelligence` | `6247210c598bc5410618320d82f2fb0d7031ac43` |
| LAUNCH | `feature/vendeon-launch` | `3d10e2e384358d95e534600920079049c3f699bb` |

A auditoria foi independente e somente leitura nas branches Work 1–5. Nenhum merge, alteração nessas branches ou migração no Supabase compartilhado foi feito.

## Evidências automatizadas

- [Suíte independente LAUNCH — run 48638077491](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48637015728): 3/3 jobs concluídos com sucesso no commit Launch `6c87e12`. Executa contra o checkout do Work 2 no SHA `af279960`.
- [Quality gate LAUNCH — run 48638077411](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48637015803): sucesso no mesmo commit Launch.
- [Homologação independente do Work 2 — run 48635795563](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48635795563): sucesso no SHA integrado `af279960`.
- [Preview Vercel do Work 2](https://vendeon-akyotpd3z-vendeon-ai.vercel.app): estado `READY`, vinculado ao SHA `af279960`. READY do Vercel não equivale a aprovação de segurança nem autorização de lançamento.

| Grupo | Resultado observado |
|---|---|
| Contratos dos módulos | **104/104 aprovados:** Work 1 16; Work 2 + Work 3 17; Work 4 26; Work 5 39; contratos Launch de auth/webhook 3; simulações adicionais de sessão/auth 3. |
| PostgreSQL 17 descartável | Schema original aplicado sem reescrita; 11 políticas repetidas verificadas com `DROP POLICY IF EXISTS`; 13 snapshots de migração encontrados/aplicados e reaplicados; cenários de isolamento, papéis, tabelas internas e IA desativada aprovados. |
| Financeiro no PostgreSQL efêmero | Reenvio do mesmo webhook Asaas marcado como duplicado; somente um pagamento sintético criado; contrato ativado uma vez. Testes são sintéticos e não executam cobrança. |
| Auditoria administrativa | Suspensão/reativação registradas; falha artificial do sink de auditoria reverte também a alteração financeira/administração. |
A matriz SQL usa cinco identidades e duas organizações: owner e admin permitidos somente no próprio tenant; agent e analyst negados para contratos; usuário multiempresa autorizado apenas às próprias associações. O backup sintético foi atualizado para `7:2:2:1` após a identidade admin ser incluída.
| Backup sintético | `pg_dump`/ `pg_restore` com clientes PostgreSQL 17 em banco descartável; contagens antes/depois iguais: `7:2:2:1` (organizações:clientes:contratos:agentes). Não é um backup do Supabase compartilhado. |
| Auth e sessões | 6 verificações com respostas simuladas do provedor cobrem token ausente, inválido, expirado/revogado, perfil comum e proprietário permitido. Não são sessões reais revogadas no Supabase. |
| Abuso e exposição | Teste de limite do corpo e assinatura do webhook; health WhatsApp sem sessão retorna 401 e não divulga stack/token/service role; scanner não encontrou segredos em 147 arquivos rastreados. Scanner cobre a árvore atual, não o histórico Git. |
| Build e qualidade | Auditoria de dependências, lint, TypeScript, testes npm, build e testes comerciais passaram. |
| Desempenho local limitado | 200 requisições, concorrência 20, 200 sucessos/0 falhas; p50 26 ms, p95 90 ms, máximo 98 ms. Medição é da build local no runner, sem representar capacidade de produção. |
| E2E, responsividade e acessibilidade | 30/30 em Chromium desktop e mobile, com navegação/skip-link e verificações automatizadas axe nas 14 rotas comerciais. Safari, Firefox, leitor de tela em dispositivo real e login autenticado não foram cobertos. |
| Smoke de monitoramento | Billing respondeu `ready:false`; health WhatsApp sem autenticação foi negado sem vazar dados internos. Não valida roteamento de alertas externos. |

### Backup e restauração — coordenação técnica com Work 1

A suíte LAUNCH usa o mesmo princípio do Work 1: `pg_dump`, `pg_restore`, PostgreSQL 17 descartável e nenhum segredo do Supabase. Essa restauração sintética passou.

A restauração do backup cifrado do Work 1 **não passou**: [run 46997973427](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/46997973427), commit `78b8dc2`, classificou `RESTORE_CLASS=EXISTING_OBJECT` e terminou com “Full restore is not yet validated”. O teste isolado iniciou, mas objetos existentes colidiram com o dump. O procedimento real/cifrado permanece sem comprovação; Work 1 deve resolver o conflito e produzir nova execução verde, sem registrar dados SQL nos logs. Nenhum segredo foi transcrito para este relatório.

## Supabase de testes — leitura somente

Projeto `vuwbvibolcmuoecdpuqx`; nenhuma escrita foi executada.

| Tabela/aviso | Evidência atual | Avaliação |
|---|---|---|
| `asaas_billing_customers`, `asaas_webhook_events` | RLS ligado; SELECT de `anon` e `authenticated` negado; SELECT de `service_role` permitido; sem política de usuário. | **Aprovado para acesso interno fechado.** Os avisos “RLS sem política” são informativos neste caso. |
| `billing_contracts`, `billing_payments` | RLS ligado; SELECT concedido a `authenticated`; as políticas atuais permitem papéis de organização owner/admin/agent/analyst. | **Reprovado para menor privilégio.** Um agent ou analyst pode ler dados financeiros de sua organização no banco de testes atual. |
| Migração corretiva financeira integrada | `20261209_01_asaas_financial_read_restriction.sql` restringe as duas tabelas a owner/admin; a suíte descartável confirmou owner/admin permitidos, agent/analyst negados e admin limitado à própria organização. | **Correção preparada e testada em PostgreSQL efêmero; não aplicada ao projeto compartilhado**, conforme restrição. Work 1 é responsável; só aplicar depois de backup restaurável e autorização. |
| Proteção contra senha vazada | Advisory atual informa desligada. | **Reprovado para configuração de produção.** Habilitar e provar no ambiente alvo antes de usuários pagantes. |
| FK de `billing_contracts.created_by` | Uma FK sem índice de cobertura. | Risco de desempenho; Work 1 deve avaliar com volume/plano de consulta. Não remover nem criar índice automaticamente. |
| Índices sem uso observado | 12 índices. | Informação insuficiente para remoção; coletar carga real e planos antes de qualquer alteração. |

## Matriz consolidada

| Área | Estado | Critério objetivo / responsável |
|---|---|---|
| Isolamento multiempresa e troca de empresa | **Aprovado em simulação** | Testes SQL: owner e admin leem somente contratos da própria organização; agent e analyst não leem contratos; agent não acessa tenant alheio; usuário multiempresa só lê as associações válidas. Work 4 e Work 5 integrados nos SHAs da tabela. |
| Permissões de tabelas internas financeiras | **Aprovado** | ACL/RLS do banco compartilhado nega anon/authenticated em `asaas_billing_customers` e `asaas_webhook_events`; teste SQL independente confirma. Work 1 mantém acesso server-side. |
| Leitura de contratos/pagamentos por menor privilégio | **Reprovado no banco de testes compartilhado** | Policies atuais incluem agent/analyst. Migração corretiva testada na suíte descartável; Work 1 e Work 2 devem preservar o patch no caminho final e executar somente após autorização. |
| Idempotência de webhooks/renovação financeira | **Aprovado em simulação** | Contrato Node e função PostgreSQL testados com entrega repetida; nenhum provedor real chamado. Work 1. |
| Migrações integradas/idempotência | **Aprovado no snapshot atual, com ressalva** | Aplicação e replay passam no PostgreSQL efêmero. Há cópias divergentes de duas migrações entre branches; o coletor aplica allowlist de guardas do candidato Work 2. Work 2 deve alinhar a fonte canônica antes de integração final. |
| Auditoria e permissões administrativas | **Aprovado em simulação** | 17 contratos + cenários SQL de auditoria atômica, falha/rollback e não elevação. Work 3. |
| Auth/sessão | **Aprovado em simulação; homologação real pendente** | 6 testes com respostas simuladas. Work 2/operador do Supabase precisa provar expiração/revogação e configuração real sem conta SSO da Vercel. |
| Proteção contra abuso | **Parcial / pendente** | Auditoria estática de 26 rotas encontrou quota mensal com 429 apenas no simulador de IA e limites de corpo em três rotas; não encontrou throttling geral de API nem teste de brute-force. Os limites padrão do Supabase Auth não foram confirmados. Work 2 e responsáveis dos endpoints devem definir limites por rota/usuário, resposta 429 e testes sem custo. |
| VICK AI, ALFA AI, NEXUS AI | **Aprovado em simulação; ativação bloqueada** | 39 contratos offline: prompt injection, fatos autorizados, quotas, timeout, fail-closed e NEXUS sem ação financeira. Flag segue desligada; nenhuma chamada OpenAI. Work 5. |
| WhatsApp oficial | **Aprovado em contrato; homologação real bloqueada** | 26 contratos de assinatura/políticas/status/consentimento e isolamento; sem mensagem Meta real. Work 4 precisa homologar webhook e fluxo oficial numa conta/destinatário autorizado. |
| Build, dependências, secret scan | **Aprovado** | Quality gate atual; scanner não cobre histórico Git. Work 2/segurança deve fazer revisão de histórico e variáveis dos ambientes antes do deploy comercial. |
| Responsividade e acessibilidade | **Aprovado no escopo Chromium testado** | 30 E2E desktop/mobile. Compatibilidade ampliada e teste assistivo em aparelho físico pendentes. Work 2. |
| Desempenho/capacidade | **Aprovado somente como smoke local** | 200 requests/concorrência 20; metas de produção/carga sustentada não definidas. Work 2/Work 1 antes de aumento de escala. |
| Monitoramento e alertas | **Parcial** | Smoke local passa; destinos, thresholds e paging de disponibilidade/erros/consumo não foram configurados ou testados. Work 2/3/5 e operação. |
| LGPD | **Pendente jurídico** | Avaliação técnica não valida base legal, controlador/operador, retenção, direitos do titular, contratos e resposta a incidente. Produto + assessoria jurídica. |
| Custos/despesas obrigatórias | **Pendente** | Não foram contratados serviços nem feitos gastos. Confirmar plano Vercel/Supabase, retenção/backup, Meta, Asaas, domínio, e-mail, suporte e orçamento de IA futura; Produto/Financeiro. |
| Programa Beta | **Pendente** | Definir empresas, convite/consentimento, suporte, limites, saída e rollback. Produto/Work 2. |
| Publicação, cobrança, mensagens e IA reais | **Bloqueado por restrições atuais** | Requer autorização própria; nenhuma ação real ocorreu. |

## Impedimentos críticos para comercialização

1. **Backup cifrado sem restauração íntegra comprovada — Work 1.** Critério: workflow isolado conclui restore e checksums/contagens documentados sem conflito de objetos. O backup sintético não substitui essa prova.
2. **Menor privilégio financeiro não aplicado no projeto de testes compartilhado — Work 1.** Hoje agent/analyst podem ler contratos/pagamentos da própria organização. Critério: migration correctiva revisada, backup validado, autorização para aplicar ao ambiente e teste negativo pós-aplicação; nunca aplicar sem autorização.
3. **Proteção contra senha comprometida desativada — operador Supabase/Work 1.** Critério: ativada e validada no ambiente que receberá clientes.
4. **Autenticação/abuso sem teste real — Work 2 e responsáveis dos módulos.** Critério: validar fluxo e revogação real, limites de tentativas/rate limit e bloqueio de abuso com usuários descartáveis, sem SSO Vercel.
5. **Alertas operacionais sem destino e limiares — Work 2/3/5 + operação.** Critério: alerta sintético de erro, indisponibilidade e consumo excessivo chega ao responsável e o procedimento de resposta é ensaiado.
6. **Integrações reais de cobrança e WhatsApp ainda sem homologação autorizada — Work 1/4.** Critério: executar somente no sandbox/conta oficial depois de autorização separada e sem cobrança/mensagem a cliente real.
7. **IA desativada por política e ainda não chamada ao provedor — Work 5.** Para vender a promessa de atendimento com IA, o modo ativo exige aprovação posterior, limite de gasto e homologação humana. Nenhuma chamada paga foi feita.
8. **LGPD e condições comerciais sem parecer/aceite formal — Produto + Jurídico.** Critério: documentos/fluxos de dados e contratos revisados por assessor competente.
9. **Divergência residual nas cópias de duas migrações — Work 2.** Critério: uma fonte canônica documentada e branches de origem sincronizadas ou drift explicitamente controlado, sem conflitos inesperados em instalação/replay.

## Melhorias que podem ficar para depois do Beta fechado

- Rever os 12 índices sem uso e a FK sem índice após instrumentar consultas e tráfego representativo; não excluir/criar por inferência.
- Expandir carga acima do smoke de 200 requests depois de definir SLO, orçamento e janela de teste.
- Adicionar matriz de browsers além de Chromium e testes assistivos em dispositivos reais.
- Scanner de histórico Git completo e observabilidade avançada, mantendo segredo fora do cliente e alertas operacionais mínimos como pré-requisito.
- Revisão periódica das quotas/custos e segurança dos agentes, com IA desativada até autorização.

## Procedimentos de homologação e autorizações necessárias

**Executável sem intervenção adicional:** Actions em branches de teste, PostgreSQL/Docker descartáveis, contratos simulados, build, E2E local, smoke de monitoramento e scanner de segredos da árvore atual.

**Requer autorização explícita antes de executar:**

- qualquer migração ou escrita no Supabase compartilhado `vuwbvibolcmuoecdpuqx`;
- uso de credencial/artefato cifrado para restaurar um backup real, mesmo em instância isolada;
- qualquer transação ou cobrança no Asaas, ainda que sandbox, enquanto a restrição atual estiver valendo;
- mensagens reais, validação Meta com destinatário e acesso a ativos empresariais;
- chamada paga à OpenAI ou ativação da IA;
- alterar variáveis/configuração de produção, publicar oficialmente, merge ou contratar plano/serviço.

**Conclusão:** o candidato unificado tem CI e testes descartáveis sólidos, mas não está pronto para clientes pagantes. O restore cifrado falhou, há uma policy financeira ampla no Supabase de testes e faltam validações operacionais e jurídicas. Não promover este Preview para produção nem declarar o lançamento aprovado.

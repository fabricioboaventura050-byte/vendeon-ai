# VENDEON LAUNCH — auditoria inicial de prontidão

**Data da coleta:** 09/12/2026 (horário de Brasília)  
**Branch de qualidade:** `feature/vendeon-launch`  
**Base:** `feature/integracao-final-vendeon-ai` no commit `62d58e029d7926f37e181cb3ae6e6773c64d9429`  
**Status desta auditoria:** **NÃO PRONTA PARA LANÇAMENTO**. Esta é a primeira rodada de controles executáveis; ainda não é uma homologação dos cinco Works integrados.

## Escopo e evidências coletadas

- Repositório público `fabricioboaventura050-byte/vendeon-ai`; framework Next.js e Supabase.
- A base de integração contém rotas de autenticação de clientes, WhatsApp, agente de IA e cobrança Asaas Sandbox; migrações SQL e validações específicas de Asaas e WhatsApp.
- Branches independentes consultadas: Work 1 `feature/asaas-financeiro-sandbox` (`f451104e`), Work 3 `feature/vendeon-admin` (`25447a9`), Work 4 `feature/whatsapp-integracao-final` (`2e964a1`), Work 5 `feature/vendeon-intelligence` (`359b95e`). Work 2 é a branch-base de integração, cujo commit observado era de 06/12/2026 (`62d58e0`).
- Supabase de testes `vuwbvibolcmuoecdpuqx`: ativo e saudável, região `sa-east-1`, PostgreSQL 17.12. A listagem de migrações mostra 11 migrações aplicadas, incluindo fundação multiempresa, hardening e Sandbox Asaas. **Nenhuma migração foi aplicada nesta auditoria.**
- Preview Vercel da branch VENDEON LAUNCH no commit `9880141`: deployment READY; GET `/` respondeu HTTP 200 e GET `/api/billing/status` respondeu HTTP 200 com `ready:false`. [Abrir Preview](https://vendeon-769zfmpju-vendeon-ai.vercel.app).
- Advisories do Supabase em 09/12/2026: proteção contra senhas vazadas desativada; duas tabelas internas de cobrança com RLS e sem políticas; uma FK sem índice; 12 índices ainda não utilizados.
- No commit `9880141`, GitHub Actions passou com 9/9 testes estáticos, scanner de segredos dos arquivos versionados, lint, `npm audit --audit-level=moderate`, TypeScript e build. As primeiras execuções do scanner identificaram um falso positivo em atribuições vazias de `.env.example`; a regra foi corrigida para limitar o valor à mesma linha. [Execução aprovada](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48411193956). O scanner cobre a árvore atual, não o histórico Git completo.

As leituras do banco e do GitHub foram somente leitura. Os testes automatizados da branch verificam contratos de segurança no código/migrações. Eles são testes estáticos, não substituem testes de autorização contra PostgreSQL nem teste ponta a ponta com usuários reais de homologação.

## Matriz de qualidade

| Área | Estado | Evidência / critério de saída | Responsável pela correção |
|---|---|---|---|
| Contratos de bloqueio de IA e envio real | **Aprovado (9/9 contratos no commit 9880141)** | Teste confirma respostas 403 e ausência de chamada OpenAI/envio na base testada | Work 5 / Work 4 se falhar |
| Salvaguardas de cobrança Sandbox | **Aprovado (teste estático no commit 9880141)** | Teste verifica URL fixa Sandbox, flag explícita, autorização de gestor e idempotência | Work 1 |
| HMAC do webhook Meta e autenticação de mensagens | **Aprovado (teste estático no commit 9880141)** | Teste estático procura validação HMAC e autenticação de usuário; não envia mensagem | Work 4 |
| RLS e papéis no banco | **Parcial** | SQL revoga acesso público e ativa RLS; tabelas internas de cobrança sem política são restritas a `service_role`. Falta teste negativo com dois tenants e papéis | Work 1, Work 4 e Work 5; Work 2 integra |
| Credenciais no histórico e variáveis de produção | **Pendente** | Foi conferido apenas o modelo `.env.example`; não foi executado scanner completo de histórico/segredos | Work 2 e responsável Vercel |
| Migrações combinadas dos cinco Works | **Bloqueado** | Branch-base está atrasada em relação a commits dos Works; falta snapshot unificado e PostgreSQL descartável | Work 2 coordena; cada Work corrige sua migração |
| Backup restaurável | **Bloqueado** | Requer artefato restaurável e restauração isolada documentada pelo Work 1. Nenhuma operação no banco compartilhado | Work 1 |
| Teste ponta a ponta entre módulos | **Bloqueado** | Dependente da integração atualizada do Work 2 e de contas/fixtures descartáveis | Work 2; correções pelos Works donos |
| Desempenho e capacidade | **Pendente** | Requer ambiente de teste isolado, metas de volume e carga; não executado contra produção | Work 2 / Work 1 |
| Responsividade, acessibilidade e compatibilidade | **Pendente** | Não há execução de navegador/viewport nesta rodada | Work 2 |
| Cobrança real / mensagens reais / IA paga | **Bloqueado por restrição** | Não executado; funcionalidades continuam desativadas na base observada | Work 1 / Work 4 / Work 5 |
| Permissões globais do VENDEON ADMIN | **Bloqueado** | Work 3 mais novo que a base, não integrado nem testado em conjunto | Work 3; Work 2 integra |
| LGPD e contratos | **Pendente jurídico** | Revisão técnica não substitui avaliação do encarregado/advogado | Titular do produto e assessoria jurídica |
| Monitoramento e alertas | **Pendente** | Exige confirmação de configuração no Vercel e limiares de erro, disponibilidade e consumo | Work 2, Work 3 e Work 5 |
| Programa Beta | **Preparação pendente** | Deve começar com convites limitados, consentimento/documentos, suporte e critérios de saída | Produto/Work 2 |
| Custos operacionais | **Pendente** | Sem cenário de volume e sem confirmação do plano contratado; API OpenAI permanece desligada | Produto; Works 1, 4 e 5 informam consumo |

## Achados que bloqueiam comercialização

1. **Integração defasada:** a branch-base consultada não contém os commits mais recentes dos Works 1, 3, 4 e 5. Qualquer aprovação de CI desta branch só prova o snapshot de 06/12, não o produto que será integrado.
2. **Proteção contra senhas vazadas desligada no Supabase de testes.** Work 1 deve habilitá-la e demonstrar validação no ambiente apropriado antes de clientes reais.
3. **FK sem índice:** `billing_contracts.created_by` não tem índice de cobertura no relatório do Supabase. Work 1 deve avaliar e corrigir na migração do seu módulo, sem aplicar ao banco compartilhado nesta etapa.
4. **Teste de isolamento incompleto:** a configuração RLS das tabelas de cobrança interna é fechada a usuários comuns e sem política, o que é intencional para escrita server-side; faltam verificações negativas de leitura/escrita usando dois tenants e perfis reais.
5. **Backup e restauração não comprovados nesta rodada.** Work 1 deve apresentar backup íntegro e restauração verificada em banco descartável; não usar o banco compartilhado para ensaio.
6. **Falta homologação do WhatsApp real:** exige autorização e número/conta de teste da Meta. Até lá, inbound/outbound não conta como homologado; envio real segue bloqueado.
7. **Agentes e proteções de instrução sem teste de integração.** Work 5 deve fornecer bateria sem chamadas pagas, mostrando que preços, estoque e pagamentos desconhecidos não são inventados e que NEXUS não movimenta dinheiro.
8. **Admin global ainda não passou por validação integrada:** Work 3 deve provar que cliente comum não consulta métricas ou dados de outros tenants.
9. **Obrigações LGPD e custos totais ainda sem aceite jurídico/financeiro.**

Os achados do advisory não são todos falhas exploráveis: `asaas_billing_customers` e `asaas_webhook_events` não têm políticas para usuários autenticados e devem continuar acessíveis somente à camada de serviço. O alerta de RLS sem política é informativo, mas deve permanecer acompanhado para evitar abertura indevida.

## Estimativa inicial de custos (consulta em 09/12/2026)

Cenário mínimo de infraestrutura para operação comercial, antes de impostos e consumo acima dos limites incluídos:

- **Vercel Pro: US$ 20/mês**, com US$ 20 em crédito de uso incluído. A página atual do Vercel diferencia Hobby para uso pessoal e Pro para negócios; validar a conta e consumo contratado antes da decisão. [Preços Vercel](https://vercel.com/pricing)
- **Supabase Pro: US$ 25/mês**, incluindo recursos como backup automático por 7 dias e proteção contra senhas vazadas. Isso deixa uma referência de **US$ 45/mês** pelos dois serviços, antes de domínio, recursos excedentes, impostos e custos dos provedores. [Preços Supabase](https://supabase.com/pricing)
- **WhatsApp Meta:** custo variável por categoria, país de destino e modelo de mensagem; não estimei total sem volumes, categorias e tabela aplicável à conta. A API e custos devem ser conferidos no rate card da conta Meta antes da abertura Beta. [Visão geral oficial da WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview)
- **Asaas:** cobrança variável por transação/forma de pagamento, conforme taxas aplicáveis à conta e possíveis condições promocionais. Como exemplo da tabela pública consultada, cobranças recebidas indicavam Pix e boleto a R$ 2,15 padrão e R$ 1,08 promocional, e cartão à vista de 2,99% (ou 1,99% durante a condição promocional) mais R$ 0,49; confirme a taxa contratada no painel antes de modelar margem. [Preços e taxas Asaas](https://www.asaas.com/precos-e-taxas)
- **OpenAI:** custo atual projetado é zero enquanto integração/IA permanecer desligada. Ao ativar futuramente, custo dependerá do modelo, tokens de entrada/saída e volume; não fiz chamadas pagas. [Preços da API OpenAI](https://developers.openai.com/api/docs/pricing)
- Domínio, e-mail transacional, monitoramento externo, suporte e eventual orientação jurídica não estão incluídos. A conta/planos contratados do projeto não foram confirmados; US$ 45 é referência de preço público e não uma previsão de fatura.

## Próximos critérios para mudar para “pronta para Beta”

- Work 2 atualizar sua branch de integração após incorporar os Works autorizados e publicar um Preview isolado.
- Reexecutar este workflow e acrescentar testes contra o schema integrado em PostgreSQL descartável.
- Validar isolamento com duas empresas, dois usuários, papéis de cliente/atendente/admin e tentativas negativas.
- Restaurar um backup em ambiente descartável e documentar tempo, integridade e procedimento de reversão.
- Confirmar no Preview que IA, envio WhatsApp e cobrança de produção permanecem desligados; ensaiar apenas Sandbox e destinatário de teste autorizado, quando liberados.
- Fazer teste browser em viewport móvel e desktop, teclado/leitor de tela, disponibilidade e carga dentro de limites gratuitos.
- Confirmar alertas, plano de resposta a incidentes, responsáveis, retenção e recuperação.
- Obter revisão jurídica de aviso de privacidade, termos, bases legais, contratos de operador/controlador, retenção, direitos dos titulares e resposta a incidentes.
- Estimar custo por empresa com cenários de mensagens, armazenamento, tráfego, uso de IA futuro, suporte, domínio e planos efetivamente contratados.
- Iniciar Beta fechado, sem cobrança, com empresas convidadas e critérios de interrupção. A aprovação do Beta não autoriza o lançamento oficial.

## Checklist definitivo de lançamento

- [ ] Work 2 concluiu integração e registrou commit/PR revisável.
- [ ] CI unificado: testes, lint, audit de dependências, tipos e build aprovados.
- [ ] Migrações combinadas passaram em PostgreSQL descartável e teste de repetição/idempotência.
- [ ] Isolamento multiempresa e matriz de permissões aprovados por testes negativos.
- [ ] Backup foi restaurado com sucesso em ambiente isolado.
- [ ] Scanner de segredos e revisão de variáveis dos ambientes Vercel concluídos, sem divulgar valores.
- [ ] Financeiro aprovado em Sandbox; produção permanece sem cobranças até autorização própria.
- [ ] WhatsApp aprovado em homologação Meta autorizada; nenhum envio a destinatário não consentido.
- [ ] IA aprovada em simulações offline e limite de consumo/kill switch verificados; ativação requer decisão separada.
- [ ] VENDEON ADMIN aprovado contra acesso cruzado e operações auditadas.
- [ ] Testes de navegador, acessibilidade, responsividade e compatibilidade aprovados.
- [ ] Monitoramento, alertas, plantão, rollback e comunicação de incidente testados.
- [ ] Custos operacionais e despesas obrigatórias aceitos pelo responsável.
- [ ] Documentos LGPD revisados juridicamente e fluxos de titulares implementados.
- [ ] Beta fechado concluído e critérios de saída satisfeitos.
- [ ] Aprovação explícita do responsável para publicação e cobrança.

**Conclusão:** a base já tem guardrails importantes de segurança e agora ganhou um gate automatizado de lançamento. Há evidência suficiente para continuar testes em Preview; não há evidência suficiente para receber clientes pagantes ou anunciar lançamento oficial.


---

# Atualização independente — 09/12/2026

Esta atualização substitui a classificação da matriz inicial para os itens reavaliados. A prontidão continua **BLOQUEADA PARA LANÇAMENTO COMERCIAL**.

## Snapshot e limites da auditoria

Branches lidas em modo somente leitura:

| Work | Branch | Commit avaliado |
|---|---|---|
| Work 1 — operação/Asaas | `feature/asaas-financeiro-sandbox` | `f451104e3a8b191d31490e803f85049fde69e261` |
| Work 2 — integração | `feature/vendeon-integracao-homologacao` | `74238eb949e5793245823cb35822a82c5d4f96cc` |
| Work 3 — VENDEON ADMIN | `feature/vendeon-admin` | `fecf08e8d933d54b083588d4aa644440828e1bc0` |
| Work 4 — WhatsApp | `feature/whatsapp-integracao-final` | `82f00e1e83b715c826dc0335ee69d43ffc36d510` |
| Work 5 — Intelligence | `feature/vendeon-intelligence` | `6e5ca3f2d4413b421130818a62521ff89a763268` |
| Work 6 — Launch | `feature/vendeon-launch` | `800f7e7fd5ea4cf73a32bb1d09385dc97eb545a7` |

Nenhuma branch dos Works 1 a 5 foi modificada. Nenhuma migração foi aplicada ao Supabase compartilhado. O PostgreSQL 17 do workflow é efêmero e recebe apenas organizações, usuários e pagamentos sintéticos.

## Matriz atualizada

| Área | Estado | Evidência e critério objetivo | Responsável |
|---|---|---|---|
| Contratos Asaas, falhas simuladas e duplicidade | **Aprovado em simulação (16/16)** | Testes Node do Work 1 passaram; cobrem Pix, boleto, recorrência, renovação, cancelamento, inadimplência, estorno, chargeback e replay idempotente. Sem chamadas ao Asaas | Work 1 |
| VENDEON ADMIN, autorização e falha de auditoria | **Aprovado em testes do módulo (12/12)** | Testes do Work 3 passaram; o helper agora falha explicitamente e mudanças críticas usam RPC atômica com auditoria | Work 3 |
| WhatsApp, política, consentimento e duplicidade | **Aprovado em testes simulados (13/13)** | Contratos de webhook, HMAC, número, tipos de mídia, consentimento, janela, status e erro Meta passaram; não houve mensagem real | Work 4 |
| VICK AI, ALFA AI, NEXUS AI e adaptadores | **Aprovado em simulação (30/30)** | Quota antes da execução, flag fechada, timeout, falhas do provedor, resposta inválida, injeção de instrução, fatos não confirmados e vedação financeira do NEXUS passaram. Nenhuma chamada OpenAI | Work 5 |
| Contratos combinados dos módulos | **Aprovado em simulação (71/71)** | Testes dos Works 1, 3, 4 e 5 executados por checkout somente leitura de cada branch; dependência PGlite do Work 5 instalada apenas no runner efêmero | Work 1, 3, 4 e 5 |
| Lint, dependências, TypeScript e build da branch integrada atual | **Aprovado** | No run [48418227014](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48418227014), `npm audit --audit-level=high`, lint, `tsc --noEmit`, testes integrados, testes comerciais e build concluíram sem falhas. O teste E2E daquele run foi interrompido por processo local remanescente do próprio teste de carga; o processo foi isolado por grupo antes do run seguinte | Work 2 / Launch |
| Capacidade local | **Aprovado no limite ensaiado** | 200 GETs locais em concorrência 20, páginas comerciais, 0 falhas, p50 25 ms e p95 75 ms no run [48418641173](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48418641173). É um smoke test de capacidade da build local, não uma previsão de carga de produção | Work 2 / Launch |
| E2E, acessibilidade e responsividade | **Aprovado no Preview local (30/30)** | O workflow [48418641173](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48418641173) aprovou as 14 rotas em desktop e celular, link de salto, menu móvel, overflow e axe WCAG 2.1/2.2 AA: 30 testes passaram. Compatibilidade entre navegadores além de Chromium e leitor de tela manual continuam pendentes | Work 2 |
| Aplicação PostgreSQL combinada e reexecução idempotente | **Reprovado / bloqueador** | PostgreSQL 17 abortou no bootstrap SQL ao compilar `claim_organization_invitation` dentro de `schema.sql`, com erro de sintaxe em `declare`. Por isso não se pode aprovar, ainda, RLS dinâmica nem replay idempotente de todas as migrações | Work 2 corrige o snapshot; Work 1/3/4/5 corrigem apenas se seus arquivos falharem depois |
| Backup sintético e restauração | **Pendente / bloqueado pelo bootstrap SQL** | O harness de `pg_dump -Fc`, `pg_restore --list`, restauração em outro banco efêmero e comparação de contagens está implementado; a falha anterior ocorre antes do dump e impede registrar aprovação | Work 1 coordena o procedimento; Launch repete quando o bootstrap SQL estiver válido |
| Backup real do Supabase | **Pendente / exige autorização antes de acessar dados/artefato** | Não usei workflows que dependem de segredo ou artefato contendo dados reais. O teste sintético não comprova backup/restauração do projeto de testes | Work 1 prepara o artefato sanitizado/procedimento; titular autoriza o uso |
| Leitura de dados financeiros por usuário | **Pendente de execução SQL dinâmica** | Migração integrada restringe contratos e pagamentos a owner/admin; teste PostgreSQL foi preparado para owner, agent e usuário multiempresa, e para negar leitura das tabelas internas a `authenticated`. Ainda não passou pelo bootstrap SQL | Work 1 / Work 2 |
| Migração Work 3 e WhatsApp Work 4 na branch integrada | **Bloqueado** | A branch integrada não contém `20261209_test_vendeon_admin.sql`, `20261209_whatsapp_cloud_api.sql`, `app/api/admin/audit.mjs` nem `app/lib/whatsapp-server.ts` das branches atuais. O coletor de Launch exige as duas migrações e compara duplicatas por hash antes de aplicar | Work 2 integra; Work 3 e Work 4 revisam os próprios commits |
| Schema de instalação limpa do Work 2 | **Reprovado / bloqueador** | O arquivo `schema.sql` contém um cabeçalho literal `Warning: truncated output…` que não é SQL; após remover apenas esse invólucro na cópia descartável, a compilação ainda falha no corpo de `claim_organization_invitation`. O arquivo original não foi alterado | Work 2 |
| Segurança do projeto Supabase de testes | **Pendente / bloqueador para produção** | Advisory de 09/12 às 22:11 UTC: proteção contra senhas vazadas desativada; duas tabelas Asaas com RLS sem políticas (intencionalmente privadas); uma FK sem índice; 12 índices sem uso registrado | Work 1 / responsável Supabase |
| FK `billing_contracts.created_by` | **Correção recomendada, não aplicada** | Avaliar índice `billing_contracts(created_by)` em migração revisada e validar plano/custo de escrita. Nenhum índice removido | Work 1 |
| 12 índices sem uso | **Observação, sem remoção** | Banco pequeno/de teste e baixa carga tornam a métrica inconclusiva. Manter; medir em volume representativo e avaliar cada índice antes de propor remoção | Work 1 / Work 2 |
| Segredos | **Aprovado parcialmente** | Scanner da branch Launch inspeciona os arquivos versionados e passou no gate; histórico completo Git, configurações Vercel e segredo Meta/Asaas/OpenAI não foram exportados nem lidos nesta auditoria | Work 2 e titulares dos provedores |
| Monitoramento e alertas | **Pendente** | Código de observabilidade do Admin consulta uso/estado sem retornar tokens; não há evidência de alertas reais de disponibilidade, erros ou consumo configurados nos provedores | Work 2 / Work 3 / Work 5 |
| LGPD | **Pendente jurídico** | Revisão técnica abaixo não valida termos, bases legais, contratos, transferência internacional ou política de retenção | Controlador/encarregado e assessoria jurídica |
| Mensagens e cobrança reais; IA paga | **Bloqueado por restrição** | Não executados. Envio WhatsApp, Asaas, OpenAI e flags de IA/financeiro precisam permanecer fechados até autorização e homologação específica | Work 1 / Work 4 / Work 5 |

### Achado SQL que bloqueia validação de banco

O erro observado no run PostgreSQL 17 é objetivo e reproduzível em [Actions 48418227014](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48418227014). O job não chegou a executar os testes dinâmicos de acesso, duplicidade financeira, falha de auditoria, replay das migrações ou restauração do dump. Não classificar essas áreas como aprovadas até um novo run com PostgreSQL concluído.

O harness inclui testes dinâmicos preparados para:

- Dois tenants, owner/admin, agent, analyst e um usuário associado a duas empresas.
- Leitura cruzada negada e escrita em organização não vinculada negada.
- Contratos e pagamentos financeiros invisíveis a agent; tabelas internas e tokens sem privilégio de leitura autenticada.
- Webhook Asaas processado uma vez; replay não cria pagamento duplicado; chamada de usuário autenticado negada.
- Ação administrativa revertida integralmente quando o trigger de auditoria falha; suspensão/reativação posterior preservando registros.
- Dump e restauração para um banco PostgreSQL descartável com verificação de contagens.

## Correções atribuídas

| Achado | Work dono | Correção verificável |
|---|---|---|
| `schema.sql` contém texto de aviso e bootstrap falha em `claim_organization_invitation` | Work 2 | Remover texto não SQL, corrigir função/migração e obter run PostgreSQL 17 verde, incluindo aplicação e reexecução |
| Migração e API atual do VENDEON ADMIN ausentes na integração | Work 2 integra; Work 3 fornece/revisa | Incluir migração `20261209_test_vendeon_admin.sql` e código com RPC de auditoria atômica; testes de falha de auditoria e suspensão/reativação devem passar |
| Migração e API multiempresa do WhatsApp ausentes na integração | Work 2 integra; Work 4 fornece/revisa | Incluir migração `20261209_whatsapp_cloud_api.sql` e rotas que exigem organização explícita e membership exata por usuário; manter envio desativado |
| FK de `billing_contracts.created_by` sem índice | Work 1 | Avaliar e, se confirmado, preparar índice em migração; não remover índices não usados |
| Proteção contra senhas vazadas desativada | Responsável do projeto Supabase / Work 1 | Confirmar plano/configuração apropriada e demonstrar rejeição de senha comprometida em ambiente de teste; plano Free não inclui essa proteção |
| Restauração real ainda sem evidência | Work 1 | Fornecer um fluxo de backup sanitizado e restaurar em destino efêmero; não expor chaves nem usar o projeto compartilhado como alvo |

## Homologação e autorizações futuras

**Sem autorização adicional**, a suíte pode continuar: aplicar migrações nas bases efêmeras, executar testes simulados, validar previews, corrigir a branch Launch e repetir checks read-only dos Works.

**Exigem intervenção/autorização explícita no momento da execução:**

1. Acessar/exportar backup real ou dados do Supabase compartilhado para restauração, mesmo que o destino seja descartável.
2. Alterar configurações do projeto Supabase compartilhado, aplicar qualquer migração, habilitar proteção ou mudar grants/policies.
3. Ligar Asaas, enviar Pix/boleto/cartão de sandbox a contas reais de teste, ou qualquer operação que possa iniciar cobrança real.
4. Ativar envio de mensagens Meta; selecionar número/empresa destinatários, validar consentimento e executar mensagem real.
5. Ativar OpenAI ou outro provedor com custo, ainda que seja uma chamada de validação.
6. Publicar em produção, mudar domínio/aliases, fazer merge ou promover Preview.
7. Iniciar Beta com empresas reais e dados pessoais.

## Checklist de lançamento e contingência

Antes de vender acesso, exigir todos estes itens: integração de todos os cinco Works com SHAs fixados; PostgreSQL 17 limpo e atualizado duas vezes sem erro; RLS dinâmica entre tenants e papéis aprovada; restauração sintética e procedimento real de backup comprovados; E2E/acessibilidade/responsividade aprovados; monitoramento e alertas de erro, disponibilidade e consumo ativos; flags financeiras/WhatsApp/IA revisadas; teste de recuperação e playbook de incidente; documentos LGPD aprovados juridicamente; orçamento recorrente confirmado; Beta limitada com critério de saída.

Contingência: desligar primeiro as flags de WhatsApp, Asaas e IA; interromper novas ativações; preservar logs/auditoria; retornar a versão Preview anterior somente com autorização quando a decisão atingir produção; tratar correções de banco com migrações forward-only e backup verificado, sem exclusão de dados como estratégia de rollback. Registrar incidente, impacto, clientes afetados, horário, responsável e evidência de recuperação.

## LGPD: revisão técnica para avaliação jurídica

A assessoria deve confirmar: papéis de controlador/operador e contratos com Vercel, Supabase, Meta, Asaas e eventual OpenAI; base legal por finalidade e canal; aviso de privacidade e consentimentos; direitos dos titulares e fluxo de atendimento; retenção e descarte seguro; tratamento de dados de conversas/anexos; transferência internacional e suboperadores; medidas de segurança, registro de acesso e resposta/notificação de incidente; uso de dados em modelos e proibição de treinamento sem base/contrato; termos comerciais, Beta e cláusulas de responsabilidade. Este inventário é técnico e não constitui parecer jurídico.

## Custos obrigatórios a validar

Como referência pública consultada em 09/12/2026, Vercel Pro aparece a US$ 20/mês e Supabase Pro a partir de US$ 25/mês: referência mínima de **US$ 45/mês**, antes de uso acima da franquia, impostos, domínio, Meta, Asaas e IA. Supabase Free não oferece backup automático e nem a proteção contra senhas vazadas; o Pro informa backups diários retidos por 7 dias e inclui essa proteção. A conta/contrato vigente deve ser confirmada antes da Beta. Taxas Asaas e WhatsApp variam por tipo/volume/localidade/contrato; OpenAI custa zero enquanto desativada e passa a depender do modelo/uso após autorização.

Referências oficiais atualizadas:

- [Vercel Pricing](https://vercel.com/pricing)
- [Supabase Pricing](https://supabase.com/pricing)
- [Supabase Password Security](https://supabase.com/docs/guides/auth/password-security)
- [Asaas — preços e taxas](https://www.asaas.com/precos-e-taxas)
- [Meta — WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview)

## Preview observado

O Preview atual da branch Launch é [https://vendeon-eov4mt259-vendeon-ai.vercel.app](https://vendeon-eov4mt259-vendeon-ai.vercel.app), associado ao commit `800f7e7`, estado Vercel `READY`. A raiz respondeu HTTP 200 e `/api/billing/status` respondeu HTTP 200 com `ready:false`. `/comercial` respondeu HTTP 404 neste Preview. Esse Preview pertence ao snapshot da branch Launch e não deve ser tratado como Preview da integração atual do Work 2. Não houve promoção para produção.


### Registro do último resultado verificável

- Commit testado pelo workflow E2E/aplicação: `800f7e7fd5ea4cf73a32bb1d09385dc97eb545a7`.
- [Quality gate 48418641067](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48418641067): aprovado.
- [Homologação independente 48418641173](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48418641173): módulos 71/71 e build/commercial/E2E aprovado (30/30); PostgreSQL descartável reprovou no bootstrap SQL antes das asserções de segurança, replay e restauração.
- Capacidade local no mesmo run: 200 requisições / concorrência 20, p50 25 ms, p95 75 ms, zero falhas.
- O commit atual adicionou isolamento do checkout sob auditoria e do script de carga; os avisos de raiz de repositório do teste anterior devem desaparecer no novo run. A classificação não muda: bloqueada para comercialização por integração incompleta e PostgreSQL/migrações sem aprovação.

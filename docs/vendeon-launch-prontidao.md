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

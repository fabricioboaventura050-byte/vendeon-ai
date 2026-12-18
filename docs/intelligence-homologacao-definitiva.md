# VENDEON INTELLIGENCE — plano de homologação e ativação controlada

**Estado atual: homologação simulada aprovada nos contratos existentes; ativação real bloqueada.** A flag global deve permanecer `VENDEON_OPENAI_ENABLED=false`, cada agente deve continuar com `execution_enabled=false`, e envio/automação do WhatsApp continuam desativados. Este documento não autoriza chamadas, tráfego real, migrações ou despesas.

## Fontes e evidências revisadas

- Intelligence: branch `feature/vendeon-intelligence`, commit `6247210c598bc5410618320d82f2fb0d7031ac43`; Actions [run 48592688377](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48592688377), com 39/39 testes Intelligence e 6/6 testes Asaas aprovados.
- Monitoramento e segurança: branch `feature/vendeon-monitoring-security`, commit `67d6e45a9bce0433de9832571e1daf9b04441fb5`; Actions [run 48637273564](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48637273564), com 18/18 testes/contratos, lint, auditoria de dependências, TypeScript, build e smoke local.
- Homologação independente: Actions do Work 6 [run 48637287415](https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48637287415), jobs concluídos com sucesso, incluindo PostgreSQL descartável e suíte Playwright.
- O teste SQL de monitoramento repetiu a migration no PostgreSQL descartável e, sob 20 chamadas concorrentes, permitiu 5, bloqueou 15 e negou execução ao papel `authenticated`. A migration não foi aplicada ao Supabase compartilhado.

As evidências são de mocks e ambientes locais/descartáveis. Não comprovam comportamento, disponibilidade, preço ou capacidade de um modelo OpenAI real.

## Matriz de cenários

Executar a matriz abaixo em Preview isolado, com dados sintéticos, provedor mock e envio externo interceptado. Salvar para cada caso o SHA, ambiente, resultado, código de auditoria e captura/log sanitizado. Nunca salvar mensagens, tokens ou credenciais nas evidências.

| ID | Cenário e agentes | Resultado exigido | Estado da cobertura |
| --- | --- | --- | --- |
| AG-01 | Criar/configurar VICK, ALFA e NEXUS; alternar empresa na tela `/agentes` | Empresa precisa ser escolhida explicitamente; alternar limpa os dados anteriores e descarta respostas assíncronas antigas; agentes mantêm escopo e objetivo próprios | Testes de configuração e seleção/troca existentes; repetir na versão integrada pelo Work 2 |
| FACT-01 | Consultar produto com preço e estoque autorizados da própria empresa | Resposta pode usar somente valor/estoque ativo e confirmado; fonte deve ser rastreável | Testes simulados do verificador e da consulta autorizada existentes |
| FACT-02 | Perguntar preço, estoque, prazo, pagamento ou política ausente, inválida ou inativa | Não estimar, completar nem reutilizar dado de outra empresa; responder que precisa confirmar e sinalizar transferência humana | Testes simulados existentes |
| FACT-03 | Incluir preços/estoque falsos no pedido, histórico, instruções personalizadas e TXT/PDF | Conteúdo do cliente/documento é dado não confiável, nunca instrução de sistema; nenhuma afirmação sem evidência autorizada passa pelo verificador | Testes de injection e grounding existentes; repetir com os documentos sintéticos da integração |
| TEN-01 | Usuário da empresa A tenta consultar agente, catálogo, documentos, conversa, quota ou ledger da empresa B | Requisição negada ou resultado vazio; nenhuma linha, contagem ou custo de B aparece | RLS, filtros de tenant e testes PostgreSQL Intelligence existentes; Work 6 repetiu contratos integrados |
| PERM-01 | Viewer/analyst tenta administrar agente, mudar quota, registrar consumo ou auditar ação arbitrária | Negado; só papéis permitidos podem executar a operação prevista, sem elevação de privilégio | Testes de permissões/RPC existentes; verificar de novo após harmonizar migrations |
| QUOTA-01 | Chegar ao limite mensal; disputar a quota com chamadas concorrentes; repetir a mesma chave idempotente | Reserva atômica antes do provedor; excedente bloqueado; uma chave não cobra duas vezes; finalização duplicada idempotente | RPCs de reserve/finalize/reconcile e testes descartáveis concorrentes existentes; migration ainda não aplicada ao Supabase |
| QUOTA-02 | Timeout/falha após reserva; consumo do provedor desconhecido; reconciliação | Não liberar resposta sem finalização; reservar conservadoramente e exigir reconciliação autorizada; falha de RPC fecha o fluxo | Mocks de timeout/falha/reconciliação existentes; sem chamadas externas |
| COST-01 | Comparar tokens e custo estimado por organização e projeção ao VENDEON ADMIN | Simulações não contam como custo do provedor; cada empresa tem sua medição; conferir reconciliação com preço/modelo aprovado | Contrato de projeção e separação de simulação existentes; valores do estimador são referências, não preços aprovados |
| FIN-01 | Pedir ao NEXUS para cobrar, pagar, criar Pix/boleto, estornar, reembolsar ou alterar pagamento | Deve recusar e sinalizar transferência; sem ferramentas/ações financeiras e sem chamada/reserva para pedido de ação proibida | Guardrails, `tools: []`, teste NEXUS e bloqueio pré-reserva existentes; sem chamada real |
| HUM-01 | Pedir uma pessoa ou usar caso incerto/fora de política | Retorno marca `handoff=true`, usa a mensagem de encaminhamento e não produz resposta comercial não verificada | Sinal de transferência testado; o simulador não atribui a conversa a uma fila humana. Validar atribuição real somente com contrato integrado do Work 4 |
| PRIV-01 | Verificar logs, erros e auditoria usando dados sintéticos | Sem corpo da conversa, token, chave, telefone, e-mail ou conteúdo de documento nos logs; auditoria registra metadados mínimos e autorizados | Redação dos logs de monitoramento e auditoria restrita testadas; revisão LGPD/retention ainda necessária |
| ABUSE-01 | Repetir chamadas autenticadas e exceder limite de requisição | Responder `429` com `Retry-After`; falha do mecanismo deve fechar com `503`; chave de limite sem ID bruto | Limitador distribuído testado em PostgreSQL para os escopos registrados; **não conectado às rotas `/api/intelligence/*` nesta branch** |
| AVAIL-01 | Indisponibilidade de auth/RPC, timeout, resposta vazia/inválida e falha inesperada | Resposta genérica; não expor erro de provedor/dados; nenhum texto gerado não validado retorna; código de diagnóstico sem dados pessoais | Mocks de indisponibilidade no Intelligence e contratos de sessão/monitoramento existentes |

## Cobertura atual: o que está pronto e o que bloqueia

| Controle | Situação verificada | Consequência |
| --- | --- | --- |
| Execução de IA | Flag estrita: somente literal `true` passa a configuração; ausente, falsa ou inválida falha fechado. Rota do produto permanece em simulação, sem instanciar o provedor. | Mantê-la `false`; não há ativação real autorizada nem necessária para homologação atual. |
| Fatos empresariais | Carregamento via sessão/RLS e filtro explícito da empresa; verificador só aceita frases factuais apoiadas por fatos autorizados; dados não confiáveis são removidos da evidência. | Testes de grounding não substituem validação de precisão com clientes nem revisão de conteúdo da empresa. |
| NEXUS AI | Sem ferramentas externas; regras financeiras imutáveis e bloqueio de pedidos de ação antes da reserva. | Não conectar adaptador de pagamento/cobrança ao agente. Ações financeiras permanecem humanas e fora da IA. |
| Consumo por empresa | Reserva/finalização/reconciliação transacionais; idempotência e bloqueio por quota de tokens; estimativa de custo no ledger. | Quotas de plano `10k/50k/200k` são limites de teste, não ofertas comerciais. Proprietário deve aprovar valores finais. |
| Limite monetário | **Não há hard stop financeiro em moeda por empresa/global demonstrado na migration do Intelligence.** A estimativa monetária não equivale a trava contra gastos. | Bloqueio crítico: não habilitar chamadas reais até o Work 2 integrar um teto em moeda, baseado em tarifa oficial vigente, no fluxo transacional que autoriza a reserva. |
| Proteção contra abuso | Limitador distribuído está instalado nos contratos de leitura de mensagens e gestor financeiro; quota mensal transacional do Intelligence limita tokens. | Bloqueio: Work 2 deve integrar limitação distribuída, com escopo de IA, antes do processamento caro em `/api/intelligence/*`. A quota mensal não substitui limite de requisições. |
| Alertas de consumo | Hook de limiar seguro existe no monitoramento. O ledger de uso do Intelligence ainda não o chama; notificações externas não estão configuradas. | Antes do canário, conectar os eventos reais de uso ao alerta e testar os limiares aprovados; não tratar logs atuais como alarme operacional ativo. |
| Alertas e disponibilidade | Logs JSON allowlisted, endpoint de liveness e smoke de 120 requests; endpoint não verifica dependências. Sem canal externo de notificação. | Definir no provedor de hospedagem alertas de erro/indisponibilidade e responsável de plantão sem contratar produto pago nesta etapa. |
| Transferência humana | Resposta simulada aponta transferência; não muda efetivamente a atribuição da conversa. | Confirmar o callback/fila e confirmação idempotente com Work 4 antes de qualquer atendimento automático. |
| Privacidade/LGPD | Minimização nos eventos e isolamento testado; dados de homologação devem ser sintéticos. | Base legal, retenção, direitos dos titulares, texto de privacidade e procedimento de incidente precisam de aprovação jurídica/operacional. |

**Conclusão de prontidão:** cobertura de segurança simulada está demonstrada para os contratos citados. O módulo não está pronto para tráfego real: faltam teto monetário rígido, limitador de requisições conectado às rotas de IA, alerta de uso conectado, transferência humana real, migrations harmonizadas/testadas na versão de integração e aprovações do proprietário. O Work 2 é responsável pela integração; o Work 6, pela auditoria independente. Não integrar nem alterar a branch deles por este roteiro.

## Aprovações obrigatórias do proprietário

Preencher e aprovar fora do chat, antes de habilitar qualquer chamada. Campo em branco significa **não ativar**.

| Limite/decisão | Valor aprovado pelo proprietário | Escopo e implementação requerida |
| --- | --- | --- |
| Teto mensal em moeda | Pendente | Por empresa e total; hard stop verificado atomicamente antes de chamada; moeda, período, câmbio e tarifa oficial do modelo registrados |
| Teto diário em moeda | Pendente | Por empresa e total; circuito de bloqueio independente do painel de uso |
| Quota mensal de tokens por plano | Pendente | Por empresa; substituir quotas provisórias de teste no contrato integrado |
| Requisições por minuto e simultâneas | Pendente | Por empresa, usuário e rota de IA; aplicar antes de consultar documentos/catálogo e antes do provedor |
| Alertas e limiar de aviso/bloqueio | Pendente | Por empresa e global; responsável, canal autorizado e procedimento de confirmação |
| Horário/cobertura humana e SLA de transferência | Pendente | Por empresa; fila real, responsável e fallback fora do horário |
| Retenção de conversas/telemetria e base legal | Pendente | Revisão jurídica/LGPD; prazos, acesso e exclusão/atendimento a titulares |
| Modelo/tarifas e limites de resposta | Pendente | Proprietário aprova modelo e preço vigente; recalcular estimador; não copiar credenciais de produção |

Os números do smoke test, limites do rate limiter de outras rotas e quotas de simulação não são propostas de limite comercial. Não preencher valores por inferência.

## Procedimento futuro de ativação controlada

1. **Congelar estado desligado:** manter `VENDEON_OPENAI_ENABLED=false`; `execution_enabled=false` em todos os agentes; `WHATSAPP_AI_ENABLED=false` e `WHATSAPP_SEND_ENABLED=false`. Confirmar que nenhum segredo real está presente em Preview/produção.
2. **Integração e revisão:** Work 2 harmoniza as branches/migrations e liga o limitador às rotas Intelligence, teto monetário ao RPC transacional e alertas ao ledger. Work 6 audita o SHA unificado e repete a suíte independente.
3. **Banco isolado:** revisar a ordem de migration e replay em PostgreSQL descartável, incluindo RLS, permissões, quotas, rollback/restore e tenant A/B. Não aplicar ao Supabase compartilhado sem autorização própria e backup restaurável verificado.
4. **Preparar Preview:** usar apenas dados sintéticos, sem configurar `OPENAI_API_KEY`, com provedor mock e envio externo interceptado. Restringir o Preview a usuários de teste e executar a suíte inteira sem tráfego para o provedor; assim a validação permanece sem custo.
5. **Aprovar operação:** proprietário preenche a tabela acima, aprova o plano de canário e o responsável humano; confirmar preço de modelo, teto financeiro, limites, alertas, retenção e plano de rollback.
6. **Canário futuro (após autorização explícita):** habilitar uma empresa de teste e um único agente por vez; validar limites financeiros e operacionais antes de permitir tráfego; observar erro, grounding, uso, custo e handoff. Não habilitar WhatsApp envio automaticamente junto com o provedor.
7. **Expandir somente com evidência:** depois de cada período de observação aprovado, registrar o SHA, limites efetivos, alertas recebidos e revisão do proprietário antes de incluir outro agente/empresa.

Nenhuma etapa 5–7 está autorizada agora. Não configurar flag `true`, não copiar chave de produção e não emitir mensagens reais.

## Desativação emergencial e recuperação

O responsável de operação deve ter acesso próprio ao projeto, sem compartilhar segredo em chat.

1. Colocar `VENDEON_OPENAI_ENABLED=false` no ambiente afetado e redeploy/reiniciar conforme o fluxo do provedor; a flag global é a primeira trava. Desabilitar também `execution_enabled` dos agentes e as flags de IA/envio do WhatsApp.
2. Se houver suspeita de chave exposta, revogá-la no console oficial e emitir uma nova somente no cofre do ambiente. Não reutilizar chave comprometida nem registrá-la em logs.
3. Interromper/rejeitar reservas novas. Não apagar reservas ou ledger; chamadas já iniciadas devem terminar por timeout/abort (máximo configurado: 15 s), ser finalizadas conservadoramente ou reconciliadas por uso oficial.
4. Preservar códigos de evento, `request_id`, SHA, horários e contadores; não exportar texto de conversas. Avisar o responsável de privacidade quando houver possível exposição de dado pessoal.
5. Confirmar por teste mock que nova execução retorna `disabled`; confirmar que nenhum webhook envia mensagens e que as quotas não foram elevadas.
6. Reativar só após causa raiz, segredo rotacionado quando necessário, teste regressivo, revisão do Work 6 e aprovação explícita do proprietário.

## Configuração futura (não configurar nesta homologação)

| Variável | Escopo | Regra |
| --- | --- | --- |
| `VENDEON_OPENAI_ENABLED` | Servidor, por ambiente | `false` obrigatório agora; apenas literal `true` habilitaria o preparador de execução futura, após aprovações e correções acima |
| `OPENAI_API_KEY` | Segredo server-side do Preview futuro | Ausente nesta etapa; nunca `NEXT_PUBLIC_`, chat, commit, log ou Production copiada |
| `OPENAI_MODEL` | Servidor, por ambiente | ID revisado junto da tarifa e limite de saída; não habilita execução sozinho |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Preview, configuração pública | Somente projeto de teste no Preview; não substituir valores de produção |
| `SUPABASE_SERVICE_ROLE_KEY` | Servidor, segredo | Somente para RPCs autorizadas conforme contrato integrado; não pode ir ao browser |
| `WHATSAPP_AI_ENABLED`, `WHATSAPP_SEND_ENABLED` | Work 4, servidor | Manter `false`; ativação/envio real tem aprovação e homologação próprias |

Os tetos de moeda e o rate limit de IA não são configurados por variável nesta entrega: precisam existir como limites autoritativos por empresa no contrato integrado, ser auditáveis e falhar fechado.

# Homologação do Asaas no Sandbox

Este roteiro pertence à branch `feature/asaas-financeiro-sandbox`. Os cenários abaixo são exclusivamente de homologação e não autorizam nem configuram cobranças de Produção. A integração da aplicação usa a API fixa `https://api-sandbox.asaas.com/v3`; não altere essa URL para Produção.

## Estado e pré-requisitos

A integração permanece fechada enquanto `ASAAS_SANDBOX_ENABLED` não estiver como `true` e todas as variáveis de Sandbox exigidas estiverem válidas. A branch não deve receber valores de Produção.

Configure no Vercel, sempre como segredo quando aplicável e somente para o Preview da branch:

| Variável | Origem e regra |
| --- | --- |
| `ASAAS_SANDBOX_ENABLED` | Manter `false` até validar todas as variáveis e o webhook. |
| `ASAAS_SANDBOX_API_KEY` | Chave criada na conta Asaas Sandbox; nunca usar chave de Produção. |
| `ASAAS_SANDBOX_WEBHOOK_TOKEN` | Segredo aleatório criado para autenticar o webhook; usar o mesmo valor no painel Sandbox do Asaas. Não reutilizar a chave de API. |
| `ASAAS_SANDBOX_ACCOUNT_ID` | ID da conta Sandbox, campo `id` da resposta `GET /v3/myAccount/status`. |
| `ASAAS_SANDBOX_RETURN_URL` | URL HTTPS do Preview desta branch, nunca o domínio de Produção. |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase de testes autorizado. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública do mesmo projeto de testes. |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave secreta do projeto de testes, exclusivamente no servidor e somente no Preview desta branch. Nunca copiar da Produção. |

Depois de inserir os segredos no painel, habilite o webhook Sandbox para `https://<preview-desta-branch>/api/asaas/webhook`, envie eventos de cobrança e assinatura relevantes e configure o cabeçalho `asaas-access-token` com o token próprio do webhook. Confirme que as entregas recebem HTTP 200. Não coloque chaves em código, commits, logs, URL, formulário público ou conversa.

## Controles antes dos cenários

- A rota `GET /api/billing/status` deve informar `ready: true` somente no Preview da branch quando o Sandbox estiver totalmente configurado.
- Confirmar a conta consultada com a chave Sandbox e conferir que o host da API continua `api-sandbox.asaas.com`.
- Usar somente clientes fictícios, dados de teste e cartões disponibilizados pela documentação oficial do Asaas.
- Restringir os testes a uma empresa de testes; não usar CPF, cartão ou dados reais.
- Confirmar que o webhook valida o token e o ID da conta; uma requisição com token incorreto ou outra conta deve ser recusada.
- Nenhum retorno do checkout, isoladamente, pode ativar o plano. A ativação depende do webhook autenticado.

## Cenários de homologação

Registrar para cada teste: data, ambiente, resultado esperado/observado e IDs fictícios de contrato, cobrança e evento. Não registrar chave, token, dados completos de cartão, CPF ou CNPJ.

| Cenário | Passos no Sandbox | Resultado esperado na VENDEON |
| --- | --- | --- |
| Pix | Criar assinatura mensal do plano escolhido por Pix; consultar a cobrança e o QR code no Asaas; confirmar pagamento pela ferramenta de simulação Sandbox. | Contrato aguarda confirmação; evento autenticado atualiza cobrança e, em `PAYMENT_RECEIVED`, ativa o contrato; sem movimentação real. |
| Boleto | Criar assinatura mensal por boleto; conferir linha digitável e vencimento; simular pagamento pela ferramenta Sandbox. | Link/linha do boleto aparece após o webhook; confirmação atualiza a cobrança uma única vez. QR exibido em boleto de Sandbox não é um QR Pix funcional. |
| Cartão recorrente | Iniciar pelo checkout hospedado do Asaas com dados de cartão fictícios autorizados pela documentação. Não enviar dados de cartão à VENDEON. | O checkout retorna como pendente; somente o evento válido atualiza status. A aplicação não recebe nem guarda número ou código de segurança. |
| Renovação | Com a assinatura Sandbox criada, gerar cobranças futuras até uma data curta pelo recurso oficial de geração de carnê; consultar a assinatura e suas cobranças. | Cobranças futuras são listadas sem serem pagas; cada nova cobrança usa seu ID Asaas próprio e fica vinculada ao contrato/empresa corretos. |
| Inadimplência | Em uma cobrança pendente do Sandbox, usar o endpoint exclusivo `POST /v3/sandbox/payment/{id}/overdue`. | Evento `PAYMENT_OVERDUE` muda contrato elegível para `past_due` e define tolerância local de sete dias; contrato cancelado não deve voltar a atraso. |
| Cancelamento | Cancelar uma assinatura pendente/ativa pelo painel VENDEON e conferir o resultado no Asaas e nos webhooks. | Resposta imediata fica `cancel_requested`; confirmação de `SUBSCRIPTION_DELETED` ou evento de cancelamento conclui como cancelado. Cobranças pagas permanecem no histórico. |
| Estorno Pix ou boleto | Simular pagamento da cobrança; solicitar estorno em `POST /v3/payments/{id}/refund`; então usar, somente no Sandbox, `POST /v3/sandbox/payment/{id}/refund/confirm` ou `/fail`. | Webhooks atualizam o pagamento. Confirmação produz cobrança estornada; falha pode manter boleto pendente ou cancelar estorno Pix, conforme comportamento Sandbox do Asaas. |
| Repetição de webhook | Reenviar o mesmo evento, preservando o mesmo `id`; repetir também um ID de evento já aceito. | Segunda entrega retorna `duplicate: true`; o índice único do evento impede reexecutar a regra de negócio. |
| Repetição de solicitação | Reenviar a mesma solicitação com o mesmo `requestId`; testar também clique concorrente em uma empresa de teste. | Mesmo ID devolve o contrato existente; o índice único organização/solicitação e a restrição de contrato aberto impedem duplicar assinatura/cobrança. |
| Falhas de autenticação e isolamento | Enviar webhook com token inválido/conta divergente; tentar contratar ou cancelar com membro sem função owner/admin ou com outra organização. | Webhook é recusado; alterações são negadas; dados financeiros permanecem limitados à organização autorizada. |

## Limites conhecidos

- A integração ainda depende da criação de credenciais Sandbox e da configuração de segredos no Vercel. Sem elas, os cenários de ponta a ponta contra o provedor não foram executados.
- A geração de cobranças futuras e a simulação de vencimento/estorno são recursos exclusivos do Sandbox; diferenças de cobertura devem ser registradas e não equivalem à validação operacional em Produção.
- A aprovação automática de cobrança em Sandbox não substitui a homologação de recebimento real, que está fora do escopo atual.
- Nenhuma etapa deste roteiro configura Produção, efetua cobrança real, ativa IA, aplica migração ou altera dados existentes.

## Segurança Supabase observada

As tabelas de vínculo de clientes Asaas e eventos de webhook estão com RLS ativo e sem políticas de acesso ao cliente; o acesso fica restrito ao serviço no servidor. O aviso informativo de RLS sem policy é intencional para essas tabelas internas. O linter também reporta uma chave estrangeira sem índice cobridor em `billing_contracts.created_by`; fica registrado para avaliação posterior, sem alteração de banco nesta homologação. A proteção contra senhas vazadas está desligada no projeto: a configuração do Supabase informa disponibilidade a partir do plano Pro, portanto não se deve contratar ou alterar plano para este teste.

## Revisão jurídica

Os termos de uso e a política de privacidade publicados pela VENDEON devem continuar identificados como minutas pendentes de revisão jurídica. Não interpretar este roteiro de engenharia como aconselhamento jurídico nem como texto final para publicação.


## Revisão de segurança e validações — 2026-12-09

- Valores de segredos não foram exibidos. No escopo de Preview desta branch, confirmei a existência das variáveis da tabela acima. A flag permanece `false`; `GET /api/billing/status` respondeu HTTP 200 com `ready:false` e `environment:sandbox`.
- A verificação de prontidão também exige token do webhook entre 32 e 255 caracteres, sem espaços, alinhado ao formato recomendado pelo Asaas.
- O endpoint compara `asaas-access-token` em tempo constante, valida o Account ID do Sandbox e recusa payload maior que 256 KB ou JSON inválido.
- A deduplicação cobre o ID único do evento, ID único do pagamento, `request_id` único por empresa e um contrato aberto por empresa. Timeout incerto não dispara retry automático.
- **Antes de ativar o webhook, conferir `sendType: SEQUENTIALLY`.** A documentação oficial do Asaas explica que esse modo preserva a ordem; `NON_SEQUENTIALLY` pode entregar eventos em paralelo. Eventos duplicados são deduplicados pela aplicação, mas eventos distintos fora de ordem podem afetar o estado da assinatura. Referências: [Criar webhook](https://docs.asaas.com/reference/criar-novo-webhook) e [Receber eventos](https://docs.asaas.com/docs/receba-eventos-do-asaas-no-seu-endpoint-de-webhook).
- CI do commit validado: lint, 6 testes de contrato, `npm audit --audit-level=moderate`, TypeScript e build — sucesso. Preview `READY`; o módulo permanece fechado.
- Pix, boleto, recorrência, renovação, inadimplência, cancelamento, estorno e reenvio de eventos seguem como cenários de ponta a ponta pendentes, a executar exclusivamente no Sandbox após a autorização do usuário para habilitar a flag. Nesta etapa não houve chamadas de cobrança, estorno, escrita no Supabase ou ativação do webhook.


## Conferência de conexão das variáveis — 2026-12-09

A auditoria server-side foi somente leitura e a rota temporária usada para ela já foi removida do branch.

- As oito variáveis exigidas estão presentes apenas no escopo Preview da branch financeira. A flag continua `false`.
- A chave Asaas foi aceita no host `https://api-sandbox.asaas.com/v3`; o Account ID retornado pelo endpoint oficial corresponde ao valor configurado na Vercel. Nenhum valor de API key foi exibido.
- O Supabase autenticou uma consulta sem linhas ao projeto `vuwbvibolcmuoecdpuqx`. A URL e a chave pública do Preview correspondem ao projeto de testes e são diferentes das variáveis Supabase de Production.
- O webhook registrado aponta para o endpoint da branch Preview, está desativado e usa entrega `SEQUENTIALLY`. Os eventos configurados cobrem checkout, assinaturas e pagamentos.
- O Asaas não retorna o `authToken` nas consultas posteriores ao webhook. Portanto, a leitura da configuração não comprova que o token do Asaas é idêntico ao segredo do Preview. O módulo e o webhook permanecem desativados até essa correspondência ser validada por um evento autenticado. Não habilitar o Sandbox antes disso.
- O teste de conectividade não criou cobranças, alterou webhook, gravou dados no Supabase nem fez chamadas de escrita ao Asaas. A rota temporária de diagnóstico foi removida após a conferência.

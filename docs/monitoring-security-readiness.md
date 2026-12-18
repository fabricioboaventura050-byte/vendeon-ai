# Monitoramento e segurança operacional

## Escopo e limites

Esta entrega complementa os contratos do Work 6 na branch `feature/vendeon-launch`. Ela não configura um produto externo de monitoramento, não envia e-mail/WhatsApp e não ativa serviços pagos. Os alertas são registros JSON estruturados no log do servidor; regras de notificação fora da aplicação dependem da configuração futura do proprietário no provedor de hospedagem.

O endpoint `GET /api/health` é somente de liveness: confirma que o processo atende e não informa estado do banco, variáveis, deployment, usuário ou dados empresariais. Não deve ser usado como prova de prontidão funcional do sistema.

## Eventos

`lib/monitoring/telemetry.mjs` permite somente eventos de catálogo. Registra horário, severidade, identificador aleatório de correlação, código técnico, status HTTP e percentual de consumo quando aplicável. Não registra payloads, conteúdo de mensagens, cabeçalhos, tokens, credenciais, IP, e-mail ou IDs de empresa.

Eventos previstos: sessão rejeitada/expirada/revogada, bloqueio por limite, indisponibilidade da proteção, falha do provedor, erro interno, recuperação e cruzamento do limiar de consumo. O hook de consumo recebe somente contadores e deve ser ligado pelo Work 2 ao contrato de uso integrado.

## Limites distribuídos

`migrations/20261210_test_monitoring_rate_limits.sql` prepara uma janela fixa atômica por chave pseudonimizada e escopo. As rotas usam 120 leituras de mensagens por usuário/minuto e 8 operações financeiras de gestor por empresa/usuário/minuto. A reserva utiliza `INSERT ... ON CONFLICT DO UPDATE`, de modo que concorrência entre instâncias não dependa da memória do processo. O serviço falha fechado (`503`) se o RPC não estiver instalado ou acessível e devolve `429` com `Retry-After` ao exceder o limite.

A chave é SHA-256 do usuário (e, no escopo financeiro, da empresa e usuário); valores originais não são armazenados. A tabela fica em schema privado, não tem grants para usuários da aplicação e só a função pode acessá-la. A RPC só aceita o papel `service_role` e parâmetros limitados.

**Não aplicar a migração ao Supabase compartilhado nesta etapa.** O Work 2 deve revisar a ordem e integrar a migração; o Work 6 deve executar novamente o replay e os testes descartáveis antes de qualquer aplicação autorizada.

## Sessões

`verifyBearerSession` exige um único bearer token e consulta `auth.getUser(token)` no servidor a cada requisição protegida. Tokens expirados ou revogados são tratados como inválidos (`401`); falha do serviço de autenticação retorna `503`. As respostas não diferenciam motivos nem reproduzem mensagens do provedor. Segredos de servidor nunca são usados no browser.

## Diagnóstico e recuperação

1. Consultar o log do deployment pelo código do evento e `request_id`; os logs não contêm conteúdo de conversas.
2. Em `request.rate_limit_unavailable`, verificar a existência da migração/RPC no ambiente de Preview. Até corrigir, as rotas protegidas recusam a requisição.
3. Em `provider.failure`, verificar disponibilidade do provedor, timeout e estado do contrato. O consumidor não recebe detalhes técnicos sensíveis.
4. Em falha de autenticação, pedir que a pessoa entre novamente. Não reutilizar token expirado nem registrar seu valor.
5. Em comportamento anormal, manter as flags de IA, WhatsApp e cobrança desligadas, coletar os códigos do log e reverter somente com autorização explícita.
6. Não editar dados financeiros nem apagar registros de auditoria para “recuperar” uma falha. Para banco, preparar migração forward-only após backup restaurável verificado em ambiente descartável.

## Variáveis

Não há nova credencial para esta entrega. O limitador depende de `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`; as duas primeiras são configuração pública da aplicação, e a chave `service_role` é exclusivamente server-side. Ela não pode receber prefixo `NEXT_PUBLIC_`, aparecer no browser, logs ou chat. Flags de IA, WhatsApp e financeiro permanecem desligadas.

## Limitações conhecidas

- Os alertas estruturados são emitidos nos logs; entrega externa de notificações exige integração/limiares definidos pelo proprietário, sem envio real nesta etapa.
- A alerta de consumo está implementado como hook semântico e aguarda a conexão ao contrato unificado de usage pelo Work 2.
- A proteção de abuso exige a migração revisada e aplicada ao ambiente de homologação; em sua ausência, responde `503` sem liberar a operação.
- O health check é liveness, não verifica Supabase nem provedores externos.
- Os limites são parâmetros iniciais revisáveis após carga representativa; o teste local não representa capacidade de produção.


## Intelligence request limiting

The integration adds a 30-request-per-minute fixed-window limit per company and user to the mock Intelligence simulation endpoint. It runs after membership validation and before reading agent, knowledge, product, or usage records. It requires the server-only `SUPABASE_SERVICE_ROLE_KEY` and the additive migration `20261218_test_intelligence_rate_limit_scope.sql`. If either RPC or server configuration is absent, the route returns 503. The limit is provisional for security testing and must be reviewed by the owner before real provider traffic.

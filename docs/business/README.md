# VENDEON BUSINESS — prontidão comercial e operacional

**Data de referência:** 10/12/2026  
**Branch:** `feature/vendeon-business`  
**Base preservada:** VENDEON ADMIN `d854d9ea2000fd9c91dd5001c915b0bf0a58ec54`

## Conclusão executiva

A preparação operacional está documentada e testável, mas a VENDEON AI **ainda não está pronta para venda ou para um beta com dados reais**. O site comercial disponível na branch `feature/site-comercial-vendeon-ai` chama os três valores de provisórios, não oferece contratação, e mantém o formulário de pré-lançamento sem coleta. A branch desta preparação não incorpora nem altera o site comercial, a integração ou as branches de outros Works.

O checkout encontrado no código-base é estritamente Asaas Sandbox e permanece fechado pela configuração `ASAAS_SANDBOX_ENABLED=false`; a API de status retorna `ready:false` sem os segredos necessários. WhatsApp real, IA, suporte comercial e afiliados continuam sem validação/ativação. O cadastro técnico existe, mas não equivale a onboarding comercial concluído.

## Evidências consultadas

- O VENDEON ADMIN foi entregue no commit `d854d9e`. A execução GitHub Actions #40 (`48422146644`) reportou sucesso em testes, lint, build e migrações em PostgreSQL descartável, segundo a evidência da entrega administrativa. O Preview administrativo foi marcado READY em `https://vendeon-dgpeeht88-vendeon-ai.vercel.app`. O PR #4 é draft; não houve merge.
- A branch comercial do Work 2 contém `INTEGRACAO_COMERCIAL.md`, que classifica os preços como provisórios, o formulário como inativo e termos/privacidade como minutas.
- `app/api/billing/_shared.ts` fixa a API `https://api-sandbox.asaas.com/v3`, e o `checkout` exige `sandboxReady()`, associação autenticada com a organização e papel proprietário/administrador.
- `app/api/billing/cancel/route.ts` confere contrato e organização e apenas solicita cancelamento no Sandbox. O webhook exige token, ID da conta e grava o evento pelo RPC idempotente.
- `app/api/send-message/route.ts` bloqueia envio real com HTTP 403.
- Não foram criados clientes, enviados contatos, cobrados pagamentos, executadas migrações ou ativada IA durante esta preparação.

## Decisões e bloqueios

| Área | Situação verificável | Próxima condição |
| --- | --- | --- |
| Cadastro | Supabase Auth e criação inicial de organização/membership existem no código-base; confirmação e onboarding de produto ainda precisam ser observados em Preview | Credenciais Supabase de homologação e teste do fluxo sem dados pessoais reais |
| Contratação | Somente código de Sandbox, fechado e sem checkout pronto para venda | Homologar Sandbox, revisar contrato e autorizar configuração de segredos apenas em Preview |
| START / PRO / BUSINESS | R$ 59,90 / R$ 129,90 / R$ 249,90 são valores provisórios publicados no site comercial; recursos, limites, impostos e suporte não estão definidos | Aprovação do proprietário após custos reais, tributos e funcionalidades entregues |
| WhatsApp | Integração e custos ainda não homologados comercialmente | Work 2 conclui integração; validar número, consentimento, templates, suporte e pagador das tarifas |
| IA | Desativada; custos atuais de IA = R$ 0 porque não há chamadas reais | Work de Intelligence e segurança, limite de uso, preço por modelo e autorização explícita |
| Beta de 10 empresas | Protocolo preparado, sem inscrições nem clientes | Passar os gates deste relatório e decidir contrato, preço, suporte e tratamento de dados |
| Afiliados | Admin calcula comissão idempotente sobre pagamentos confirmados e aprova com auditoria; percentuais e regras públicas não foram aprovados | Proprietário e jurídico aprovam regra, atribuição, prazo, cancelamentos/estornos e fiscalidade |
| LGPD / contratos | Termos e privacidade disponíveis no site são minutas | Revisão jurídica antes de coleta, contratação ou beta externo |

## Configurações necessárias para homologação

1. Proprietário fornece/configura os segredos de projeto de **testes** diretamente no Vercel Preview: Supabase URL/chave pública e service role exclusivamente server-side, e, se for testar faturamento, chave, conta, token do webhook e URL de retorno Asaas Sandbox. Não compartilhar valores no chat, código, logs ou branch.
2. Manter `ASAAS_SANDBOX_ENABLED=false` até validar correspondência da conta, URL do Preview, token do webhook e os controles de webhook; testes de compra só após autorização explícita do proprietário.
3. Work 2 informa SHA integrado e status da homologação de WhatsApp/checkout; Work 5 fornece gates de disponibilidade, limites e segurança; Work 6 audita a versão final.
4. Proprietário decide entidade contratante, CNPJ/tributação, termos finais, privacidade, retenção, canal/horário de suporte, preço/limites, política de beta e política de afiliados.
5. Só então definir beta e suporte; nenhum dos passos é executado por este pacote.

## Leitura de custos

O modelo financeiro em [MODELO_FINANCEIRO.md](MODELO_FINANCEIRO.md) é uma simulação transparente a partir de preços públicos consultados em 10/12/2026. Ele não é orçamento fechado nem lucro líquido: exclui tributos, contabilidade, trabalho, tarifas variáveis adicionais, chargebacks/reembolsos, consumo excedente, câmbio/IOF e custos ainda desconhecidos. Cálculos e contratos de fonte têm teste automatizado em `tests/business-readiness.test.mjs`.

## Limites de integração

Nenhuma migration nova é necessária para esta preparação documental. Não foi aplicado schema nem migration ao Supabase. O módulo administrativo permanece separado e não é mesclado; a integração das áreas e resolução de conflitos pertence ao Work 2. A evidência de compatibilidade SQL do ADMIN vale para o SHA administrativo e dependências testadas naquela execução, não substitui replay da versão unificada pelo Work 2/Work 6.

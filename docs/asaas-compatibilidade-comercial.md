# Compatibilidade com o site comercial

Esta nota prepara a integração futura entre `feature/asaas-financeiro-sandbox` e `feature/site-comercial-vendeon-ai`. Não aplica merge, não altera a branch comercial e não habilita compra no site.

## Correspondência provisória de planos

| Página comercial | Catálogo do módulo financeiro | Valor mensal provisório |
| --- | --- | ---: |
| START | Inicial | R$ 59,90 |
| PRO | Profissional | R$ 129,90 |
| BUSINESS | Empresarial | R$ 249,90 |

Os valores coincidem entre as duas branches. Os nomes podem continuar diferentes internamente até eventual consolidação do catálogo.

## Separação atual

- `/comercial/planos` é apresentação; sua própria página informa que os planos são provisórios e não podem ser comprados.
- `/planos` é uma área do produto destinada ao painel autenticado e ao Sandbox. O botão permanece bloqueado enquanto a configuração estiver incompleta.
- Não vincular CTAs do site comercial ao checkout, nem prometer agentes, atendimento WhatsApp ou pagamentos disponíveis, antes de validação e de uma decisão explícita de lançamento.
- Uma futura unificação deverá manter o mesmo catálogo, acrescentar as rotas sem colisão, revisar textos/consentimentos e testar novamente o Preview. Produção e banco não fazem parte desta preparação.

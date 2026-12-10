# Modelo financeiro preliminar

**Valores de referência verificados em 10/12/2026.** É uma simulação de decisão, não previsão contábil ou compromisso comercial. Os planos exibidos na área comercial são provisórios e não estão disponíveis para compra. Nenhuma despesa/receita real foi criada por este documento.

## Custo fixo técnico mínimo de referência

| Item | Preço público considerado | Conversão | Estimativa mensal |
| --- | ---: | ---: | ---: |
| Supabase Pro, primeiro projeto | US$ 25/mês | PTAX venda R$ 5,6853/US$ | R$ 142,13 |
| Vercel Pro | US$ 20/mês | PTAX venda R$ 5,6853/US$ | R$ 113,71 |
| Domínio .br | R$ 40/ano | ÷ 12 | R$ 3,33 |
| **Piso técnico estimado** | **US$ 45 + domínio** | — | **R$ 259,17/mês** |

Fontes dinâmicas: [Supabase](https://supabase.com/pricing), [Vercel](https://vercel.com/pricing), [Registro.br](https://registro.br/dominio), [PTAX BCB — consulta diária](https://www.bcb.gov.br/estabilidadefinanceira/historicocotacoes). A referência de câmbio é a PTAX venda do último dia útil consultado, 09/12/2026. Vercel Hobby declara uso pessoal/não comercial; não é base segura para operação comercial. Supabase Pro começa em US$25/mês e pode ter excedentes. Valores não incluem IOF/spread, tributos ou alterações de tarifa.

## Contribuição por assinatura — cenário de cartão recorrente

Premissas: preços provisórios START R$59,90, PRO R$129,90 e BUSINESS R$249,90; taxa padrão pública de cartão para assinatura modelada como R$0,49 + 1,99% por cobrança; comissão de afiliado **hipotética de 10%** sobre valor confirmado, apenas para sensibilidade. A taxa divulgada pelo Asaas pode mudar por conta, promoção ou contrato; confirmar na conta do titular. Fonte: [preços e taxas do Asaas](https://www.asaas.com/precos-e-taxas). A comissão de 10% não é regra aprovada nem deve ser anunciada.

| Plano provisório | Preço | Taxa de cartão modelada | Comissão hipotética (10%) | Contribuição pré-custo fixo |
| --- | ---: | ---: | ---: | ---: |
| START | R$ 59,90 | R$ 1,68 | R$ 5,99 | R$ 52,23 |
| PRO | R$ 129,90 | R$ 3,08 | R$ 12,99 | R$ 113,83 |
| BUSINESS | R$ 249,90 | R$ 5,46 | R$ 24,99 | R$ 219,45 |

Fórmula por pagamento confirmado: `preço − (R$0,49 + 1,99% × preço) − (10% × preço)`. O cálculo arredonda a taxa a centavos por cobrança. Sem afiliado, a contribuição cresce pelo valor da comissão hipotética; sem taxa de cartão, não use esta tabela — Pix/boleto têm tarifa por transação e condições próprias.

## Ponto de equilíbrio simplificado

Cobrir apenas R$259,17 de infraestrutura estimada exigiria, isoladamente, **5 START**, **3 PRO** ou **2 BUSINESS** ativos pagando a cada mês. Mix ilustrativo de 4 START + 4 PRO + 2 BUSINESS: receita bruta R$1.259,00; taxas modeladas R$29,96; comissão hipotética R$125,90; contribuição após essas variáveis R$1.103,14; sobra de R$843,97 após o piso técnico.

Isto **não é lucro líquido**. O cálculo de equilíbrio é otimista e incompleto, pois ignora tributos, contabilidade, atendimento, implantação, reembolsos, inadimplência, custo de aquisição, horas do proprietário, suporte/monitoramento, segurança, variação de câmbio e qualquer excesso dos fornecedores. Portanto, não permite concluir que o negócio é sustentável. Calcular novamente com notas/cotações e dados reais de utilização antes de fixar preço.

## Custos variáveis e decisões ainda abertas

- **Asaas:** sem mensalidade anunciada; Pix e boleto têm tarifa por recebimento; cartão recorrente tem componente fixo e percentual. Confirmar condições reais na conta antes de qualquer checkout.
- **WhatsApp/Meta:** preço varia por país, categoria, rota e mensagem entregue; regras são atualizadas pela Meta. Inbound pode ter tratamento diferente; o responsável pela conta/número e pagador das mensagens ainda não foram confirmados. Não vender mensagens ilimitadas. Consultar a [tabela oficial da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/) antes de definir limites.
- **IA:** R$0 de chamadas reais hoje, pois a IA está desativada. Isso não significa custo futuro zero. Medir tokens/modelo por tarefa e definir quota, teto e repasse antes da ativação.
- **Suporte e operação:** horas de trabalho não precificadas; precisam compor custo unitário e SLA.
- **Tributos, contabilidade, legal, emissão fiscal e reembolsos:** sem valor estimado até definir entidade, município, regime e parecer profissional. Não inferir alíquota ou regime.

## Fontes e atualidade

Preços consultados em 10/12/2026; provedores podem alterar preço e condições. Faça nova conferência no dia em que forem aprovados planos, orçamento ou contrato. Não use valores deste documento como cotação de compra.

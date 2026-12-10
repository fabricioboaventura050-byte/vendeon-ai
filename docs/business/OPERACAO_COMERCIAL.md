# Procedimentos comerciais e operacionais propostos

Este procedimento descreve um fluxo a validar; não ativa contratação, mensagem, suporte ou cadastro comercial. Os nomes e valores dos planos são provisórios.

## Cadastro, contratação e onboarding

1. **Descoberta e consentimento:** antes de coletar dados de um prospect, publicar aviso de privacidade aprovado, finalidade, base legal, canal para direitos e prazo de retenção. O formulário comercial atual está desativado e não guarda inscrições.
2. **Cadastro técnico:** fluxo existente usa Supabase Auth e metadado `company_name`; o schema inicial cria organização e membership `owner`. Validar confirmação de e-mail, duplicidade, exclusão/retensão, acesso em mais de uma empresa e recuperação de conta em Preview. A criação técnica não significa contrato ativo.
3. **Qualificação e aceite:** somente após oferta e contrato aprovados, registrar versão do plano, preço, periodicidade, limites, tributos, suporte, renovação, cancelamento e tratamento de dados.
4. **Pagamento:** implementação atual chama Asaas Sandbox apenas com flags e segredos válidos. Checkout não deve ser chamado até homologação autorizada. Ativação não decorre da tela de retorno; depende de webhook autenticado e idempotente. Nunca receber cartão pela VENDEON.
5. **Onboarding:** confirmar empresa e usuários autorizados; coletar dados mínimos; explicar limites, segurança, canal de suporte e configuração de WhatsApp; começar com ambiente sem dados de consumidores. Não ligar IA nem envio de mensagens até os gates técnicos/legais.
6. **Acompanhamento:** registrar consentimentos, decisões e incidentes sem incluir segredos, conteúdo de conversas ou dados pessoais desnecessários.

## Suporte administrativo

**Estado atual:** canal, horário, responsável, SLA e sistema de tickets não definidos; não prometer disponibilidade. Antes do beta, proprietário define e publica canal empresarial (não presumir WhatsApp), janela de atendimento, criticidade, prazo de primeira resposta e escalonamento. Registrar ticket com ID, empresa, categoria, severidade, impacto, consentimentos, responsável, timestamps e resolução; limitar acesso por necessidade e estabelecer retenção. Incidente de segurança segue plano do Work 5 e responsável definido na governança LGPD.

## Cancelamento, reembolso e inadimplência

- **Cancelamento:** registrar solicitação, identidade/autoridade do solicitante, escopo, data e confirmação. A rota financeira do código-base só solicita cancelamento no Asaas Sandbox e mantém `cancel_requested` até confirmação por webhook; histórico financeiro deve ser preservado. Cancelamento não elimina dados automaticamente.
- **Reembolso:** procedimento operacional comercial ainda não implementado/homologado. Validar pagamento, motivo e elegibilidade; registrar aprovação, prazo, meio, estado do provedor e comunicação. Antes da política final, advogado deve avaliar CDC, natureza da relação, direito de arrependimento em contratação remota e contrato B2B/B2C. Não prometer prazo sem SLA do provedor. Não efetuar estorno nesta etapa.
- **Inadimplência:** definir vencimento, tolerância, aviso, suspensão gradual e restauração; comunicação externa segue desativada. No código Sandbox existe estado de inadimplência e janela técnica de tolerância, mas o calendário e os textos comerciais precisam validação. Não bloquear dados/exportação nem fazer exclusão automatizada sem política/parecer.
- **Reclamações e disputa:** preservar evidências mínimas, bloquear ação repetida, conciliar com o provedor e encaminhar divergência ao proprietário.

## Rotina diária do proprietário

**Início do dia:** revisar alertas de disponibilidade/segurança, falhas de webhook e fila de suporte; verificar que cobrança Sandbox, WhatsApp de saída e IA continuam bloqueados onde não autorizados.  
**Durante o dia:** atender somente tickets, conceder acesso mínimo, documentar alterações operacionais, conferir falhas e atrasos sem acessar conversas sem necessidade.  
**Fechamento:** reconciliar pagamentos apenas se o Sandbox estiver autorizado; conferir duplicidade, cancelamentos, estornos pendentes e reclamações; registrar custo/uso de provedores; registrar incidentes e decisões.  
**Semanal:** revisar usuários administrativos, privilégio mínimo, logs de auditoria, backups/restauração em procedimento separado, qualidade dos tickets e mudanças de limites.  
**Mensal:** conciliar faturamento/fees, revisar margem e inadimplência, verificar preços de fornecedores, renovar domínio, avaliar limites de IA/Meta (mantidos desligados até autorização) e revisar retenção.

Não inserir dados reais em arquivos Git, testes, tickets públicos ou relatórios de homologação. Separar dados e acesso por organização.

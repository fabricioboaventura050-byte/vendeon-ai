# Checklist comercial e operacional de lançamento

A caixa marcada indica evidência; as caixas abertas são decisões ou gates pendentes. Não marcar itens com base em estimativas ou telas demonstrativas.

## Produto e integração

- [x] Proposta de planos START/PRO/BUSINESS revisada com ressalva de preço e disponibilidade provisórios.
- [x] Fluxo técnico Asaas Sandbox, dependência de webhook e bloqueio por flag documentados.
- [ ] Work 2 publica SHA integrado homologável e contrato final de checkout.
- [ ] Work 2 comprova WhatsApp inbound/outbound, status, custos, multiempresa, idempotência e portabilidade.
- [ ] Work 4/5/Intelligence documenta limites operacionais; IA fica desativada até aprovação.
- [ ] Work 6 audita a versão integrada.
- [ ] Onboarding do produto, limites por plano e recuperação de conta testados em Preview; nenhuma promessa comercial pendente.

## Empresa, preço e finanças

- [ ] Proprietário confirma pessoa jurídica/contratante, endereço, CNPJ, atividade, emissão fiscal e conta bancária adequada.
- [ ] Contador valida regime, tributos, faturamento, retenções, conciliação e obrigações.
- [ ] Validar custo unitário real por cliente: Vercel, Supabase, WhatsApp, IA, suporte, implantação, inadimplência e reembolso.
- [ ] Aprovar preço, periodicidade, quotas, excedentes, trial, reajuste, cancelamento e renovação dos planos.
- [ ] Confirmar tarifa Asaas contratual e cotação cambial no dia; aprovar orçamento mensal e limites de gasto.
- [ ] Confirmar titularidade/renovação de domínio e configuração de e-mail de suporte.
- [ ] Definir conciliação financeira, emissão de nota e responsável por acessos.

## Operação e confiança

- [ ] Jurídico revisar termos, privacidade, contrato beta/comercial, cookies, propriedade intelectual, retenção e subprocessadores.
- [ ] Definir quem atua como controlador e operador em cada fluxo, finalidade/base legal por dado, minimização, canal de direitos, responsável/encarregado quando aplicável e retenção por categoria.
- [ ] Revisar compartilhamento/suboperadores, transferências internacionais, backups, exclusão/portabilidade, dados em conversas, segurança e registro de operações.
- [ ] Definir resposta e comunicação de incidente conforme LGPD e Resolução ANPD 15/2024; confirmar com jurídico os critérios e prazo aplicáveis ao agente.
- [ ] Nos termos, descrever entidade contratante, escopo disponível, limitações de WhatsApp/IA, preço, tributos, renovação, cancelamento, reembolso, SLA, propriedade intelectual, segurança, responsabilidade e foro.
- [ ] Revisar se o CDC e o direito de arrependimento em contratação remota se aplicam ao modelo concreto; não presumir que a regra seja igual para todas as relações B2B.
- [ ] Confirmar versão final em português simples e acessível, data de vigência, mecanismo de aceite e histórico de versão.
- [ ] Fontes oficiais para análise jurídica: [LGPD (Lei 13.709/2018)](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), [guia ANPD sobre agentes](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-para-definicoes-dos-agentes-de-tratamento-de-dados-pessoais-e-do-encarregado), [comunicação de incidentes ANPD](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis), [CDC](https://planalto.gov.br/ccivil_03/leis/l8078compilado.htm). Revisão profissional continua necessária.
- [ ] Nomear suporte, canal, horário, SLA, severidades e escalonamento.
- [ ] Aprovar políticas de cancelamento, estorno, atraso, bloqueio, exportação e eliminação.
- [ ] Aprovar regra afiliada: taxa, evento de atribuição, duração, estorno, pagamento, documento fiscal, fraude, LGPD e conflitos.
- [ ] Confirmar se comissão incide sobre valor efetivamente recebido ou bruto; definir atribuição, janela, divisão, estorno/chargeback, inadimplência, cancelamento, fraude, fiscalidade e calendário de prestação de contas.
- [ ] Confirmar que a administração registra cálculo idempotente e aprovação auditada; o módulo não movimenta dinheiro e não há pagamento de comissão implementado.
- [ ] Confirmar backup/restauração, disponibilidade, monitoramento e resposta a incidente.
- [ ] Manter envio externo, cobrança real, marketing afiliado e IA desligados até validações e autorização próprias.

## Beta e lançamento

- [ ] Aprovar o protocolo de dez empresas e definir se haverá gratuidade, duração e critérios.
- [ ] Selecionar participantes consentidos; não abrir formulário antes da política aprovada.
- [ ] Revisar acessibilidade, responsividade, performance e fluxos em versão integrada final.
- [ ] Fazer ensaio ponta a ponta em homologação, com contas e dados fictícios identificados; nunca envolver pagador ou contato real.
- [ ] Aprovar critérios de go/no-go e plano de rollback sem perda de dados.
- [ ] Autorizar publicação comercial somente depois dos itens críticos; essa autorização não foi dada nesta missão.

## Categorias de custo

**Possivelmente obrigatórias antes de operação comercial:** infraestrutura de produção compatível com uso comercial, domínio, entidade e obrigações contábeis/fiscais, jurídico, segurança/backup, suporte e tarifas de meios usados. A necessidade e o valor dependem de operação e cotação.

**Opcionais ou adiáveis:** anúncios pagos, CRM/ticket SaaS pago, automação de marketing, plano de IA, observabilidade paga adicional e add-ons de provedor. Priorizar solução gratuita sem violar limites/termos e sem usar Hobby Vercel em atividade comercial. “Grátis” não é garantia de adequação, disponibilidade ou custo total zero.

## Dependências externas a resolver pelo proprietário

1. Segredos apenas de homologação no painel Vercel, sem compartilhá-los por mensagem.
2. Credenciais/backup de Supabase de homologação e confirmação de que o alvo é de teste.
3. Decisões comerciais, tributárias, jurídicas, suporte, política de beta e afiliados.
4. Aceite de Work 2 para integração; parecer do Work 6; evidência de monitoramento do Work 5.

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
- [ ] Definir controlador/operadores, encarregado/canal LGPD, base legal, RIPD quando aplicável, direitos, incidentes e prazos.
- [ ] Nomear suporte, canal, horário, SLA, severidades e escalonamento.
- [ ] Aprovar políticas de cancelamento, estorno, atraso, bloqueio, exportação e eliminação.
- [ ] Aprovar regra afiliada: taxa, evento de atribuição, duração, estorno, pagamento, documento fiscal, fraude, LGPD e conflitos.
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

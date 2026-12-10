# Programa Beta — coorte planejada de 10 empresas

**Estado: preparado como protocolo, não aberto.** Nenhuma empresa foi convidada ou cadastrada e nenhuma vaga está sendo coletada. O formulário de pré-lançamento existente permanece desativado. Não usar este documento como oferta ou convite comercial.

## Objetivo e critérios

Validar onboarding, uso, compreensão dos limites, estabilidade e suporte com até dez empresas consentidas. Recrutamento só depois da aprovação do proprietário; grupo deve ser diversificado por porte/setor sem promessa de recurso que não exista. Excluir dados pessoais de consumidores e dados financeiros reais na primeira fase de teste. Usar dados sintéticos rotulados nos exercícios.

## Gatilhos obrigatórios para abrir

- Work 2 confirma commit integrado, checkout contratual e WhatsApp corretamente escopados; integrações externas continuam desligadas até autorização separada.
- Work 5 entrega alertas, rate limits, sessão e plano de incidente operacionais; Work 6 conclui auditoria independente sem bloqueio crítico.
- Backup e restauração testados na versão integrada; RLS/isolamento e migrações aprovados em PostgreSQL descartável.
- Supabase e Vercel de homologação configurados por segredo; projeto de produção separado e sem credenciais no Preview.
- Jurídico aprova termos, privacidade, consentimentos, contrato beta e regras de saída; proprietário nomeia responsável e canal de suporte.
- Escopo de beta é explicitamente gratuito ou pago, duração, custos cobertos, limites e reembolso definidos. Não converter automaticamente em assinatura.
- WhatsApp real, IA e cobranças seguem desligados até aprovação específica e validação do usuário. Se beta não requer esses recursos, não coletar credenciais de Meta/OpenAI.

## Execução controlada

1. Selecionar no máximo dez participantes após os gates; identificar como coorte e obter aceite informado, contato autorizado e objetivo de teste.
2. Registrar onboarding e consentimentos; usar ambiente de homologação segregado e dados não sensíveis. Nunca compartilhar conta entre empresas.
3. Reunir feedback por roteiro: primeiro acesso, configuração de empresa, navegação, entendimento de estado de WhatsApp/IA, suporte, encerramento e solicitação de exportação/exclusão.
4. Manter registro de incidentes, defeitos e decisões sem transcrever conversas/segredos; interromper participante se houver risco de exposição ou impacto financeiro.
5. Ao fim, encerrar acessos temporários, tratar dados conforme política aprovada, reportar descobertas e solicitar aceite separado para eventual contrato comercial.

## Métricas propostas (sem valores inventados)

Usar apenas após início e com contagem real: concluiu cadastro, ativação de acesso, tempo de onboarding, tickets por severidade, erros por fluxo, taxa de conclusão, uso de WhatsApp/IA se autorizados, custo medido por empresa, churn/saídas e satisfação voluntária. Enquanto coorte não iniciar, todos são **não medidos**, sem números a preencher.

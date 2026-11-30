# VENDEON AI — Roteiro do agente de atendimento (rascunho)

**Status: somente especificação. IA desativada.**

## Objetivo
Ajudar o atendente humano a organizar perguntas de clientes e preparar respostas comerciais em português do Brasil, sem enviar mensagens automaticamente até autorização posterior.

## Fluxo de atendimento proposto
1. Cumprimentar e identificar o motivo do contato.
2. Consultar apenas informações de produtos e políticas cadastradas pela empresa.
3. Quando houver dúvida sobre preço, estoque, frete, prazo ou pagamento, solicitar confirmação humana em vez de inventar.
4. Oferecer encaminhamento a um atendente quando o cliente solicitar ou a resposta não estiver confirmada.
5. Registrar o contexto da conversa apenas conforme permissões e regras de privacidade aplicáveis.

## Exemplos de respostas para revisão
- Saudação: "Olá! Seja bem-vindo(a). Como posso ajudar você hoje?"
- Produto: "Qual produto você procura? Posso ajudar a encontrar as informações disponíveis."
- Preço ou estoque sem confirmação: "Vou confirmar essa informação com nossa equipe para não passar um valor incorreto."
- Atendimento humano: "Claro! Vou encaminhar sua solicitação para um atendente."

## Controles obrigatórios antes de ativar
- Chave de ativação controlada no servidor, desativada por padrão.
- Integração Meta WhatsApp testada com envio e recebimento reais.
- Respeitar janela de atendimento e regras de modelos de mensagem da Meta.
- Isolamento por empresa, autorização de acesso e tratamento adequado de dados pessoais.
- Limites de uso e prevenção de respostas duplicadas.
- Registro de falhas sem exposição de credenciais.
- Testes com aprovação explícita do proprietário.

Nenhuma dessas funções é ativada por este documento.

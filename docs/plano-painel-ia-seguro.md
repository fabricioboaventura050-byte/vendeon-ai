# VENDEON AI — Preparação segura do painel e da IA

> Documento de trabalho. **Não habilita IA, não altera o banco e não publica em produção.**

## Diagnóstico do código atual (branch main, 30/11/2026)

- A interface principal está em `app/page.tsx`, com navegação para Caixa de entrada, Automações, Contatos, Produtos e respostas, Configurações.
- As conversas são carregadas de `/api/messages`; o envio usa `/api/send-message`.
- O estado visual `aiEnabled` é local à página. **Não deve ser interpretado como autorização para ligar a IA no servidor.**
- O menu da caixa de entrada mostra um contador fixo `3`, que pode induzir a erro.
- O texto de conexão do WhatsApp é fixo e pode não refletir o estado real.
- A mensagem genérica de falha no envio dificulta o diagnóstico.

## Próxima entrega proposta (somente em branch isolada)

1. Painel: contador de conversas derivado dos dados reais; estados vazios e carregamento claros; indicadores que não afirmem conexão sem confirmação do servidor; responsividade no Android.
2. Mensagens: erros de envio claros e não sensíveis; impedir duplicidade no clique; atualização da conversa somente após sucesso da API.
3. IA: seção de **pré-configuração**, com rascunho de tom de voz, saudação, horários e política de encaminhamento humano, sem ativação automática.
4. Segurança: nenhuma credencial no front-end; não registrar dados pessoais em logs; separar dados por empresa antes de disponibilizar o produto a terceiros.
5. Testes: build e checagens em prévia; nenhum deploy em produção antes do backup completo, restaurável e testado.

## Critérios de aceite

- Cadastro e login atuais continuam funcionando.
- Sem migração, escrita no Supabase ou mudança nas variáveis de produção.
- Respostas automáticas de IA continuam desativadas.
- Interface deixa explícito quando o WhatsApp não foi verificado.
- Alterações revisadas antes de qualquer publicação.

## Bloqueio para produção

Backup completo do PostgreSQL, armazenado fora do projeto e com restauração validada em ambiente separado. Não confundir exportação parcial de tabelas com backup restaurável.

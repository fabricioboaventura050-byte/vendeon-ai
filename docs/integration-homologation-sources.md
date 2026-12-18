# Integração de homologação em 18/12/2026

Base f36ef33e9fd22fd8ac76ab4b8a86d380a28127d9. Este registro atualiza a fotografia anterior de docs/work6-audit-handoff.md. Ticket de auditoria [#6](https://github.com/fabricioboaventura050-byte/vendeon-ai/issues/6).

- vendeon-admin em `5e29e13d803a09c5d6534ac830f96364d94579e4` — painel e totais do ADMIN
- whatsapp-integracao-final em `2b59984e91945a0d4e07962be953d250d342be10` — coexistência e validação Meta com bloqueio de suspensão preservado
- vendeon-monitoring-security em `942d7ebd0d388122e077e678645dfc3b902253b5` — saúde, limites e testes adaptados ao controle de acesso integrado
- asaas-financeiro-sandbox em `1f809aa8b232978d24ea3946871a506ac5e617d5` — roteiro Sandbox
- vendeon-academy-support em `32eb9812381622f05f49e6e6e4b3b07c96094c8d` — guias e testes comerciais
- vendeon-database-foundation em `fb29229280082b2495f51f20aa47f6b510a7e67c` — referência separada para instalação limpa, sem repetir a fundação sobre schema.sql
- vendeon-intelligence em `6247210c598bc5410618320d82f2fb0d7031ac43` — agentes já incorporados e desativados
- plataforma-operacional-testes em `329432638da9ace7eab2570ce7ade19d474ec8a5` — contratos já incorporados
- site-comercial-vendeon-ai em `cd9771eaae9bcb0f8d9391cb108b50eaf12fe936` — site já incorporado
- vendeon-business em `05c19a41540b23df9cba0ba906c5501bd1b4e88e` — documentação e testes presentes na base.

A migração de limites preserva USAGE no esquema compartilhado e restringe a tabela e a RPC. Sem a RPC, a leitura em /api/messages e a autorização de gestão financeira retornam 503 por segurança. Antes de habilitar esses fluxos, validar a migração no PostgreSQL descartável e obter autorização para o banco de testes. Nenhuma migração no Supabase foi executada nesta integração.

Manter desligados IA, envio e Sandbox. A assinatura de eventos e a remoção de vínculo continuam independentes do envio. A homologação depende da auditoria do SHA exato.

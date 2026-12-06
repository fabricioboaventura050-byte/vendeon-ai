# Integração da área comercial — VENDEON AI

Data de referência: 06/12/2026  
Branch: `feature/site-comercial-vendeon-ai`  
Branch de comparação: `feature/whatsapp-integracao-validada`

## Escopo e rotas

A área comercial é isolada em `app/comercial/` e contém 14 rotas:

- `/comercial`
- `/comercial/academy`
- `/comercial/agentes`
- `/comercial/ajuda`
- `/comercial/faq`
- `/comercial/funcionalidades`
- `/comercial/partners`
- `/comercial/planos`
- `/comercial/pre-lancamento`
- `/comercial/privacidade`
- `/comercial/security`
- `/comercial/sobre`
- `/comercial/support`
- `/comercial/termos`

Os valores de planos estão marcados como provisórios; pré-lançamento não envia nem guarda inscrições; termos e privacidade são minutas; WhatsApp e IA são apresentados como não validados/desativados.

## Arquivos da área comercial

- `app/comercial/SiteShell.tsx` — navegação comum, menu móvel, links institucionais e rodapé.
- `app/comercial/layout.tsx` — layout e metadados da seção.
- `app/comercial/site.css` — identidade visual, estados responsivos, foco e movimento reduzido.
- `app/comercial/page.tsx` — apresentação inicial e ilustração da interface.
- `app/comercial/academy/page.tsx` — VENDEON Academy.
- `app/comercial/agentes/page.tsx` — VICK AI, ALFA AI e NEXUS AI, sem execução.
- `app/comercial/ajuda/page.tsx` — central informativa.
- `app/comercial/faq/page.tsx` — perguntas frequentes.
- `app/comercial/funcionalidades/page.tsx` — status dos recursos.
- `app/comercial/partners/page.tsx` — programa de parceiros.
- `app/comercial/planos/page.tsx` — valores provisórios sem contratação.
- `app/comercial/pre-lancamento/page.tsx` — formulário desativado.
- `app/comercial/privacidade/page.tsx` — minuta de privacidade.
- `app/comercial/security/page.tsx` — informações de segurança e pendências.
- `app/comercial/sobre/page.tsx` — apresentação do projeto.
- `app/comercial/support/page.tsx` — proposta de suporte.
- `app/comercial/termos/page.tsx` — minuta de termos.

## Ajustes feitos nesta revisão

- `app/comercial/page.tsx`: a ilustração de demonstração agora expõe papel e nome acessíveis a leitores de tela.
- `app/comercial/site.css`: foco visível consistente para links, botões e controles FAQ; movimento de hover removido quando o sistema pede movimento reduzido.
- `INTEGRACAO_COMERCIAL.md`: este inventário e análise de integração.

## Comparação para futura integração

Na comparação feita em 06/12/2026, as branches divergiam: a comercial estava dois commits à frente do ancestral comum e a branch da plataforma um commit à frente. O conjunto de arquivos comerciais é novo sob `app/comercial/`; a mudança exclusiva da plataforma alcança `app/page.tsx`, `app/globals.css`, rotas de plataforma, biblioteca Supabase, migrações e `schema.sql`. Não foi identificado caminho de arquivo simultaneamente modificado nas duas linhas no comparativo consultado.

O risco imediato de conflito textual é baixo; ainda assim, antes de integração, atualize a branch comercial com a branch de plataforma e revise o diff novamente. Preserve o `app/layout.tsx` principal e o `app/globals.css` da plataforma: o layout comercial deve continuar escopado em `app/comercial/layout.tsx` e seu CSS em `app/comercial/site.css`. Não integrar migrações comerciais com mudanças de banco sem a autorização e os controles de backup correspondentes.

## Verificações disponíveis e limites

- O deployment Vercel de Preview no commit `35d4e590b21c46932df78179ba70582fc347045d` estava READY. O build passou compilação, TypeScript e geração de 23 páginas estáticas, incluindo as 14 rotas acima.
- O build registrou avisos de compatibilidade de peer dependency: ESLint 10.16.0 enquanto plugins usados por `eslint-config-next` declaram suporte até ESLint 9. Os avisos não impediram o build, mas a árvore deve ser alinhada na revisão de dependências.
- A consulta de GitHub Actions por workflow disparado por push para aquele commit retornou nenhuma execução.
- A inspeção visual autenticada em mobile e desktop ainda precisa ser concluída. Este documento não declara aprovação visual nem medição de Core Web Vitals.

Não houve merge, alteração de produção, mudança de banco, cobrança, envio de mensagens ou ativação de IA nesta revisão.

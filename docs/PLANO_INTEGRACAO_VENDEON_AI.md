# Plano de integração da VENDEON AI

Data: 09/12/2026  
Ambiente: branches de teste e Previews  
Estado: planejamento; nenhum merge ou alteração em produção foi executado.

## Responsabilidades e limites

| Work | Responsabilidade | Área de código prevista |
| --- | --- | --- |
| Work 1 | Plataforma principal, autenticação, multiempresa e financeiro Asaas Sandbox | rotas existentes em `app/`, `app/api/billing/`, `app/api/asaas/`, testes e migrações financeiras |
| Work 2 | Site comercial público | `app/comercial/`, CSS escopado, testes comerciais e conteúdo institucional |
| Work 3 | VENDEON ADMIN, com acesso de proprietário da plataforma | área administrativa isolada, rotas de servidor, testes e auditoria |

Cada Work mantém sua branch de origem. A consolidação deve ocorrer somente em uma branch de integração de teste, por PRs revisáveis. O PR #1 do site comercial permanece aberto como draft. Não publicar em produção, não executar migrações, não habilitar cobranças e manter a IA desativada.

## Mapa de rotas e fronteiras

| Módulo | Rotas/arquivos | Dados e acesso |
| --- | --- | --- |
| Plataforma | `/`, rotas do painel e estilos comuns em `app/globals.css` | Supabase Auth, organização ativa e RLS por empresa |
| Financeiro | `/planos`, `/api/billing/*`, `/api/asaas/webhook` | Asaas Sandbox; contrato e pagamentos vinculados a `organization_id`; confirmação por webhook no servidor |
| Comercial | 14 páginas em `/comercial/*` e seu layout em `app/comercial/layout.tsx` | Conteúdo público; sem acesso ao banco, checkout ou coleta da lista de espera |
| VENDEON ADMIN | reservar `/admin/*` quando o Work 3 definir a estrutura | acesso de proprietário validado no servidor; funções administrativas auditadas |

A rota comercial de planos (`/comercial/planos`) é independente da área autenticada `/planos`. CTAs comerciais não devem chamar checkout. A integração WhatsApp, mensagens automáticas, agentes de IA, convites, relatórios e pagamentos só podem ser descritos como disponíveis depois de implementação e homologação do Work responsável.

O CSS comercial agora fica sob `.comercial-site`, incluindo variáveis e classes comuns como `.breadcrumb`, `.avatar`, `.active` e `.eyebrow`; isso reduz colisões com o CSS do painel.

## Dependências e scripts

As branches financeira e comercial alteram `package.json` em pontos diferentes. A financeira adiciona `test:asaas` e integra o contrato Asaas ao build. A comercial define ESLint 9.39.5 (intervalo aceito pelos plugins do Next), `test:commercial` e testes comerciais. Na branch de integração, combinar explicitamente os scripts e manter o lockfile coerente:

- `lint`: ESLint sobre o repositório integrado.
- `test:asaas`: suíte contratual financeira.
- `test:commercial`: smoke tests das 14 páginas comerciais.
- `test:admin`: testes do Work 3 quando existirem.
- `test`: executar as suítes dos módulos integrados.
- `build`: executar os testes exigidos pela política de integração e então `next build`.

Antes de aprovar a consolidação, executar `npm ci` no lockfile final, `npm audit`, lint, testes, TypeScript e build. Não resolver divergência de lockfile com instalação local não reproduzível.

## Autenticação, autorização e isolamento

1. Manter o painel de empresas sob Supabase Auth e RLS; consultas de clientes, produtos, conversas e cobranças precisam carregar o escopo da empresa no servidor e no banco.
2. Restringir checkout/cancelamento financeiro a papéis gerenciais da empresa. Ativar assinatura somente após evento validado pelo webhook no servidor. Manter idempotência de request, payment e provider event.
3. Guardar Asaas API key, token de webhook, chave de serviço Supabase e segredos Meta somente em variáveis server-side dos ambientes de teste. Não copiar credenciais de produção.
4. O VENDEON ADMIN não pode confiar em um papel de funcionário de uma empresa para autorizar acesso global. O Work 3 deve definir um papel de proprietário separado, checado no servidor em cada rota administrativa; ações entre empresas devem gerar auditoria. Nunca expor service role no cliente.
5. Testar acesso não autenticado, proprietário, admin de empresa, funcionário, usuário de outra empresa e admin global. Cada caso deve provar que não consegue ler ou alterar dados fora do papel e do escopo.
6. Preservar flags: Asaas Sandbox fechado até homologação explicitamente autorizada; Meta sem envio real; agentes de IA desativados.

## Conflitos e compatibilidade observados

- As páginas comerciais vivem em `app/comercial/*`; não ocupam `/`, `/planos` ou `/api/*` da plataforma/financeiro.
- A área comercial importa CSS global do Next, mas seus seletores e tokens foram escopados em `.comercial-site` para evitar vazamento no painel.
- `package.json` é o único arquivo de código compartilhado que as branches comercial e financeira editam. Os campos devem ser combinados conforme a seção de scripts; o ESLint 9 e o lockfile comercial devem prevalecer para eliminar os peer warnings.
- Não há migração no módulo comercial. Migrações financeiras ou administrativas continuam responsabilidade do Work 1/3, em ambiente de teste, com autorização e validação de backup apropriadas.
- O Preview Vercel usa proteção SSO. Não criar bypass ou URL temporária pública para concluir inspeção visual.

## Ordem de homologação na branch de integração

1. Work 1 confirma a plataforma, RLS e Asaas Sandbox sem habilitar cobranças.
2. Revisar o diff do PR #1; integrar o site comercial somente à branch de teste, mantendo o PR em draft até a revisão visual.
3. Work 3 prepara o Admin em sua branch, sem acoplar autorizações globais às permissões de uma empresa. Revisar e testar essa branch antes de acrescentá-la à integração.
4. Resolver `package.json`/lockfile e manter os três conjuntos de testes. Confirmar que `next build` gera as rotas esperadas sem avisos de peer dependency.
5. Homologar na Preview integrada:
   - as 14 rotas comerciais em mobile e desktop; navegação por teclado, foco, títulos, contraste e leitor de tela;
   - autenticação e RBAC com usuários sintéticos de duas empresas;
   - CRM, equipe, relatórios, notificações e área de Admin sem vazamento entre empresas;
   - Asaas Sandbox: Pix/boleto/cartão de teste, webhook válido/inválido, evento repetido, renovação, cancelamento e inadimplência, sem pagamento real;
   - Meta e agentes de IA permanecem sem execução real.
6. Registrar resultados, capturas e limitações. Só considerar a plataforma pronta para comercialização após todas as áreas estarem implementadas, a inspeção visual ser concluída e os controles financeiros/administrativos passarem.
7. Manter a branch de integração como candidata de homologação. Produção, banco de produção, cobrança real e ativação de IA continuam fora deste plano.

## Aviso npm `cache-dir`

Os logs Vercel mostram `npm warn Unknown env config "cache-dir"`. A branch não tem `.npmrc` nem `vercel.json` que definam essa chave. O npm documenta configuração por variáveis `npm_config_*` e reconhece a opção `cache`, não `cache-dir`; isso sugere um parâmetro fornecido pelo ambiente de build, mas a origem exata não foi identificada sem ler variáveis de ambiente. O build passa. Não alteramos instalação/configuração do projeto: um `installCommand` em `vercel.json` substitui a configuração de instalação do projeto e poderia afetar futuros deploys de produção. Reinvestigar somente com configuração separada para Preview ou confirmação da Vercel.

## Pendências de homologação

- O Preview direto exige login Vercel via SSO no navegador desta sessão. Não foi solicitado nem tentado outro login ou bypass. CI, geração de páginas e análise estática passam, mas revisão visual interativa e Core Web Vitals continuam pendentes.
- A branch de integração tem commits que ainda não foram trazidos à comercial; uma comparação limpa de merge não substitui o teste integrado na Preview.

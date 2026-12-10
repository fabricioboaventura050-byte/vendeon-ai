import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "WhatsApp Business oficial | VENDEON Academy",
  description: "Passo a passo de homologação da Meta Cloud API, número existente, segurança, consentimento e recuperação de conexão.",
};

export default function WhatsAppGuidePage() {
  return <section className="page-wrap narrow">
    <p className="breadcrumb"><Link href="/comercial">Início</Link> / <Link href="/comercial/academy">Academy</Link> / WhatsApp oficial</p>
    <span className="eyebrow">Guia 03 · configuração oficial</span>
    <h1 className="page-title">Conecte o WhatsApp Business com segurança.</h1>
    <p className="lead">A VENDEON utiliza a Meta Cloud API oficial. Não use QR Code, extensões, sessões de navegador ou provedores não oficiais. O guia pode ser seguido pelo Chrome no Android; se um menu não aparecer, use “Versão para computador” no menu ⋮.</p>

    <article className="content-card" style={{ marginTop: 25 }}>
      <h3>Você não precisa comprar outra linha</h3>
      <p>Comece pelo número empresarial que já controla. A Meta decide, durante o fluxo oficial, se ele pode ser migrado para a Cloud API ou se a coexistência com o WhatsApp Business App está disponível para aquela empresa e número. Coexistência não é garantida. A tela atual da VENDEON aceita o término padrão do Embedded Signup; um término especial de coexistência ainda requer suporte/configuração do provedor. Se a Meta mostrar essa opção especial, interrompa o fluxo e peça validação antes de confirmar. Não apague a conta, não desinstale o aplicativo e não solicite novo número como primeira solução.</p>
      <p style={{ marginTop: 10 }}>A migração oficial pode alterar onde o número funciona. Confirme a opção e seus efeitos no aviso da Meta antes de prosseguir.</p>
    </article>

    <div className="content-stack" style={{ marginTop: 20 }}>
      <article className="content-card"><h3>Antes de começar</h3><ul>
        <li>Tenha acesso de administrador ao portfólio empresarial Meta e ao app VENDEON.</li>
        <li>Use HTTPS e um Preview de homologação, nunca Production durante esta preparação.</li>
        <li>Confirme que a integração foi habilitada para Tech Provider/Solution Partner e que as permissões e revisões exigidas pela Meta foram aprovadas.</li>
        <li>Prepare o número e o PIN de registro de 6 dígitos da empresa. O PIN não deve ser enviado pelo chat.</li>
        <li>Não avance se a página mostrar um número ou empresa diferente da selecionada no painel.</li>
      </ul></article>
      <article className="content-card"><h3>Configuração da Meta pelo Android</h3><ol>
        <li>No Chrome, abra <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">Meta for Developers → Apps</a> e selecione o app Business correto.</li>
        <li>Em <strong>Settings → Basic</strong>, copie o App ID e mantenha o App Secret protegido.</li>
        <li>Em <strong>Facebook Login for Business → Configurations</strong>, crie uma configuração pelo template atual de WhatsApp Embedded Signup (v4). Guarde o Configuration ID.</li>
        <li>Solicite apenas as permissões necessárias e aprovadas: <code>whatsapp_business_messaging</code> para mensagens; <code>whatsapp_business_management</code> para administrar números, modelos e configurações WhatsApp. <code>business_management</code> só deve ser incluída se o fluxo/escopos aprovados exigirem. A Meta pode exigir verificação de Tech Provider/Solution Partner, acesso avançado e App Review antes do onboarding de outras empresas.</li>
        <li>Cadastre o domínio HTTPS exato do Preview nas configurações de login/domínios e ative as opções OAuth e JavaScript SDK exigidas pela configuração Embedded Signup.</li>
        <li>Em <strong>Webhooks → WhatsApp Business Account</strong>, informe o callback HTTPS <code>https://SEU-PREVIEW/api/whatsapp</code> e o mesmo Verify Token secreto configurado no Preview. Assine pelo menos <code>messages</code> e <code>account_update</code>.</li>
        <li>Use Graph API <code>v27.0</code> nesta homologação. A configuração v4 é necessária; as versões v2 e v3 foram descontinuadas em 15/10/2026.</li>
      </ol><p>Os nomes dos menus podem variar conforme idioma e permissões do app. Não publique o App Secret, access token, Verify Token, PIN ou chave de criptografia em capturas de tela, e-mail aberto ou conversa.</p></article>
      <article className="content-card"><h3>Configuração protegida na Vercel</h3><p>Cadastre apenas no escopo <strong>Preview</strong> e branch de homologação. A lista utilizada pela integração é:</p><ul>
        <li><code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>: Project URL e chave publicável do projeto de testes.</li>
        <li><code>SUPABASE_SERVICE_ROLE_KEY</code>: chave secreta do mesmo projeto; servidor apenas.</li>
        <li><code>NEXT_PUBLIC_META_APP_ID</code> e <code>META_APP_ID</code>: App ID do Meta for Developers.</li>
        <li><code>META_APP_SECRET</code>: App Secret do mesmo app; servidor apenas.</li>
        <li><code>NEXT_PUBLIC_META_CONFIG_ID</code>: Configuration ID do Facebook Login for Business / Embedded Signup.</li>
        <li><code>META_GRAPH_API_VERSION</code> e <code>NEXT_PUBLIC_META_GRAPH_API_VERSION</code>: <code>v27.0</code>.</li>
        <li><code>WHATSAPP_VERIFY_TOKEN</code>: segredo aleatório definido pelo operador e repetido no Webhooks do Meta App.</li>
        <li><code>WHATSAPP_TOKEN_ENCRYPTION_KEY</code>: chave de criptografia forte de 32 bytes codificada em Base64; guarde cópia segura, pois perder/substituir sem recriptografar bloqueia tokens armazenados.</li>
        <li><code>WHATSAPP_SEND_ENABLED=false</code> e <code>WHATSAPP_AI_ENABLED=false</code>; <code>WHATSAPP_TEST_RECIPIENTS</code> fica vazio até haver destinatário autorizado.</li>
      </ul><p>O código OAuth do Embedded Signup é de curta duração e deve ser trocado no servidor; nunca o copie para suporte. Tokens de acesso precisam ficar criptografados em repouso e acessíveis apenas ao servidor. Nenhum segredo, service-role ou chave de criptografia pode ter prefixo <code>NEXT_PUBLIC_</code>. Não copie valores para este guia nem para o chat. Após configurar, gere novo Preview e confira o ambiente antes de testar.</p></article>
      <article className="content-card"><h3>Conectar uma empresa e número</h3><ol>
        <li>No painel, selecione explicitamente a empresa ativa e confirme o nome.</li>
        <li>Na versão do painel que inclui a integração, abra <strong>Configurações → WhatsApp</strong> (rota da aplicação: <code>/empresa/whatsapp</code>) e toque em <strong>Conectar pela Meta</strong>.</li>
        <li>Entre na Meta, escolha o portfólio e a conta WhatsApp certos e selecione o número que a empresa já controla.</li>
        <li>Leia a alternativa exibida: coexistência (se elegível) ou migração. Cancele se a opção afetar a operação atual ou não estiver clara.</li>
        <li>Após o retorno autorizado, confirme a empresa/número no painel. Se solicitado, digite no próprio painel o PIN de seis dígitos definido pela empresa. O fluxo envia o PIN à Meta sem colocá-lo neste material.</li>
        <li>Confirme o estado de conexão e o recebimento de eventos antes de solicitar homologação de envio.</li>
      </ol><p>O Embedded Signup v4 exige configuração de provedor elegível, HTTPS, domínios OAuth e permissões adequadas. A configuração do botão não significa que a Meta já aprovou o app.</p></article>
      <article className="content-card"><h3>Consentimento, janela e modelos</h3><ul>
        <li>Registre consentimento prévio e demonstrável para iniciar mensagens, especialmente mensagens de marketing. Respeite retirada do consentimento e pedidos para parar.</li>
        <li>Dentro da janela de atendimento aberta pela mensagem do usuário, use mensagens de atendimento permitidas. Fora da janela de 24 horas, só inicie/retome contato com modelo aprovado e adequado à finalidade.</li>
        <li>Confira categoria, idioma, variáveis e estado aprovado do modelo no WhatsApp Manager antes de usar. Modelos rejeitados, pausados ou desativados não devem ser enviados.</li>
        <li>Não use listas compradas, disparos não solicitados ou conteúdo proibido pela política da Meta.</li>
      </ul><p><a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/" target="_blank" rel="noreferrer">Política e visão geral oficial da WhatsApp Business Platform</a> · <a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/implementation/" target="_blank" rel="noreferrer">Implementação oficial do Embedded Signup</a> · <a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens/" target="_blank" rel="noreferrer">Tokens oficiais</a></p></article>
      <article className="content-card"><h3>Modelos, mídia e status</h3><p>Modelos são criados e revisados pela Meta; a VENDEON pode consultar/gerenciar modelos quando a empresa, as permissões e o ambiente estiverem conectados. Mensagens de texto e mídia dependem do número ativo e do envio estar autorizado no ambiente. Eventos Meta podem atualizar estados como enviado, entregue, lido e falha; estado ausente ou webhook indisponível não deve ser interpretado como confirmação de entrega. Não faça testes de envio real enquanto a flag de envio estiver desligada ou sem destinatário de teste autorizado.</p></article>
      <article className="content-card"><h3>Uso e custos</h3><p>O preço e a cobrança de mensagens seguem as regras vigentes da Meta e dependem do país, categoria e volume. Consulte o WhatsApp Manager/Business Manager para valores e faturas oficiais. O Preview não é uma fonte de cobrança nem um relatório financeiro definitivo; custos de Vercel/Supabase também não são contabilizados por esta tela de ajuda.</p></article>
      <article className="content-card"><h3>Resolver falhas e recuperar a conexão</h3><ul>
        <li><strong>Botão indisponível:</strong> confirme App ID e Configuration ID no Preview, publique novo Preview e confira que não está no domínio de produção.</li>
        <li><strong>OAuth cancelado/recusado:</strong> confira função do usuário na Meta, domínio HTTPS e configuração de Embedded Signup. Reinicie a conexão somente depois de verificar a empresa ativa.</li>
        <li><strong>Webhook não valida:</strong> confira URL HTTPS, rota <code>/api/whatsapp</code>, Verify Token idêntico nos dois lados e assinatura dos campos. Não desligue verificação de assinatura.</li>
        <li><strong>Token expirado ou credencial recusada:</strong> não cole token no chat. Um administrador deve reautorizar a conta pelo fluxo oficial e revisar permissões/estado do app.</li>
        <li><strong>PIN rejeitado:</strong> confirme o PIN com o proprietário da linha; não tente repetidamente. A Meta pode impor espera ou exigir nova verificação.</li>
        <li><strong>Mensagens sem atualização:</strong> confira assinatura do webhook para <code>messages</code>, status do Preview, empresa/número ativos e logs sem segredos. Eventos repetidos devem permanecer idempotentes.</li>
        <li><strong>Desconectar:</strong> pare os testes, registre empresa e número afetados e peça a um administrador para desassociar/revogar pela Meta e pelo painel após confirmar o procedimento disponível. Não apague o WABA ou o número; a tela atual não oferece um botão de desconexão documentado.</li>
      </ul></article>
    </div>
    <p style={{ marginTop: 24 }}><Link href="/comercial/academy" style={{ color: "#16803b", fontWeight: 800 }}>← Voltar à Academy</Link> · <Link href="/comercial/ajuda" style={{ color: "#16803b", fontWeight: 800 }}>Central de ajuda →</Link></p>
  </section>;
}

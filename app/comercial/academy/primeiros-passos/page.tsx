import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Primeiros passos | VENDEON Academy",
  description: "Guia de acesso, seleção de empresa e permissões para proprietários, administradores e funcionários.",
};

export default function PrimeirosPassosPage() {
  return <section className="page-wrap narrow">
    <p className="breadcrumb"><Link href="/comercial">Início</Link> / <Link href="/comercial/academy">Academy</Link> / Primeiros passos</p>
    <span className="eyebrow">Guia 01 · acesso seguro</span>
    <h1 className="page-title">Primeiros passos na VENDEON AI.</h1>
    <p className="lead">Use estes passos para entrar no ambiente de testes e trabalhar somente na empresa autorizada.</p>
    <div className="content-stack" style={{ marginTop: 28 }}>
      <article className="content-card"><h3>1. Acesse com sua própria conta</h3><p>Abra o painel pelo link fornecido pela equipe, entre com sua conta autorizada e confirme que a sessão pertence a você. Não compartilhe senha, código de acesso, token ou link de convite.</p></article>
      <article className="content-card"><h3>2. Escolha a empresa ativa</h3><p>Se sua conta estiver vinculada a mais de uma empresa, selecione explicitamente a empresa no seletor do painel antes de abrir conversas, agentes, contatos ou configurações. A tela não deve escolher uma empresa por você. Ao trocar, confira o nome da empresa ativa antes de continuar.</p><p style={{ marginTop: 10 }}>Se a seleção estiver vazia ou incorreta, pare e peça ao proprietário para revisar seu vínculo. Não tente acessar outra empresa por URL.</p></article>
      <article className="content-card"><h3>3. Entenda seu perfil</h3><ul>
        <li><strong>Proprietário:</strong> administra a empresa e seus vínculos, dentro das permissões disponíveis.</li>
        <li><strong>Administrador:</strong> configura a operação autorizada da empresa. Acesso administrativo global não é concedido por este perfil.</li>
        <li><strong>Funcionário:</strong> atende e consulta somente as áreas liberadas para sua função.</li>
      </ul><p>Os nomes e permissões exibidos no painel são a referência. Se um botão não estiver disponível, solicite a alteração ao proprietário; não use a conta de outra pessoa.</p></article>
      <article className="content-card"><h3>4. Proteja dados de clientes</h3><p>Use dados fictícios ou autorizados durante a homologação. Registre o consentimento quando aplicável, limite o acesso a quem precisa e não copie conversas, credenciais ou documentos para chats públicos.</p></article>
      <article className="content-card"><h3>5. Convide alguém da equipe</h3><p>Quando o painel gerar um link de convite, o proprietário ou administrador deve compartilhá-lo diretamente com a pessoa certa. O link tem uso único e prazo de validade; a pessoa deve entrar com o mesmo e-mail indicado no convite. O sistema não envia esse convite por e-mail automaticamente.</p></article>
    </div>
    <p style={{ marginTop: 24 }}><Link href="/comercial/academy/operacao" style={{ color: "#16803b", fontWeight: 800 }}>Próximo: rotina da equipe →</Link></p>
  </section>;
}

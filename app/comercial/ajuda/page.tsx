import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Central de ajuda",
  description: "Tutoriais e soluções para acesso, CRM, equipe e conexão oficial do WhatsApp na VENDEON AI.",
};

const helpCards = [
  ["Começar com segurança", "Acesso, escolha explícita da empresa e perfis da equipe.", "/comercial/academy/primeiros-passos", "Ler o guia"],
  ["Usar a plataforma", "CRM, produtos, atendimento, agentes e relatórios disponíveis.", "/comercial/academy/operacao", "Ver tutoriais"],
  ["Conectar WhatsApp", "Meta Cloud API, número existente, webhooks e recuperação de erros.", "/comercial/academy/whatsapp", "Abrir passo a passo"],
];

export default function AjudaPage() {
  return <section className="page-wrap narrow">
    <p className="breadcrumb"><Link href="/comercial">Início</Link> / Central de ajuda</p>
    <span className="eyebrow">Central de ajuda</span>
    <h1 className="page-title">Orientações para usar a plataforma.</h1>
    <p className="lead">Consulte os passos antes de configurar ou atender. Os materiais descrevem o ambiente de homologação e não ativam envios reais nem respostas automáticas.</p>
    <div className="grid-3" style={{ marginTop: 28 }}>
      {helpCards.map(([title, description, href, label]) => <article className="info-card" key={href}>
        <h3 style={{ marginTop: 0 }}>{title}</h3><p>{description}</p>
        <p style={{ marginTop: 16 }}><Link href={href} style={{ color: "#16803b", fontWeight: 800 }}>{label} →</Link></p>
      </article>)}
    </div>
    <div className="content-stack" style={{ marginTop: 24 }}>
      <article className="content-card"><h3>Não consigo ver a empresa correta</h3><p>Não abra conversas nem altere configurações. Recarregue o painel uma vez e selecione a empresa autorizada. Se ela não aparecer, peça ao proprietário para revisar seu vínculo.</p></article>
      <article className="content-card"><h3>A conexão do WhatsApp não concluiu</h3><p>Confira App ID/Configuration ID e ambiente Preview, domínio HTTPS, permissões Meta e webhook. Não envie tokens ou PIN para suporte por chat. O número continua sob controle da empresa; interrompa o fluxo se a Meta oferecer um tipo de coexistência que o painel não reconheça.</p></article>
      <article className="content-card"><h3>As respostas automáticas estão desligadas?</h3><p>Sim. VICK AI, ALFA AI e NEXUS AI permanecem desativados. As telas de configuração não significam que exista resposta automática em execução.</p></article>
      <article className="content-card"><h3>Precisa relatar um problema?</h3><p>Anote a rota, horário aproximado, empresa selecionada e mensagem de erro. Remova telefone, conteúdo de conversa, e-mail de cliente, token, PIN e qualquer outro dado pessoal antes de compartilhar evidências. Não há abertura automática de chamado nesta página.</p></article>
    </div>
    <p style={{ marginTop: 22 }}>Veja também as <Link href="/comercial/faq" style={{ color: "#16803b", fontWeight: 800 }}>perguntas frequentes</Link>.</p>
  </section>;
}

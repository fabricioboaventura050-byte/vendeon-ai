import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "VENDEON Academy | Guias de uso",
  description: "Guias práticos para começar, organizar o atendimento e conectar o WhatsApp oficial à VENDEON AI.",
};

const guides = [
  ["01", "Primeiros passos", "Acesse o painel, escolha a empresa ativa e entenda os perfis de acesso.", "/comercial/academy/primeiros-passos"],
  ["02", "Rotina da equipe", "CRM, produtos, conversas, equipe, relatórios e configuração responsável dos agentes.", "/comercial/academy/operacao"],
  ["03", "WhatsApp oficial", "Conexão Cloud API, uso do número existente, modelos, consentimento e solução de falhas.", "/comercial/academy/whatsapp"],
];

export default function AcademyPage() {
  return <section className="page-wrap">
    <p className="breadcrumb"><Link href="/comercial">Início</Link> / VENDEON Academy</p>
    <span className="eyebrow">Guias de uso</span>
    <h1 className="page-title">VENDEON Academy</h1>
    <p className="lead">Materiais rápidos, pensados para ler no celular. Eles descrevem o ambiente de homologação e indicam quando uma função depende de configuração ou aprovação externa.</p>
    <div className="grid-3" style={{ marginTop: 32 }}>
      {guides.map(([number, title, description, href]) => <article className="info-card" key={href}>
        <span className="info-icon">{number}</span><h3>{title}</h3><p>{description}</p>
        <p style={{ marginTop: 18 }}><Link href={href} style={{ color: "#16803b", fontWeight: 800 }}>Abrir guia →</Link></p>
      </article>)}
    </div>
    <article className="content-card" style={{ marginTop: 24 }}>
      <h3>Estado atual do ambiente</h3>
      <p>Os guias não ativam envios reais nem respostas de IA. A conexão e os recursos da Meta dependem das credenciais e aprovações configuradas para o ambiente de Preview. Confirme o estado exibido no painel antes de executar uma tarefa.</p>
      <p style={{ marginTop: 12 }}>Para dúvidas recorrentes, abra a <Link href="/comercial/ajuda" style={{ color: "#16803b", fontWeight: 800 }}>Central de ajuda</Link>.</p>
    </article>
  </section>;
}

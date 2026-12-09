import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "VENDEON Academy", description: "Conheça as trilhas educacionais planejadas para a VENDEON Academy." };
const trails=[
["01","Atendimento comercial","Organização de conversas, tom de voz e boas práticas de atendimento."],
["02","Rotina de vendas","Noções de acompanhamento de oportunidades e relacionamento com clientes."],
["03","Uso responsável de automação","Como avaliar automações, conferir respostas e manter supervisão humana."],
];
export default function AcademyPage(){return <section className="page-wrap">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / VENDEON Academy</p><span className="eyebrow">Conhecimento para crescer</span>
  <h1 className="page-title">VENDEON Academy</h1>
  <p className="lead">Uma proposta de conteúdos práticos para apoiar equipes de atendimento e vendas. A Academy ainda não está aberta e as trilhas abaixo são temas planejados.</p>
  <div className="grid-3" style={{marginTop:32}}>{trails.map(([number,title,text])=><article className="info-card" key={number}><span className="info-icon">{number}</span><span className="status status-planned" style={{marginTop:15}}>Conteúdo planejado</span><h3>{title}</h3><p>{text}</p></article>)}</div>
  <div className="cta-band" style={{marginTop:34}}><div><span className="eyebrow">Em preparação</span><h2>Conteúdo útil, quando estiver pronto.</h2><p>Não há cursos, certificados ou materiais para inscrição nesta fase.</p></div><Link className="button button-primary" href="/comercial/pre-lancamento">Acompanhar o projeto →</Link></div>
</section>}

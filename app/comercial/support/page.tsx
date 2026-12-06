import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "VENDEON SUPPORT", description: "Apresentação da futura central VENDEON SUPPORT, ainda em planejamento." };
const areas=[["Atendimento orientado","Uma futura central para reunir solicitações de suporte e orientações sobre o produto."],["Base de conhecimento","Guias e respostas para ajudar clientes a explorar os recursos validados."],["Acompanhamento","Visibilidade sobre o andamento das solicitações, quando este fluxo estiver disponível."]];
export default function SupportPage(){return <section className="page-wrap">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / VENDEON SUPPORT</p><span className="eyebrow">Central de suporte planejada</span>
  <h1 className="page-title">VENDEON SUPPORT</h1>
  <p className="lead">A proposta de uma central de atendimento para orientar usuários da VENDEON AI. O serviço e seus canais ainda não estão ativos.</p>
  <div className="grid-3" style={{marginTop:30}}>{areas.map(([title,text],i)=><article className="info-card" key={title}><span className="info-icon">0{i+1}</span><span className="status status-planned" style={{marginTop:14}}>Previsto</span><h2>{title}</h2><p>{text}</p></article>)}</div>
  <div className="content-card" style={{marginTop:22}}><h2>Como obter orientação agora</h2><p>Enquanto o VENDEON SUPPORT não é lançado, consulte a central informativa desta apresentação. Ela não recebe chamados e não oferece atendimento em tempo real.</p><p style={{marginTop:16}}><Link className="button button-dark" href="/comercial/ajuda">Abrir central de ajuda informativa →</Link></p></div>
  <div className="notice" style={{marginTop:18}}>Canais, horários de atendimento, prazos de resposta e condições de suporte ainda precisam ser definidos.</div>
</section>}

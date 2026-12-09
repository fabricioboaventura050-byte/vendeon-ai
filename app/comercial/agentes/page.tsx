import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Agentes VICK AI, ALFA AI e NEXUS AI", description: "Conheça os conceitos planejados para os agentes VENDEON. A execução por IA está desativada." };
const agents=[
{name:"VICK AI",role:"Recepção e orientação",text:"Conceito de agente para acolher perguntas iniciais e orientar o próximo passo do atendimento.",symbol:"V"},
{name:"ALFA AI",role:"Apoio comercial",text:"Conceito de agente para ajudar a organizar informações de produtos e oportunidades, sempre com supervisão humana.",symbol:"A"},
{name:"NEXUS AI",role:"Coordenação de fluxos",text:"Conceito de agente para conectar etapas de atendimento e apoiar a equipe quando integrações forem validadas.",symbol:"N"},
];
export default function AgentsPage(){return <section className="page-wrap">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Agentes</p><span className="eyebrow">Conceitos em desenvolvimento</span>
  <h1 className="page-title">Conheça os agentes planejados para a VENDEON AI.</h1>
  <p className="lead">VICK AI, ALFA AI e NEXUS AI são nomes e conceitos em preparação. Nenhum agente está respondendo clientes ou executando automações nesta versão.</p>
  <div className="grid-3" style={{marginTop:30}}>{agents.map(agent=><article className="info-card agent-card" key={agent.name}><span className="info-icon">{agent.symbol}</span><span className="status status-planned" style={{marginTop:14}}>Previsto · desativado</span><h2>{agent.name}</h2><b>{agent.role}</b><p>{agent.text}</p></article>)}</div>
  <div className="content-card" style={{marginTop:22}}><h2>Supervisão humana prevista</h2><p>Qualquer futura funcionalidade de IA dependerá de implementação, validação, controles para revisão por pessoas e confirmação de disponibilidade. Preços, estoque, prazos e compromissos comerciais deverão ser confirmados por uma pessoa.</p></div>
  <p style={{marginTop:22}}><Link className="button button-dark" href="/comercial/funcionalidades">Consultar status dos recursos →</Link></p>
</section>}

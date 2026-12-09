import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Planos e preços provisórios", description: "Consulte os valores provisórios em estudo. Nenhum plano está disponível para compra." };
const plans=[
{name:"START",audience:"Para começar a organizar o atendimento",price:"59,90",featured:false,items:["Acesso à proposta de painel e caixa de entrada","Contatos e oportunidades no ambiente de testes","Produtos cadastrados no ambiente de testes"]},
{name:"PRO",audience:"Para negócios em fase de crescimento",price:"129,90",featured:true,items:["Proposta do plano START","Preparação de configurações de atendimento","Recursos adicionais ainda em desenvolvimento"]},
{name:"BUSINESS",audience:"Para equipes e operações em expansão",price:"249,90",featured:false,items:["Proposta do plano PRO","Recursos de equipe e relatórios planejados","Disponibilidade comercial ainda não definida"]},
];
export default function PlanosPage(){return <section className="page-wrap">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Planos</p><span className="eyebrow">Valores de referência provisórios</span>
  <h1 className="page-title">Planos pensados para diferentes fases do negócio.</h1>
  <p className="lead">Os valores abaixo são referências em estudo, informadas para apresentação. Não há contratação, pagamento, teste grátis ou assinatura ativa por esta página.</p>
  <div className="price-grid" style={{marginTop:34}}>{plans.map(plan=><article className={plan.featured?"price-card featured":"price-card"} key={plan.name}>
    <span className="status status-planned">Proposta · não disponível para compra</span><h2>{plan.name}</h2><p className="audience">{plan.audience}</p>
    <p className="price">R$ {plan.price}<small>/mês*</small></p><p className="price-note">Preço provisório, sujeito a validação.</p>
    <ul>{plan.items.map(item=><li key={item}>{item}</li>)}</ul>
    <Link className="button button-secondary" href="/comercial/pre-lancamento">Acompanhar o lançamento</Link>
  </article>)}</div>
  <p className="note" style={{marginTop:18}}>* Valores mensais provisórios. Recursos, limites, impostos, condições, suporte e disponibilidade comercial ainda não foram definidos. Nenhuma cobrança será iniciada a partir desta página.</p>
  <div className="notice" style={{marginTop:18}}>Recursos com IA, WhatsApp, convites de equipe, relatórios e pagamentos não devem ser considerados disponíveis até que sejam implementados e validados.</div>
</section>}

import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Funcionalidades e status", description: "Veja quais áreas da VENDEON AI estão disponíveis em teste, em validação ou planejadas." };
const items = [
  { title:"Caixa de entrada", status:"Disponível em teste", kind:"status", text:"A interface permite consultar mensagens registradas no ambiente de testes. A integração real com WhatsApp ainda precisa ser validada." },
  { title:"Contatos e oportunidades", status:"Disponível em teste", kind:"status", text:"Cadastro e consulta de contatos e oportunidades estão presentes na plataforma de testes, sujeitos à configuração e às permissões da conta." },
  { title:"Produtos", status:"Disponível em teste", kind:"status", text:"A área de produtos pode ser explorada no ambiente de testes. Ela não representa catálogo, estoque ou preço sincronizados com outros sistemas." },
  { title:"Integração com WhatsApp", status:"Em validação", kind:"validation", text:"O recebimento real pelo webhook ainda depende de validação com configurações e mensagens autorizadas. Não considere a integração operacional." },
  { title:"Envio de mensagens e respostas com IA", status:"Desativado", kind:"planned", text:"Envio real e respostas automáticas com IA permanecem bloqueados. A plataforma não responderá clientes automaticamente." },
  { title:"Equipe, convites, relatórios e cobrança", status:"Planejado ou demonstrativo", kind:"planned", text:"Essas áreas ainda não estão disponíveis como serviços comerciais ativos. As assinaturas não estão conectadas a cobranças reais." },
];
export default function FuncionalidadesPage(){return <section className="page-wrap">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Funcionalidades</p><span className="eyebrow">Recursos com status transparente</span>
  <h1 className="page-title">O que a VENDEON AI faz hoje — e o que ainda está em construção.</h1>
  <p className="lead">A plataforma está em desenvolvimento. Esta página separa o que pode ser explorado no ambiente de testes das integrações e recursos ainda não validados.</p>
  <div className="grid-2" style={{marginTop:32}}>{items.map((item)=><article className="content-card" key={item.title}><span className={item.kind==="validation"?"status status-validation":item.kind==="planned"?"status status-planned":"status"}>{item.status}</span><h3>{item.title}</h3><p>{item.text}</p></article>)}</div>
  <div className="notice" style={{marginTop:22}}>O ambiente de teste pode depender de configuração e estar sujeito a mudanças. Não use dados sensíveis de clientes nesta demonstração.</div>
  <p style={{marginTop:24}}><Link className="button button-dark" href="/comercial/planos">Conhecer os planos provisórios →</Link></p>
</section>}

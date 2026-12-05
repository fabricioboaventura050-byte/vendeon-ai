import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Perguntas frequentes", description: "Respostas sobre disponibilidade, preços provisórios, WhatsApp e IA na VENDEON AI." };
const questions=[
["A VENDEON AI já está disponível para contratar?","Ainda não. A plataforma está em desenvolvimento e esta área comercial é uma apresentação de teste. Não há contratação ou cobrança ativa."],
["Os valores dos planos são definitivos?","Não. START (R$ 59,90/mês), PRO (R$ 129,90/mês) e BUSINESS (R$ 249,90/mês) são valores provisórios em estudo e podem mudar."],
["O WhatsApp já está conectado e funcionando?","A integração real está em validação. Não considere o recebimento ou envio por WhatsApp como operacional."],
["A inteligência artificial responde clientes?","Não. As respostas automáticas com IA permanecem desativadas."],
["Os recursos de equipe, relatórios e assinaturas já podem ser usados?","Ainda não como serviços comerciais ativos. Algumas áreas podem aparecer como demonstração no painel, mas não representam recursos prontos para venda."],
["Como conheço o sistema?","Você pode explorar o ambiente de testes pelo site principal. Use uma conta autorizada e evite cadastrar dados sensíveis."],
["VENDEON AI é o nome definitivo da empresa?","Não necessariamente. O nome e a identidade são provisórios durante a fase de validação."],
];
export default function FAQPage(){return <section className="page-wrap narrow">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Perguntas frequentes</p><span className="eyebrow">Dúvidas comuns</span>
  <h1 className="page-title">Perguntas frequentes.</h1><p className="lead">Informações atuais sobre o estágio do projeto e os limites desta apresentação.</p>
  <div className="faq-list" style={{marginTop:30}}>{questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
  <p style={{marginTop:24}}>Precisa de orientação? Visite a <Link href="/comercial/ajuda" style={{color:"#16A34A",fontWeight:800}}>Central de ajuda</Link>.</p>
</section>}

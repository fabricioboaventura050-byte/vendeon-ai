"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";
import { useActiveOrganization } from "@/app/lib/active-organization";

type Lead={stage:string;value:number|string;created_at:string};
type Message={direction:string;created_at:string};
type Metrics={leads:Lead[];messages:Message[];customerCount:number;activeProducts:number};

export default function ReportsPage(){
  const supabase=getSupabaseBrowserClient();
  const { organizationId } = useActiveOrganization();
  const [metricsOrganizationId,setMetricsOrganizationId]=useState("");
  const [days,setDays]=useState<7|30>(7);
  const [metrics,setMetrics]=useState<Metrics>({leads:[],messages:[],customerCount:0,activeProducts:0});
  const [now,setNow]=useState(0);
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    if(!supabase){void Promise.resolve().then(()=>setLoading(false));return;}
    let live=true;
    void Promise.resolve().then(async()=>{
      setMetrics({leads:[],messages:[],customerCount:0,activeProducts:0});
      setMetricsOrganizationId("");
      setLoading(true);
      const {data:{user}}=await supabase.auth.getUser();
      if(!user){if(live){setMessage("Entre no painel para consultar os relatórios.");setLoading(false);}return;}
      if(!organizationId){if(live){setMessage("Selecione a empresa ativa no topo para consultar os relatórios.");setLoading(false);}return;}
      const since=new Date(Date.now()-30*24*60*60*1000).toISOString();
      const [leads,messages,customers,products]=await Promise.all([
        supabase.from("leads").select("stage,value,created_at").eq("organization_id",organizationId).gte("created_at",since).order("created_at",{ascending:false}).limit(5000),
        supabase.from("whatsapp_messages").select("direction,created_at").eq("organization_id",organizationId).gte("created_at",since).order("created_at",{ascending:false}).limit(5000),
        supabase.from("customers").select("id",{count:"exact",head:true}).eq("organization_id",organizationId),
        supabase.from("products").select("id",{count:"exact",head:true}).eq("organization_id",organizationId).eq("active",true)
      ]);
      if(!live)return;
      const error=leads.error||messages.error||customers.error||products.error;
      if(error){setMessage("Não foi possível carregar os indicadores da empresa ativa.");setMetricsOrganizationId(organizationId);}
      else {
        setMetrics({leads:(leads.data||[]) as Lead[],messages:(messages.data||[]) as Message[],customerCount:customers.count||0,activeProducts:products.count||0});
        setMetricsOrganizationId(organizationId);
        setMessage("");
      }
      setNow(Date.now());
      setLoading(false);
    });
    return()=>{live=false;};
  },[supabase,organizationId]);
  if (!organizationId) return <main className="standard-page"><h1>Selecione a empresa ativa</h1><p>Use o seletor do topo para consultar os relatórios autorizados.</p></main>;
  if (metricsOrganizationId !== organizationId) return <main className="standard-page" role="status"><h1>Carregando empresa ativa…</h1><p>Os indicadores da empresa anterior estão ocultos durante a troca.</p></main>;
  const cutoff=now-days*24*60*60*1000;
  const leads=metrics.leads.filter(item=>new Date(item.created_at).getTime()>=cutoff);
  const messages=metrics.messages.filter(item=>new Date(item.created_at).getTime()>=cutoff);
  const incoming=messages.filter(item=>item.direction==="incoming");
  const won=leads.filter(item=>item.stage==="Ganho");
  const wonValue=won.reduce((sum,item)=>sum+Number(item.value||0),0);
  const stages=["Novo","Em contato","Negociação","Ganho","Perdido"].map(stage=>({stage,count:leads.filter(item=>item.stage===stage).length}));
  const bars=Array.from({length:7},(_,index)=>{
    const day=new Date();day.setHours(0,0,0,0);day.setDate(day.getDate()-(6-index));
    const next=new Date(day);next.setDate(next.getDate()+1);
    const count=incoming.filter(item=>{const value=new Date(item.created_at);return value>=day&&value<next;}).length;
    return {label:day.toLocaleDateString("pt-BR",{weekday:"short"}).replace(".",""),count};
  });
  const maxBar=Math.max(1,...bars.map(item=>item.count));
  return <main className="standard-page" style={{maxWidth:1100,margin:"0 auto",padding:"28px 20px"}}>
    <div className="page-heading"><div><div className="eyebrow">INDICADORES DO BANCO DE TESTES</div><h1>Relatórios</h1><p>Dados filtrados pelas permissões da empresa conectada.</p></div><Link className="outline-btn" href="/">Voltar ao painel</Link></div>
    {message&&<p className="info-box" role="status">{message}</p>}
    <section className="surface-card"><h2>Período</h2><div className="reports-period"><button className={days===7?"connect-btn":"outline-btn"} onClick={()=>setDays(7)}>7 dias</button><button className={days===30?"connect-btn":"outline-btn"} onClick={()=>setDays(30)}>30 dias</button></div>
      <div className="company-demo-stats"><div><span>Novos registros no CRM</span><strong>{loading?"…":leads.length}</strong></div><div><span>Mensagens recebidas</span><strong>{loading?"…":incoming.length}</strong></div><div><span>Valor estimado de oportunidades ganhas</span><strong>{loading?"…":wonValue.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}</strong></div><div><span>Clientes cadastrados</span><strong>{loading?"…":metrics.customerCount}</strong></div><div><span>Produtos ativos</span><strong>{loading?"…":metrics.activeProducts}</strong></div></div>
      <p className="reports-chart-note">O valor de oportunidades ganhas vem do CRM; não representa pagamento confirmado nem faturamento.</p>
    </section>
    <section className="surface-card"><h2>Funil do CRM</h2><div className="reports-channel">{stages.map(item=><div key={item.stage} style={{marginBottom:12}}><div><span>{item.stage}</span><strong>{loading?"…":item.count}</strong></div><div className="reports-channel-track"><span style={{width:(leads.length?Math.max(3,item.count/leads.length*100):0)+"%"}}/></div></div>)}</div></section>
    <section className="surface-card"><h2>Mensagens recebidas · últimos 7 dias</h2><div className="reports-bars" role="img" aria-label="Mensagens recebidas por dia">{bars.map((item,index)=><div className="reports-bar-column" key={index}><span className="reports-bar-value">{loading?"…":item.count}</span><div className="reports-bar" style={{height:Math.max(8,item.count/maxBar*100)+"%"}}/><span className="reports-bar-label">{item.label}</span></div>)}</div><p className="reports-chart-note">Os indicadores consultam apenas dados visíveis nesta empresa.</p></section>
    <section className="surface-card"><h2>Limites dos dados</h2><p>Eventos limitados aos 5.000 registros mais recentes no período. Não há pagamentos ou receita financeira nesta simulação.</p></section>
  </main>;
}

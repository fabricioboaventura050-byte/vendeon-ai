"use client";

import { useEffect,useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";
import { useActiveOrganization } from "@/app/lib/active-organization";

type Plan="Inicial"|"Profissional"|"Empresarial";
type Subscription={plan:Plan;status:"simulated"|"cancelled_simulation";monthly_price:number|string;period_months:number};
const defaults:Record<Plan,string>={Inicial:"59,90",Profissional:"129,90",Empresarial:"249,90"};
const plans:{name:Plan;summary:string;features:string[]}[]=[
  {name:"Inicial",summary:"Para começar",features:["Painel CRM","Caixa de entrada","Cadastro de clientes e produtos"]},
  {name:"Profissional",summary:"Para equipes em crescimento",features:["Recursos do Inicial","Gestão de equipe","Relatórios do CRM"]},
  {name:"Empresarial",summary:"Para operações maiores",features:["Recursos do Profissional","Mais opções de gestão","Indicadores de atendimento"]}
];
export default function PlansPage(){
  const supabase=getSupabaseBrowserClient();
  const { organizationId, role } = useActiveOrganization();
  const [loadedOrganizationId,setLoadedOrganizationId]=useState("");
  const [userId,setUserId]=useState("");
  const [plan,setPlan]=useState<Plan>("Inicial");
  const [price,setPrice]=useState(defaults.Inicial);
  const [period,setPeriod]=useState(1);
  const [subscription,setSubscription]=useState<Subscription|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    if(!supabase){void Promise.resolve().then(()=>setLoading(false));return;}
    let alive=true;
    void Promise.resolve().then(async()=>{
      setSubscription(null);setLoadedOrganizationId("");setPlan("Inicial");setPrice(defaults.Inicial);setPeriod(1);setLoading(true);
      const {data:{user}}=await supabase.auth.getUser();
      if(!alive)return;
      if(!user){setUserId("");setMessage("Entre no painel para consultar a simulação.");setLoading(false);return;}
      setUserId(user.id);
      if(!organizationId){setMessage("Selecione a empresa ativa no topo para consultar a assinatura simulada.");setLoading(false);return;}
      const {data:s,error:e}=await supabase.from("simulated_subscriptions")
        .select("plan,status,monthly_price,period_months").eq("organization_id",organizationId).maybeSingle();
      if(!alive)return;
      if(e)setMessage("Não foi possível carregar a simulação desta empresa.");
      else if(s){const value=s as Subscription;setSubscription(value);setPlan(value.plan);setPrice(String(value.monthly_price).replace(".",","));setPeriod(value.period_months);setMessage("");}
      else setMessage("");
      setLoadedOrganizationId(organizationId);
      setLoading(false);
    });
    return()=>{alive=false;};
  },[organizationId,supabase]);
  async function save(status:"simulated"|"cancelled_simulation"="simulated"){
    if(!supabase||!organizationId||!["owner","admin"].includes(role))return;
    const parsed=Number(price.replace(",","."));
    if(!Number.isFinite(parsed)||parsed<0){setMessage("Informe um preço de simulação válido.");return;}
    setBusy(true);setMessage("");
    const payload={organization_id:organizationId,plan,status,monthly_price:parsed,period_months:period,updated_at:new Date().toISOString()};
    const {data,error}=await supabase.from("simulated_subscriptions").upsert(payload,{onConflict:"organization_id"}).select("plan,status,monthly_price,period_months").single();
    if(error)setMessage("Não foi possível salvar. Apenas proprietário ou administrador pode alterar a simulação.");
    else{setSubscription(data as Subscription);setMessage(status==="simulated"?"Simulação salva. Nenhuma cobrança foi feita.":"Simulação cancelada. Nenhuma cobrança ou cancelamento financeiro foi enviado.");}
    setBusy(false);
  }
  if(!organizationId)return <main className="standard-page"><h1>Selecione a empresa ativa</h1><p>Use o seletor no topo para consultar ou alterar a simulação desta empresa.</p></main>;
  if(loadedOrganizationId!==organizationId)return <main className="standard-page" role="status"><h1>Carregando empresa ativa…</h1><p>Os dados anteriores estão ocultos durante a troca.</p></main>;
  return <main className="standard-page" style={{maxWidth:1100,margin:"0 auto",padding:"28px 20px"}}>
    <div className="page-heading"><div><div className="eyebrow">SIMULAÇÃO SEM PAGAMENTO</div><h1>Planos e assinaturas</h1><p>Salve uma seleção de plano no banco de testes. Não existe checkout nem cobrança.</p></div><Link className="outline-btn" href="/">Voltar ao painel</Link></div>
    <div className="info-box">Os valores são ilustrativos. O banco aceita somente status de simulação e a plataforma não envia cobranças.</div>
    {message&&<p className="form-message" role="status">{message}</p>}
    <div className="plans-grid">{plans.map(item=><section className={plan===item.name?"surface-card plan-card plan-selected":"surface-card plan-card"} key={item.name}><span className="eyebrow">PLANO DE TESTE</span><h2>{item.name}</h2><p>{item.summary}</p><ul>{item.features.map(feature=><li key={feature}>{feature}</li>)}</ul><button type="button" className={plan===item.name?"connect-btn":"outline-btn"} onClick={()=>{setPlan(item.name);setPrice(defaults[item.name]);}}>{plan===item.name?"Selecionado":"Selecionar"}</button></section>)}</div>
    <section className="surface-card"><h2>Dados da simulação</h2><div className="agent-fields"><label>Plano<select value={plan} onChange={e=>setPlan(e.target.value as Plan)}>{plans.map(item=><option key={item.name}>{item.name}</option>)}</select></label><label>Preço mensal ilustrativo (R$)<input inputMode="decimal" value={price} onChange={e=>setPrice(e.target.value.replace(/[^0-9,.]/g,""))}/></label><label>Período<select value={period} onChange={e=>setPeriod(Number(e.target.value))}><option value={1}>Mensal</option><option value={3}>Trimestral</option><option value={12}>Anual</option></select></label></div>
      <div className="agent-actions"><button type="button" className="connect-btn" disabled={loading||busy||!userId||!["owner","admin"].includes(role)} onClick={()=>void save()}>Salvar simulação</button>{subscription?.status==="simulated"&&<button type="button" className="outline-btn" disabled={busy} onClick={()=>void save("cancelled_simulation")}>Cancelar simulação</button>}</div>
      {subscription&&<p>Status: <b>{subscription.status==="simulated"?"Simulação ativa":"Simulação cancelada"}</b> · {subscription.plan} · R$ {Number(subscription.monthly_price).toLocaleString("pt-BR",{minimumFractionDigits:2})}/mês.</p>}
      {!["owner","admin"].includes(role)&&userId&&<p>Sua função pode consultar, mas não alterar a simulação.</p>}
    </section>
  </main>;
}

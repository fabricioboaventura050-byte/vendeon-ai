"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";

type Plan = "Inicial" | "Profissional" | "Empresarial";
type BillingType = "PIX" | "BOLETO" | "CREDIT_CARD";
type Contract = { id:string; plan:Plan; status:string; amount:number|string; billing_type:BillingType; asaas_checkout_id:string|null; created_at:string };
type Payment = { id:string; contract_id:string; status:string; amount:number|string; due_date:string|null; paid_at:string|null; invoice_url:string|null; bank_slip_url:string|null };
const prices:Record<Plan,string>={Inicial:"R$ 59,90",Profissional:"R$ 129,90",Empresarial:"R$ 249,90"};
const statusLabel:Record<string,string>={processing:"Processando",checkout_pending:"Aguardando checkout",pending_payment:"Aguardando pagamento",active:"Ativa · pagamento confirmado",past_due:"Em atraso · tolerância de 7 dias",suspended:"Suspensa",cancel_requested:"Cancelamento solicitado",canceled:"Cancelada",expired:"Expirada",unknown:"Resultado inconclusivo",failed:"Falhou"};

export default function PlansPage(){
  const supabase=getSupabaseBrowserClient();
  const [organizationId,setOrganizationId]=useState("");
  const [role,setRole]=useState("");
  const [plan,setPlan]=useState<Plan>("Inicial");
  const [billingType,setBillingType]=useState<BillingType>("PIX");
  const [name,setName]=useState(""); const [email,setEmail]=useState(""); const [cpfCnpj,setCpfCnpj]=useState(""); const [phone,setPhone]=useState("");
  const [contracts,setContracts]=useState<Contract[]>([]); const [payments,setPayments]=useState<Payment[]>([]);
  const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [sandboxReady,setSandboxReady]=useState<boolean|null>(null);
  const load=useCallback(async(org:string)=>{
    if(!supabase||!org)return;
    const [c,p]=await Promise.all([
      supabase.from("billing_contracts").select("id,plan,status,amount,billing_type,asaas_checkout_id,created_at").eq("organization_id",org).order("created_at",{ascending:false}).limit(30),
      supabase.from("billing_payments").select("id,contract_id,status,amount,due_date,paid_at,invoice_url,bank_slip_url").eq("organization_id",org).order("created_at",{ascending:false}).limit(50)
    ]);
    if(c.error||p.error){setMessage("O módulo de cobranças ainda não está pronto no banco de testes.");return;}
    setContracts((c.data??[]) as Contract[]);setPayments((p.data??[]) as Payment[]);
  },[supabase]);
  useEffect(()=>{
    if(!supabase){void Promise.resolve().then(()=>{setLoading(false);setMessage("Configure o Supabase de testes para usar o financeiro.");});return;}
    let alive=true;
    void Promise.resolve().then(async()=>{
      const {data:{user}}=await supabase.auth.getUser();
      if(!user){if(alive){setMessage("Entre no painel para consultar o financeiro.");setLoading(false);}return;}
      const {data:m,error}=await supabase.from("organization_members").select("organization_id,role").eq("user_id",user.id).limit(1).maybeSingle();
      if(error||!m){if(alive){setMessage("Não foi possível identificar a empresa ativa.");setLoading(false);}return;}
      if(alive){setOrganizationId(m.organization_id);setRole(m.role);await load(m.organization_id);setLoading(false);}
    });
    void fetch("/api/billing/status").then(r=>r.json()).then(v=>setSandboxReady(Boolean(v.ready))).catch(()=>setSandboxReady(false));
    return()=>{alive=false;};
  },[supabase,load]);
  async function createCheckout(){
    if(!supabase||!organizationId)return;
    setBusy(true);setMessage("");
    const {data:{session}}=await supabase.auth.getSession();
    if(!session){setBusy(false);setMessage("Sua sessão expirou. Entre novamente.");return;}
    const requestId=crypto.randomUUID();
    try{
      const response=await fetch("/api/billing/checkout",{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${session.access_token}`},body:JSON.stringify({organizationId,requestId,plan,billingType,name,email,cpfCnpj,phone})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Não foi possível iniciar a cobrança de teste.");
      setMessage("Cobrança criada no sandbox. A assinatura só será ativada após confirmação do webhook do servidor.");
      await load(organizationId);
      if(result.checkoutUrl)window.location.assign(result.checkoutUrl);
    }catch(error){setMessage(error instanceof Error?error.message:"Falha de comunicação.");}
    finally{setBusy(false);}
  }
  async function cancel(contractId:string){
    if(!supabase||!organizationId)return;
    setBusy(true);setMessage("");
    try{
      const {data:{session}}=await supabase.auth.getSession();if(!session)throw new Error("Sua sessão expirou.");
      const response=await fetch("/api/billing/cancel",{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${session.access_token}`},body:JSON.stringify({organizationId,contractId})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||"Cancelamento não concluído.");
      setMessage(result.message||"Solicitação enviada ao sandbox; aguardando confirmação.");await load(organizationId);
    }catch(error){setMessage(error instanceof Error?error.message:"Falha de comunicação.");}
    finally{setBusy(false);}
  }
  return <main className="standard-page" style={{maxWidth:1100,margin:"0 auto",padding:"28px 20px"}}>
    <div className="page-heading"><div><div className="eyebrow">ASAAS · AMBIENTE DE TESTES</div><h1>Planos e pagamentos</h1><p>Assinaturas mensais com Pix, boleto ou cartão recorrente hospedado pelo Asaas.</p></div><Link className="outline-btn" href="/">Voltar ao painel</Link></div>
    <div className="info-box">Modo sandbox: nenhuma cobrança real. O CPF/CNPJ é enviado ao Asaas para cadastro do pagador e não é armazenado pela VENDEON. Dados do cartão são inseridos somente na página hospedada do Asaas; a VENDEON não recebe nem guarda número ou código de segurança.</div>
    {message&&<p className="form-message" role="status">{message}</p>}
    {sandboxReady===false&&<div className="info-box">O sandbox está fechado até as variáveis próprias de teste serem configuradas no Preview. Não cole chaves no chat.</div>}
    <section className="surface-card"><h2>Escolha seu plano de teste</h2><div className="agent-fields">
      <label>Plano<select value={plan} onChange={e=>setPlan(e.target.value as Plan)}>{Object.keys(prices).map(k=><option key={k} value={k}>{k} — {prices[k as Plan]}/mês</option>)}</select></label>
      <label>Forma de pagamento<select value={billingType} onChange={e=>setBillingType(e.target.value as BillingType)}><option value="PIX">Pix mensal</option><option value="BOLETO">Boleto mensal</option><option value="CREDIT_CARD">Cartão recorrente</option></select></label>
      <label>Nome do pagador<input autoComplete="name" maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
      <label>E-mail do pagador<input type="email" autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>CPF ou CNPJ do pagador<input inputMode="numeric" autoComplete="off" maxLength={18} value={cpfCnpj} onChange={e=>setCpfCnpj(e.target.value.replace(/[^0-9./-]/g,"").slice(0,18))}/></label>
      <label>Telefone (opcional)<input inputMode="tel" autoComplete="tel" maxLength={20} value={phone} onChange={e=>setPhone(e.target.value)}/></label>
    </div><div className="agent-actions"><button className="connect-btn" disabled={busy||loading||!organizationId||!(["owner","admin"].includes(role))||sandboxReady!==true} onClick={()=>void createCheckout()}>{busy?"Aguarde…":"Continuar no sandbox"}</button><button className="outline-btn" disabled={busy} onClick={()=>organizationId&&void load(organizationId)}>Atualizar status</button></div><p className="muted">Redirecionamento de retorno não libera acesso. Somente o webhook autenticado do Asaas pode confirmar e ativar a assinatura.</p></section>
    <section className="surface-card"><h2>Assinaturas</h2>{loading?<p>Carregando…</p>:contracts.length===0?<p>Nenhuma assinatura registrada neste ambiente.</p>:<div className="staff-demo-list">{contracts.map(c=><article className="staff-demo-item" key={c.id}><div><strong>{c.plan} · R$ {Number(c.amount).toLocaleString("pt-BR",{minimumFractionDigits:2})}/mês</strong><p>{c.billing_type} · {statusLabel[c.status]??c.status} · {new Date(c.created_at).toLocaleDateString("pt-BR")}</p>{c.asaas_checkout_id&&<a href={`https://sandbox.asaas.com/checkoutSession/show?id=${encodeURIComponent(c.asaas_checkout_id)}`} rel="noreferrer">Abrir checkout sandbox</a>}</div>{["active","pending_payment","past_due","cancel_requested","checkout_pending"].includes(c.status)&&["owner","admin"].includes(role)&&<button className="outline-btn" disabled={busy||c.status==="cancel_requested"} onClick={()=>void cancel(c.id)}>Cancelar</button>}</article>)}</div>}</section>
    <section className="surface-card"><h2>Histórico de cobranças</h2>{payments.length===0?<p>Nenhuma cobrança recebida pelo webhook ainda.</p>:<div className="staff-demo-list">{payments.map(p=><article className="staff-demo-item" key={p.id}><div><strong>R$ {Number(p.amount).toLocaleString("pt-BR",{minimumFractionDigits:2})} · {p.status}</strong><p>Vencimento: {p.due_date?new Date(`${p.due_date}T12:00:00`).toLocaleDateString("pt-BR"):"—"}{p.paid_at?` · Pago em ${new Date(p.paid_at).toLocaleDateString("pt-BR")}`:""}</p>{(p.invoice_url||p.bank_slip_url)&&<a href={p.invoice_url||p.bank_slip_url||"#"} target="_blank" rel="noreferrer">Ver cobrança sandbox</a>}</div></article>)}</div>}</section>
    {!loading&&organizationId&&!(["owner","admin"].includes(role))&&<p className="muted">Sua função pode consultar pagamentos; somente proprietário ou administrador pode contratar ou cancelar.</p>}
  </main>;
}

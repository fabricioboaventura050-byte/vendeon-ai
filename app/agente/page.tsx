"use client";

import { useEffect,useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";
import { useActiveOrganization } from "@/app/lib/active-organization";

type Tone="profissional"|"amigavel"|"objetivo";
type AgentSettings={name:string;greeting:string;tone:Tone;escalation:string;active:false};
const initial:AgentSettings={name:"Assistente VENDEON",greeting:"Olá! Como posso ajudar você hoje?",tone:"profissional",escalation:"Quando o cliente solicitar atendimento humano ou quando preço, estoque e prazo não estiverem confirmados.",active:false};
export default function AgentPage(){
  const supabase=getSupabaseBrowserClient();
  const { organizationId, role } = useActiveOrganization();
  const [loadedOrganizationId,setLoadedOrganizationId]=useState("");
  const [settings,setSettings]=useState<AgentSettings>(initial);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [preview,setPreview]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    if(!supabase){void Promise.resolve().then(()=>setLoading(false));return;}
    let alive=true;
    void Promise.resolve().then(async()=>{
      setSettings(initial);
      setLoadedOrganizationId("");
      setLoading(true);
      const {data:{user}}=await supabase.auth.getUser();if(!alive)return;
      if(!user){setMessage("Entre no painel para configurar o agente.");setLoading(false);return;}
      if(!organizationId){setMessage("Selecione a empresa ativa no topo para consultar ou configurar o agente.");setLoading(false);return;}
      const {data:s,error:e}=await supabase.from("agent_settings").select("name,greeting,tone,escalation,active")
        .eq("organization_id",organizationId).maybeSingle();
      if(!alive)return;
      if(e)setMessage("Não foi possível carregar a configuração da empresa ativa.");
      else if(s)setSettings({...initial,...s,active:false} as AgentSettings);
      else setMessage("");
      setLoading(false);
    });
    return()=>{alive=false;};
  },[organizationId,supabase]);
  async function save(){
    if(!supabase||!organizationId||!["owner","admin"].includes(role))return;
    setBusy(true);setMessage("");
    const {error}=await supabase.from("agent_settings").upsert({organization_id:organizationId,...settings,active:false,updated_at:new Date().toISOString()},{onConflict:"organization_id"});
    setBusy(false);
    setMessage(error?"Não foi possível salvar. Confira suas permissões.":"Configuração salva no banco de testes. A execução continua bloqueada.");
  }
  function update<K extends keyof AgentSettings>(key:K,value:AgentSettings[K]){setSettings(current=>({...current,[key]:value,active:false}));}
  return <main className="standard-page" style={{maxWidth:1000,margin:"0 auto",padding:"28px 20px"}}>
    <div className="page-heading"><div><div className="eyebrow">AGENTE DE IA · CONFIGURAÇÃO</div><h1>Instruções do atendente</h1><p>Salve preferências sem executar IA nem enviar respostas automáticas.</p></div><Link className="outline-btn" href="/">Voltar ao painel</Link></div>
    <section className="surface-card"><div className="card-top"><h2>Execução desativada</h2><span className="status-label"><i className="status-dot offline"/>Bloqueada</span></div><div className="info-box">As instruções são persistidas, mas a rota de IA continua bloqueada e não contata provedores. O banco também impede ativar o agente.</div></section>
    {message&&<p className="form-message" role="status">{message}</p>}
    {organizationId && loadedOrganizationId !== organizationId && <section className="surface-card" role="status">Carregando configuração da empresa ativa…</section>}
    {(!organizationId || loadedOrganizationId === organizationId) && <section className="surface-card"><h2>Personalidade e encaminhamento</h2><div className="agent-fields"><label>Nome do agente<input maxLength={60} value={settings.name} onChange={e=>update("name",e.target.value)}/></label><label>Tom<select value={settings.tone} onChange={e=>update("tone",e.target.value as Tone)}><option value="profissional">Profissional</option><option value="amigavel">Amigável</option><option value="objetivo">Objetivo</option></select></label><label>Saudação<textarea maxLength={350} rows={3} value={settings.greeting} onChange={e=>update("greeting",e.target.value)}/></label><label>Quando encaminhar para humano<textarea maxLength={600} rows={4} value={settings.escalation} onChange={e=>update("escalation",e.target.value)}/></label></div>
      <div className="agent-actions"><button className="connect-btn" disabled={loading||busy||!["owner","admin"].includes(role)} onClick={()=>void save()}>Salvar configuração</button><button className="outline-btn" onClick={()=>setPreview(value=>!value)}>{preview?"Ocultar prévia":"Visualizar prévia"}</button></div>
      {preview&&<div className="agent-preview"><b>{settings.name||"Atendente sem nome"}</b><p><strong>Tom:</strong> {settings.tone}</p><p><strong>Saudação:</strong> {settings.greeting}</p><p><strong>Encaminhamento humano:</strong> {settings.escalation}</p><p><strong>Regra:</strong> não inventar preços, estoque, prazos ou condições; solicitar confirmação humana.</p></div>}
    </section>}
  </main>;
}

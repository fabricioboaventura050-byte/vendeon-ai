"use client";
import { useMemo, useState } from "react";
type Stage="Novo cliente"|"Em atendimento"|"Negociação"|"Venda concluída";
type Tab="Resumo"|"Caixa de entrada"|"CRM"|"Histórico";
type Lead={id:number;name:string;phone:string;interest:string;value:number;message:string;stage:Stage};
const stages:Stage[]=["Novo cliente","Em atendimento","Negociação","Venda concluída"];
const seed:Lead[]=[
{id:1,name:"Ana Souza (exemplo)",phone:"(11) 90000-0001",interest:"Plano Inicial",value:59.9,message:"Olá! Gostaria de conhecer o Plano Inicial.",stage:"Novo cliente"},
{id:2,name:"Loja Horizonte (exemplo)",phone:"(11) 90000-0002",interest:"Plano Profissional",value:129.9,message:"Vocês têm um plano para minha loja?",stage:"Em atendimento"},
{id:3,name:"Estúdio Aurora (exemplo)",phone:"(11) 90000-0003",interest:"Plano Empresarial",value:249.9,message:"Quero saber como funciona para minha equipe.",stage:"Negociação"},
{id:4,name:"Grupo Solaris (exemplo)",phone:"(11) 90000-0004",interest:"Plano Profissional",value:129.9,message:"Obrigado! Quero fechar o plano.",stage:"Venda concluída"}];
const money=(n:number)=>n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const panel:React.CSSProperties={background:"#fff",border:"1px solid #dce9e1",borderRadius:16,padding:18};
const green:React.CSSProperties={background:"#128052",border:0,color:"white",padding:"11px 15px",borderRadius:10,fontWeight:700,cursor:"pointer"};
export default function UnifiedDemo(){
const [tab,setTab]=useState<Tab>("Resumo");
const [leads,setLeads]=useState<Lead[]>(seed);
const [selected,setSelected]=useState(1);
const [notes,setNotes]=useState<Record<number,string[]>>({});
const [note,setNote]=useState("");
const [query,setQuery]=useState("");
const [notice,setNotice]=useState("");
const [linked,setLinked]=useState<number[]>([]);
const active=leads.find(x=>x.id===selected)||leads[0];
const filtered=useMemo(()=>leads.filter(x=>(x.name+" "+x.interest+" "+x.message).toLowerCase().includes(query.toLowerCase())),[leads,query]);
const won=leads.filter(x=>x.stage==="Venda concluída");
const sum=won.reduce((a,x)=>a+x.value,0);
const move=(id:number,stage:Stage)=>setLeads(old=>old.map(x=>x.id===id?{...x,stage}:x));
const choose=(id:number,nextTab:Tab)=>{setSelected(id);setNote("");setNotice("");setTab(nextTab)};
const nav:Tab[]=["Resumo","Caixa de entrada","CRM","Histórico"];
return <main style={{minHeight:"100vh",background:"#f5f8f6",color:"#173329",fontFamily:"Arial,sans-serif"}}>
<div style={{maxWidth:1280,margin:"0 auto",display:"flex",flexWrap:"wrap",gap:16,padding:16,alignItems:"flex-start"}}>
<aside style={{...panel,flex:"1 1 180px",maxWidth:260}}>
<strong style={{fontSize:22}}>VENDEON <span style={{color:"#128052"}}>AI</span></strong>
<p style={{fontSize:12,color:"#11643f",fontWeight:700}}>PAINEL UNIFICADO · DEMO</p>
<nav aria-label="Menu principal" style={{display:"grid",gap:8,marginTop:20}}>{nav.map(n=><button key={n} onClick={()=>{setTab(n);setNotice("")}} style={{textAlign:"left",padding:12,borderRadius:10,border:"1px solid #dce9e1",fontWeight:700,background:tab===n?"#e4f5ec":"white",color:tab===n?"#11643f":"#173329"}}>{n}</button>)}</nav>
<p style={{fontSize:12,color:"#69796f",lineHeight:1.6,marginTop:22}}>Ambiente demonstrativo. Sem WhatsApp, Supabase, cobrança ou IA.</p>
</aside>
<div style={{flex:"5 1 320px",minWidth:0}}>
<header style={{...panel,marginBottom:16}}><h1 style={{margin:"0 0 8px",fontSize:29}}>{tab}</h1><p style={{margin:0,color:"#66766e"}}>As quatro áreas compartilham os mesmos dados fictícios nesta sessão.</p></header>
{tab==="Resumo"&&<>
<section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12}}>
{[{label:"Oportunidades",v:String(linked.length)},{label:"Em atendimento",v:String(leads.filter(x=>linked.includes(x.id)&&x.stage==="Em atendimento").length)},{label:"Negociações",v:String(leads.filter(x=>linked.includes(x.id)&&x.stage==="Negociação").length)},{label:"Vendas concluídas",v:String(leads.filter(x=>linked.includes(x.id)&&x.stage==="Venda concluída").length)},{label:"Valor vendido (exemplo)",v:money(leads.filter(x=>linked.includes(x.id)&&x.stage==="Venda concluída").reduce((a,x)=>a+x.value,0))}].map(k=><div key={k.label} style={panel}><div style={{fontSize:13,color:"#66766e"}}>{k.label}</div><strong style={{display:"block",fontSize:25,color:"#128052",marginTop:12}}>{k.v}</strong></div>)}
</section><section style={{...panel,marginTop:16}}><h2>Etapas das oportunidades criadas</h2>{stages.map(s=><div key={s} style={{margin:"16px 0"}}><div style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:14}}><strong>{s}</strong><span>{leads.filter(x=>linked.includes(x.id)&&x.stage===s).length}</span></div><div style={{background:"#edf3ef",height:12,borderRadius:10,marginTop:6,overflow:"hidden"}}><div style={{height:"100%",background:"#168453",width:(linked.length?100*leads.filter(x=>linked.includes(x.id)&&x.stage===s).length/linked.length:0)+"%"}}/></div></div>)}<button style={green} onClick={()=>setTab("Caixa de entrada")}>Ir para conversas fictícias</button></section></>}
{tab==="Caixa de entrada"&&<section style={panel}><h2>Conversas fictícias</h2><input aria-label="Buscar conversa" placeholder="Buscar conversa..." value={query} onChange={e=>setQuery(e.target.value)} style={{width:"100%",boxSizing:"border-box",padding:12,border:"1px solid #dce5df",borderRadius:9,marginBottom:12}}/>{filtered.map(x=><article key={x.id} style={{padding:14,border:"1px solid #e4ebe7",borderRadius:12,marginBottom:10}}><strong>{x.name}</strong><p style={{color:"#69796f"}}>{x.message}</p><button style={green} onClick={()=>choose(x.id,"Histórico")}>Abrir ficha</button>{" "}<button style={{...green,background:linked.includes(x.id)?"#e4f5ec":"#128052",color:linked.includes(x.id)?"#11643f":"white"}} disabled={linked.includes(x.id)} onClick={()=>{setLinked(old=>[...old,x.id]);setNotice("Oportunidade adicionada ao CRM nesta sessão.")}}>{linked.includes(x.id)?"Já está no CRM":"+ Criar oportunidade"}</button></article>)}{filtered.length===0&&<p>Nenhuma conversa encontrada.</p>}{notice&&<p role="status" style={{color:"#11643f"}}>{notice}</p>}</section>}
{tab==="CRM"&&<section style={panel}><h2>Funil de vendas</h2><p style={{color:"#69796f"}}>Oportunidades criadas a partir das conversas da demonstração.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:10}}>{stages.map(s=><div key={s} style={{padding:12,background:"#eef4f0",borderRadius:12}}><h3 style={{fontSize:15}}>{s} · {leads.filter(x=>linked.includes(x.id)&&x.stage===s).length}</h3>{leads.filter(x=>linked.includes(x.id)&&x.stage===s).map(x=><article key={x.id} style={{...panel,padding:12,marginBottom:10}}><strong>{x.name}</strong><p style={{fontSize:13}}>{x.interest} · {money(x.value)}</p><label style={{fontSize:13}}>Mover para<select aria-label={"Etapa de "+x.name} value={x.stage} onChange={e=>move(x.id,e.target.value as Stage)} style={{width:"100%",padding:9,marginTop:5,borderRadius:8,border:"1px solid #dce5df"}}>{stages.map(t=><option key={t}>{t}</option>)}</select></label><button onClick={()=>choose(x.id,"Histórico")} style={{...green,marginTop:10,fontSize:12}}>Ver histórico</button></article>)}{leads.every(x=>!linked.includes(x.id)||x.stage!==s)&&<p style={{fontSize:13,color:"#69796f"}}>Nenhuma oportunidade.</p>}</div>)}</div></section>}
{tab==="Histórico"&&<section style={panel}><h2>Ficha de atendimento</h2><label>Cliente fictício<select aria-label="Selecionar cliente" value={selected} onChange={e=>{setSelected(Number(e.target.value));setNote("")}} style={{display:"block",width:"100%",padding:12,margin:"8px 0 18px",borderRadius:9,border:"1px solid #dce5df"}}>{leads.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><div style={{padding:15,background:"#f5f8f6",borderRadius:12}}><h3>{active.name}</h3><p><strong>Telefone fictício:</strong> {active.phone}</p><p><strong>Interesse:</strong> {active.interest}</p><p><strong>Mensagem de exemplo:</strong> {active.message}</p><p><strong>Etapa:</strong> {linked.includes(active.id)?active.stage:"Ainda não adicionada ao CRM"}</p></div><h3>Registro de atividades</h3><ol style={{lineHeight:1.8}}><li>Conversa fictícia disponível</li>{linked.includes(active.id)&&<li>Oportunidade criada no CRM</li>}{(notes[active.id]||[]).map((n,i)=><li key={i}>{n}</li>)}</ol><form onSubmit={e=>{e.preventDefault();if(!note.trim())return;setNotes(old=>({...old,[active.id]:[...(old[active.id]||[]),note.trim()]}));setNote("");setNotice("Anotação adicionada somente nesta sessão.")}}><label>Nova anotação fictícia<textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={500} placeholder="Ex.: Cliente pediu retorno amanhã..." style={{display:"block",width:"100%",boxSizing:"border-box",minHeight:90,padding:12,borderRadius:9,border:"1px solid #dce5df",margin:"8px 0 12px",fontFamily:"inherit"}}/></label><button type="submit" style={green}>Salvar anotação</button></form>{notice&&<p role="status" style={{color:"#11643f"}}>{notice}</p>}</section>}
<section style={{...panel,marginTop:16}}><strong>Teste seguro e temporário</strong><p style={{color:"#69796f",lineHeight:1.6}}>Os dados desta demonstração são fictícios e compartilhados entre as abas desta página. Ao recarregar, tudo reinicia. Não há integração com sistemas reais.</p><button onClick={()=>{setLeads(seed);setSelected(1);setNotes({});setNote("");setQuery("");setLinked([]);setTab("Resumo");setNotice("")}} style={{...green,background:"#e4f5ec",color:"#11643f"}}>Reiniciar demonstração</button></section>
</div></div></main>;
}
"use client";
import { useMemo, useState } from "react";
type Stage = "Novo cliente" | "Em atendimento" | "Negociação" | "Venda concluída";
type Sale = { id: number; client: string; plan: string; value: number; stage: Stage };
const stages: Stage[] = ["Novo cliente", "Em atendimento", "Negociação", "Venda concluída"];
const initial: Sale[] = [
 {id:1,client:"Ana Souza (exemplo)",plan:"Plano Inicial",value:59.9,stage:"Novo cliente"},
 {id:2,client:"Loja Horizonte (exemplo)",plan:"Plano Profissional",value:129.9,stage:"Em atendimento"},
 {id:3,client:"Estúdio Aurora (exemplo)",plan:"Plano Empresarial",value:249.9,stage:"Negociação"},
 {id:4,client:"Grupo Solaris (exemplo)",plan:"Plano Profissional",value:129.9,stage:"Venda concluída"},
];
const money = (n:number) => n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const panel:React.CSSProperties={background:"#fff",border:"1px solid #dce9e1",borderRadius:16,padding:18};
export default function PainelVendasDemo(){
 const [sales,setSales]=useState<Sale[]>(initial);
 const [query,setQuery]=useState("");
 const [onlyActive,setOnlyActive]=useState(false);
 const visible=useMemo(()=>sales.filter(s=>(s.client+" "+s.plan).toLowerCase().includes(query.toLowerCase())&&(!onlyActive||s.stage!=="Venda concluída")),[sales,query,onlyActive]);
 const won=sales.filter(s=>s.stage==="Venda concluída");
 const totalWon=won.reduce((sum,s)=>sum+s.value,0);
 const pipeline=sales.filter(s=>s.stage!=="Venda concluída").reduce((sum,s)=>sum+s.value,0);
 return <main style={{minHeight:"100vh",background:"#f5f8f6",color:"#173329",fontFamily:"Arial,sans-serif",padding:"24px 16px"}}>
 <div style={{maxWidth:1120,margin:"0 auto"}}>
 <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><strong style={{fontSize:22}}>VENDEON <span style={{color:"#128052"}}>AI</span></strong><span style={{padding:"9px 14px",borderRadius:30,background:"#e4f5ec",color:"#11643f",fontWeight:700}}>PAINEL · DEMONSTRAÇÃO</span></header>
 <p style={{fontSize:13,color:"#128052",fontWeight:700,letterSpacing:2,marginTop:30}}>ACOMPANHAMENTO COMERCIAL</p><h1 style={{fontSize:34,margin:"8px 0"}}>Painel de vendas</h1>
 <p style={{color:"#66766e",lineHeight:1.6}}>Indicadores calculados somente com exemplos fictícios desta página. Nenhum dado é consultado ou salvo no Supabase, WhatsApp ou IA. Este painel não compartilha dados com outras páginas demonstrativas.</p>
 <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,margin:"24px 0"}}>
 {([{label:"Oportunidades",value:String(sales.length)},{label:"Em atendimento",value:String(sales.filter(s=>s.stage==="Em atendimento").length)},{label:"Em negociação",value:String(sales.filter(s=>s.stage==="Negociação").length)},{label:"Vendas concluídas",value:String(won.length)},{label:"Valor em aberto (simulado)",value:money(pipeline)},{label:"Vendido (simulado)",value:money(totalWon)}]).map(k=><article key={k.label} style={panel}><div style={{fontSize:14,color:"#66766e"}}>{k.label}</div><strong style={{display:"block",fontSize:25,color:"#128052",marginTop:12}}>{k.value}</strong></article>)}
 </section>
 <section style={panel}><h2>Distribuição por etapa</h2><div style={{display:"grid",gap:14}}>{stages.map(stage=>{const count=sales.filter(s=>s.stage===stage).length;return <div key={stage}><div style={{display:"flex",justifyContent:"space-between",fontSize:14,marginBottom:6}}><strong>{stage}</strong><span>{count} de {sales.length}</span></div><div style={{height:13,background:"#edf3ef",borderRadius:20,overflow:"hidden"}}><div style={{width:(sales.length?count/sales.length*100:0)+"%",height:"100%",background:"#168453",borderRadius:20}}/></div></div>})}</div></section>
 <section style={{...panel,marginTop:18}}><h2>Oportunidades fictícias</h2><div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center",marginBottom:16}}><input aria-label="Pesquisar oportunidades" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar cliente ou plano..." style={{padding:12,borderRadius:9,border:"1px solid #dce5df",flex:"1 1 220px",fontSize:15}}/><label style={{display:"flex",gap:8,alignItems:"center"}}><input type="checkbox" checked={onlyActive} onChange={e=>setOnlyActive(e.target.checked)}/>Somente em aberto</label></div>
 <div style={{display:"grid",gap:10}}>{visible.map(s=><article key={s.id} style={{padding:14,border:"1px solid #e4ebe7",borderRadius:12,display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><div><strong>{s.client}</strong><div style={{color:"#66766e",fontSize:14,marginTop:5}}>{s.plan} · {money(s.value)}</div></div><label style={{fontSize:13}}>Etapa<select aria-label={"Etapa de "+s.client} value={s.stage} onChange={e=>setSales(old=>old.map(x=>x.id===s.id?{...x,stage:e.target.value as Stage}:x))} style={{display:"block",marginTop:4,padding:10,borderRadius:9,border:"1px solid #dce5df",maxWidth:"100%"}}>{stages.map(x=><option key={x}>{x}</option>)}</select></label></article>)}{visible.length===0&&<p>Nenhuma oportunidade encontrada.</p>}</div></section>
 <section style={{...panel,marginTop:18}}><strong>Ambiente de teste seguro</strong><p style={{color:"#66766e",lineHeight:1.6}}>Alterar etapas recalcula os indicadores nesta sessão. Recarregar a página restaura os exemplos. Nenhuma cobrança ou venda real é registrada.</p><button onClick={()=>{setSales(initial);setQuery("");setOnlyActive(false)}} style={{background:"#e4f5ec",color:"#11643f",border:"1px solid #bdd6c7",borderRadius:10,padding:"12px 16px",fontWeight:700}}>Restaurar exemplos</button></section>
 </div></main>;
}
"use client";

import { useCallback,useEffect,useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";

type Notice={id:string;kind:string;title:string;body:string;created_at:string;read_at:string|null;related_id:string|null};
export default function NotificationsPage(){
  const supabase=getSupabaseBrowserClient();
  const [userId,setUserId]=useState("");
  const [notices,setNotices]=useState<Notice[]>([]);
  const [filter,setFilter]=useState<"all"|"unread">("all");
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  const refresh=useCallback(async()=>{
    if(!supabase)return;
    const {data:{user},error:userError}=await supabase.auth.getUser();
    if(userError||!user){setMessage("Entre no painel para consultar suas notificações.");setLoading(false);return;}
    setUserId(user.id);
    const {data,error}=await supabase.from("notifications").select("id,kind,title,body,created_at,read_at,related_id")
      .eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);
    if(error)setMessage("Não foi possível carregar as notificações.");
    else{setNotices((data||[]) as Notice[]);setMessage("");}
    setLoading(false);
  },[supabase]);
  useEffect(()=>{
    if(!supabase){void Promise.resolve().then(()=>setLoading(false));return;}
    let alive=true;
    void Promise.resolve().then(async()=>{if(alive)await refresh();});
    const interval=window.setInterval(()=>{if(document.visibilityState==="visible")void refresh();},30000);
    window.addEventListener("focus",refresh);
    return()=>{alive=false;window.clearInterval(interval);window.removeEventListener("focus",refresh);};
  },[supabase,refresh]);
  async function markNotice(notice:Notice){
    if(!supabase||!userId)return;
    const readAt=notice.read_at?null:new Date().toISOString();
    const {error}=await supabase.from("notifications").update({read_at:readAt}).eq("id",notice.id).eq("user_id",userId);
    if(error)setMessage("Não foi possível atualizar o aviso.");
    else setNotices(current=>current.map(item=>item.id===notice.id?{...item,read_at:readAt}:item));
  }
  async function markAll(){
    if(!supabase||!userId)return;
    const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("user_id",userId).is("read_at",null);
    if(error)setMessage("Não foi possível marcar os avisos como lidos.");else await refresh();
  }
  const unread=notices.filter(item=>!item.read_at).length;
  const visible=notices.filter(item=>filter==="all"||!item.read_at);
  return <main className="standard-page" style={{maxWidth:1100,margin:"0 auto",padding:"28px 20px"}}>
    <div className="page-heading"><div><div className="eyebrow">CENTRAL DA EMPRESA</div><h1>Notificações</h1><p>Avisos criados a partir de eventos do banco de testes.</p></div><Link className="outline-btn" href="/">Voltar ao painel</Link></div>
    {message&&<p className="info-box" role="status">{message}</p>}
    <section className="surface-card"><div className="company-demo-stats"><div><span>Avisos carregados</span><strong>{loading?"…":notices.length}</strong></div><div><span>Não lidos</span><strong>{loading?"…":unread}</strong></div><div><span>Atualização</span><strong>30 s</strong></div></div><div className="notice-demo-actions"><label>Exibir<select value={filter} onChange={e=>setFilter(e.target.value as "all"|"unread")}><option value="all">Todos</option><option value="unread">Não lidos</option></select></label><button className="outline-btn" disabled={!unread} onClick={()=>void markAll()}>Marcar todos como lidos</button><button className="outline-btn" onClick={()=>void refresh()}>Atualizar</button></div></section>
    <section className="surface-card"><h2>Seus avisos</h2><div className="notice-demo-list">{visible.map(notice=><article className="notice-demo-item" key={notice.id}><div><span className="staff-demo-pill">{notice.kind==="message"?"Mensagem":notice.kind==="stage"?"CRM":"Oportunidade"}</span><h3>{notice.title}</h3><p>{notice.body}</p><small>{new Date(notice.created_at).toLocaleString("pt-BR")} · {notice.read_at?"Lida":"Não lida"}</small></div><button className="outline-btn" onClick={()=>void markNotice(notice)}>{notice.read_at?"Marcar não lida":"Marcar lida"}</button></article>)}{!loading&&visible.length===0&&<p className="empty-state">Nenhuma notificação {filter==="unread"?"não lida":"registrada"} nesta empresa.</p>}</div></section>
    <section className="surface-card"><p>Esta central não envia e-mails nem mensagens. Ela registra novas oportunidades, mudanças de etapa e mensagens recebidas.</p></section>
  </main>;
}

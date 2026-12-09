"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";
import { useActiveOrganization } from "@/app/lib/active-organization";

type Role = "owner" | "admin" | "agent" | "analyst";
type Member = { user_id: string; email: string; role: Role; created_at: string };
type Invitation = { id: string; email: string; role: Exclude<Role,"owner">; created_at: string; expires_at: string; accepted_at: string|null; revoked_at: string|null };
const roleLabels: Record<Role,string> = { owner:"Proprietário", admin:"Administrador", agent:"Atendente", analyst:"Analista" };
function makeToken() {
  const bytes = new Uint8Array(32); window.crypto.getRandomValues(bytes);
  let binary = ""; bytes.forEach(value => { binary += String.fromCharCode(value); });
  return window.btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
async function hashToken(token:string) {
  const digest=await window.crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
}

export default function TeamPage() {
  const supabase=getSupabaseBrowserClient();
  const [userId,setUserId]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [authMode,setAuthMode]=useState<"signup"|"login">("signup");
  const [inviteToken,setInviteToken]=useState("");
  const { organizationId, role, refreshOrganizations } = useActiveOrganization();
  const [members,setMembers]=useState<Member[]>([]);
  const [invitations,setInvitations]=useState<Invitation[]>([]);
  const [inviteEmail,setInviteEmail]=useState("");
  const [inviteRole,setInviteRole]=useState<Exclude<Role,"owner">>("agent");
  const [inviteLink,setInviteLink]=useState("");
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  const [loadedTeamOrganizationId,setLoadedTeamOrganizationId]=useState("");
  const generation=useRef(0);
  const [search,setSearch]=useState("");
  const claimed=useRef(false);

  const loadTeam=useCallback(async(id:string,targetOrganizationId=organizationId)=>{
    const currentGeneration=++generation.current;
    setMembers([]);setInvitations([]);setInviteLink("");setLoadedTeamOrganizationId("");setLoading(true);
    if(!supabase){setLoading(false);return;}
    if(!targetOrganizationId){setLoading(false);return;}
    const {data:membership,error:membershipError}=await supabase.from("organization_members")
      .select("organization_id,role").eq("organization_id",targetOrganizationId).eq("user_id",id).maybeSingle();
    if(currentGeneration!==generation.current)return;
    if(membershipError||!membership){setMessage("Sua conta não tem acesso à empresa selecionada.");setLoading(false);return;}
    if(!["owner","admin"].includes(membership.role)){setMessage("");setLoadedTeamOrganizationId(targetOrganizationId);setLoading(false);return;}
    const [mr,ir]=await Promise.all([
      supabase.rpc("list_organization_members",{p_organization_id:targetOrganizationId}),
      supabase.from("organization_invitations").select("id,email,role,created_at,expires_at,accepted_at,revoked_at")
        .eq("organization_id",targetOrganizationId).order("created_at",{ascending:false}).limit(100)
    ]);
    if(currentGeneration!==generation.current)return;
    if(mr.error)setMessage("Não foi possível consultar a equipe.");
    else setMembers((mr.data||[]) as Member[]);
    if(ir.error)setMessage("Não foi possível carregar os convites.");
    else setInvitations((ir.data||[]) as Invitation[]);
    setLoadedTeamOrganizationId(targetOrganizationId);
    setLoading(false);
  },[supabase,organizationId]);

  useEffect(()=>{
    const token=new URLSearchParams(window.location.hash.slice(1)).get("invite")||"";
    if(token)void Promise.resolve().then(()=>{setInviteToken(token);setMessage("Convite detectado. Use o e-mail convidado para entrar ou criar uma conta.");});
    if(!supabase){void Promise.resolve().then(()=>setLoading(false));return;}
    let alive=true;
    void Promise.resolve().then(async()=>{
      const {data}=await supabase.auth.getSession();if(!alive)return;
      const current=data.session?.user;
      if(current){setUserId(current.id);setEmail(current.email||"");}
      else setLoading(false);
    });
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      if(!alive)return;
      if(session?.user){setUserId(session.user.id);setEmail(session.user.email||"");}
      else{setUserId("");setMembers([]);setInvitations([]);setLoadedTeamOrganizationId("");}
    });
    return()=>{alive=false;subscription.unsubscribe();};
  },[supabase]);

  useEffect(()=>{
    void Promise.resolve().then(()=>{
      if(!userId){setMembers([]);setInvitations([]);setLoadedTeamOrganizationId("");setLoading(false);return;}
      if(!organizationId){setMembers([]);setInvitations([]);setInviteLink("");setLoadedTeamOrganizationId("");setLoading(false);return;}
      void loadTeam(userId,organizationId);
    });
  },[userId,organizationId,loadTeam]);

  useEffect(()=>{
    if(!supabase||!userId||!inviteToken||claimed.current)return;
    claimed.current=true;
    void Promise.resolve().then(async()=>{
      const {error}=await supabase.rpc("accept_organization_invitation",{p_token:inviteToken});
      if(error)setMessage(error.message.includes("mesmo e-mail")?error.message:"Não foi possível aceitar. Confira se o convite está válido.");
      else{window.history.replaceState(null,"",window.location.pathname);setInviteToken("");setMessage("Convite aceito. Escolha a empresa no seletor do topo para continuar.");await refreshOrganizations();}
    });
  },[supabase,userId,inviteToken,refreshOrganizations]);

  async function authenticate(event:React.FormEvent){
    event.preventDefault();if(!supabase)return;setBusy(true);setMessage("");
    const result=authMode==="signup"
      ? await supabase.auth.signUp({email:email.trim(),password,options:{data:inviteToken?{organization_invitation_token:inviteToken}:{company_name:"Minha empresa"}}})
      : await supabase.auth.signInWithPassword({email:email.trim(),password});
    setBusy(false);
    if(result.error){setMessage(result.error.message);return;}
    if(authMode==="signup"&&!result.data.session)setMessage("Conta criada. Confirme o e-mail e depois entre para concluir o convite.");
    else if(result.data.user){setUserId(result.data.user.id);setEmail(result.data.user.email||"");}
  }

  async function createInvite(event:React.FormEvent){
    event.preventDefault();if(!supabase||!organizationId||loadedTeamOrganizationId!==organizationId||!inviteEmail.trim())return;
    setBusy(true);setMessage("");setInviteLink("");
    try{
      const token=makeToken(),tokenHash=await hashToken(token);
      const {error}=await supabase.rpc("create_organization_invitation",{
        p_organization_id:organizationId,p_email:inviteEmail.trim().toLowerCase(),p_role:inviteRole,p_token_hash:tokenHash
      });
      if(error)throw error;
      const link=new URL("/equipe",window.location.origin);link.hash=new URLSearchParams({invite:token}).toString();
      setInviteLink(link.toString());setInviteEmail("");setMessage("Convite criado e válido por 7 dias. Copie o link e compartilhe com a pessoa.");
      await loadTeam(userId,organizationId);
    }catch(error){setMessage(error instanceof Error?error.message:"Não foi possível criar o convite.");}
    finally{setBusy(false);}
  }
  async function copyInvite(){
    try{await navigator.clipboard.writeText(inviteLink);setMessage("Link copiado.");}
    catch{setMessage("Selecione e copie o link do convite.");}
  }
  async function changeRole(member:Member,nextRole:string){
    if(!supabase||!organizationId||loadedTeamOrganizationId!==organizationId)return;
    const {error}=await supabase.rpc("update_organization_member_role",{p_organization_id:organizationId,p_user_id:member.user_id,p_role:nextRole});
    if(error)setMessage(error.message);else{setMessage("Função atualizada.");await loadTeam(userId);}
  }
  async function removeMember(member:Member){
    if(!supabase||!organizationId||loadedTeamOrganizationId!==organizationId||!window.confirm("Remover este funcionário da empresa?"))return;
    const {error}=await supabase.rpc("remove_organization_member",{p_organization_id:organizationId,p_user_id:member.user_id});
    if(error)setMessage(error.message);else{setMessage("Funcionário removido.");await loadTeam(userId);}
  }
  async function revokeInvite(invitation:Invitation){
    if(!supabase||!organizationId||loadedTeamOrganizationId!==organizationId)return;
    const {error}=await supabase.rpc("revoke_organization_invitation",{p_invitation_id:invitation.id});
    if(error)setMessage(error.message);else{setMessage("Convite revogado.");await loadTeam(userId);}
  }
  const visibleMembers=members.filter(member=>(member.email+" "+roleLabels[member.role]).toLowerCase().includes(search.trim().toLowerCase()));

  if(!supabase)return <main className="auth-screen"><section className="auth-card"><h1>Supabase não configurado</h1><Link href="/">Voltar</Link></section></main>;
  if(!userId&&inviteToken)return <main className="auth-screen"><section className="auth-card">
    <div className="brand"><span className="brand-mark">V</span><b>VENDEON<span> AI</span></b></div>
    <div className="eyebrow">CONVITE PARA UMA EMPRESA</div><h1>{authMode==="signup"?"Criar conta de funcionário":"Entrar para aceitar o convite"}</h1>
    <p className="muted">Use o mesmo e-mail para o qual o convite foi criado. Nenhum e-mail é enviado automaticamente; o link é compartilhado pelo administrador.</p>
    <form className="auth-form" onSubmit={authenticate}><label>E-mail<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Senha<input type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary-btn" disabled={busy}>{busy?"Aguarde...":authMode==="signup"?"Criar conta e aceitar":"Entrar e aceitar"}</button></form>
    <button className="text-btn" onClick={()=>{setAuthMode(authMode==="signup"?"login":"signup");setMessage("");}}>{authMode==="signup"?"Já tenho uma conta":"Criar uma conta"}</button>
    {message&&<p className="form-message" role="status">{message}</p>}
  </section></main>;

  return <main className="standard-page" style={{maxWidth:1100,margin:"0 auto",padding:"28px 20px"}}>
    <div className="page-heading"><div><div className="eyebrow">EQUIPE DA EMPRESA</div><h1>Funcionários e permissões</h1><p>Gerencie os membros e convites da empresa ativa.</p></div><Link className="outline-btn" href="/">Voltar ao painel</Link></div>
    {message&&<p className="info-box" role="status">{message}</p>}
    {!userId?<section className="surface-card"><h2>Entre para continuar</h2><p>Faça login no painel principal para gerenciar sua equipe.</p><Link className="connect-btn" href="/">Entrar</Link></section>:
    loading?<section className="surface-card">Carregando equipe…</section>:
    !["owner","admin"].includes(role)?<section className="surface-card"><h2>Permissão de consulta</h2><p>Sua função é {roleLabels[role as Role]}. Apenas proprietário e administrador consultam e gerenciam a lista de funcionários.</p></section>:
    <>
      <section className="surface-card"><h2>Convidar funcionário</h2><p>O convite não envia e-mail. Gere um link de uso único, válido por 7 dias, e compartilhe com a pessoa. O aceite exige uma conta com o e-mail convidado.</p>
        <form className="product-form" onSubmit={createInvite}><input required type="email" maxLength={254} placeholder="E-mail do funcionário" value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)}/><select value={inviteRole} onChange={e=>setInviteRole(e.target.value as Exclude<Role,"owner">)}><option value="agent">Atendente</option><option value="analyst">Analista</option>{role==="owner"&&<option value="admin">Administrador</option>}</select><button className="connect-btn" disabled={busy}>Criar convite</button></form>
        {inviteLink&&<div className="invite-link-box"><label>Link de convite<input readOnly value={inviteLink} onFocus={e=>e.currentTarget.select()}/></label><button type="button" className="outline-btn" onClick={()=>void copyInvite()}>Copiar link</button></div>}
      </section>
      <section className="surface-card"><h2>Equipe ativa · {members.length}</h2><input className="crm-search" type="search" placeholder="Pesquisar e-mail ou função" value={search} onChange={e=>setSearch(e.target.value)}/><div className="staff-demo-list">
        {visibleMembers.map(member=><article className="staff-demo-item" key={member.user_id}><div><strong>{member.email||"Conta sem e-mail"}</strong><p>Entrou em {new Date(member.created_at).toLocaleDateString("pt-BR")}</p><span className="staff-demo-pill">{roleLabels[member.role]}</span></div>{member.role!=="owner"&&member.user_id!==userId&&<div className="notice-demo-actions">{(role==="owner"||member.role!=="admin")&&<select aria-label={"Função de "+member.email} value={member.role} onChange={e=>void changeRole(member,e.target.value)}><option value="agent">Atendente</option><option value="analyst">Analista</option>{role==="owner"&&<option value="admin">Administrador</option>}</select>}{(role==="owner"||member.role!=="admin")&&<button type="button" className="outline-btn" onClick={()=>void removeMember(member)}>Remover</button>}</div>}</article>)}
        {visibleMembers.length===0&&<p className="empty-state">Nenhum membro corresponde à pesquisa.</p>}
      </div></section>
      <section className="surface-card"><h2>Convites · {invitations.filter(item=>!item.accepted_at&&!item.revoked_at&&new Date(item.expires_at)>new Date()).length} pendentes</h2><div className="staff-demo-list">
        {invitations.map(invitation=><article className="staff-demo-item" key={invitation.id}><div><strong>{invitation.email}</strong><p>{roleLabels[invitation.role]} · expira em {new Date(invitation.expires_at).toLocaleDateString("pt-BR")}</p><span className="staff-demo-pill">{invitation.accepted_at?"Aceito":invitation.revoked_at?"Revogado":new Date(invitation.expires_at)<=new Date()?"Expirado":"Pendente"}</span></div>{!invitation.accepted_at&&!invitation.revoked_at&&new Date(invitation.expires_at)>new Date()&&<button type="button" className="outline-btn" onClick={()=>void revokeInvite(invitation)}>Revogar</button>}</article>)}
        {invitations.length===0&&<p className="empty-state">Nenhum convite criado.</p>}
      </div></section>
    </>}
  </main>;
}

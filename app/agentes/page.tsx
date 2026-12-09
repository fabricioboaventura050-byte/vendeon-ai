"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import "./intelligence.css";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";
import { OFFICIAL_AGENTS } from "../../lib/intelligence/agents";
import { TEST_PLAN_TOKEN_LIMITS, validateAgentConfiguration } from "../../lib/intelligence/core.mjs";

type Agent = {
  id: string; organization_id: string; slug: string; name: string; agent_type: "official" | "custom";
  specialty: string; objective: string; personality: string; instructions: string; voice_tone: string;
  greeting: string; handoff_message: string; handoff_rules: string; execution_enabled: false;
  business_hours: { timezone: string; days: number[]; start: string; end: string }; behavior_rules: string[];
};
type Knowledge = { id: string; title: string; entry_type: string; content: string; source_name: string | null };
const WEEKDAYS = [{ id: 1, label: "Seg" }, { id: 2, label: "Ter" }, { id: 3, label: "Qua" }, { id: 4, label: "Qui" }, { id: 5, label: "Sex" }, { id: 6, label: "Sáb" }, { id: 0, label: "Dom" }];
const emptyAgent = (organizationId: string): Agent => ({
  id: "", organization_id: organizationId, slug: "agente-personalizado", name: "Novo agente", agent_type: "custom",
  specialty: "", objective: "", personality: "", instructions: "", voice_tone: "profissional",
  greeting: "Olá! Como posso ajudar você hoje?", handoff_message: "Vou encaminhar você para uma pessoa da equipe.",
  handoff_rules: "Encaminhe quando a informação não estiver confirmada ou quando o cliente solicitar uma pessoa.",
  execution_enabled: false, business_hours: { timezone: "America/Sao_Paulo", days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" }, behavior_rules: ["Não inventar preços, estoque, prazos ou políticas."],
});

export default function AgentsPage() {
  const supabase = getSupabaseBrowserClient();
  const [organizationId, setOrganizationId] = useState("");
  const [role, setRole] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selected, setSelected] = useState<Agent | null>(null);
  const [knowledge, setKnowledge] = useState<Knowledge[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(supabase ? "" : "Configure o Supabase para gerenciar agentes e conhecimento.");
  const [entryTitle, setEntryTitle] = useState("");
  const [entryContent, setEntryContent] = useState("");
  const [entryType, setEntryType] = useState("faq");
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState<{ answer: string; intent: string; handoff: boolean; usage: { inputTokens: number; outputTokens: number; estimatedCostUsd: number; usedTokens: number; limitTokens: number } } | null>(null);
  const [usage, setUsage] = useState({ used: 0, limit: 10000, cost: 0, alertAt: 80, plan: "Inicial" });
  const [limitDraft, setLimitDraft] = useState("10000");
  const [simulationHistory, setSimulationHistory] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const isManager = ["owner", "admin"].includes(role);

  const load = useCallback(async (orgId: string, canInitialize: boolean) => {
    if (!supabase || !orgId) return;
    const { data } = await supabase.from("intelligence_agents").select("*").eq("organization_id", orgId).order("created_at");
    let list = (data || []) as Agent[];
    if (canInitialize) {
      const present = new Set(list.map((agent) => agent.slug));
      const seed = OFFICIAL_AGENTS.filter((agent) => !present.has(agent.slug)).map((agent) => {
        const fields = emptyAgent(orgId) as Partial<Agent>;
        delete fields.id;
        return { ...fields, ...agent, organization_id: orgId, agent_type: "official" as const, voice_tone: "profissional", execution_enabled: false as const };
      });
      if (seed.length) {
        const { data: created } = await supabase.from("intelligence_agents").upsert(seed, { onConflict: "organization_id,slug" }).select("*");
        if (created) list = [...list, ...(created as Agent[])];
      }
    }
    setAgents(list);
    setSelected((current) => current ? list.find((agent) => agent.id === current.id) || current : list[0] || null);
    const [k, limit, events, subscription] = await Promise.all([
      supabase.from("intelligence_knowledge_entries").select("id,title,entry_type,content,source_name").eq("organization_id", orgId).order("updated_at", { ascending: false }).limit(100),
      supabase.from("intelligence_usage_limits").select("monthly_token_limit,plan_code,alert_threshold_percent").eq("organization_id", orgId).maybeSingle(),
      supabase.from("intelligence_usage_events").select("input_tokens,output_tokens,estimated_cost_usd").eq("organization_id", orgId).gte("created_at", new Date(new Date().setUTCDate(1)).toISOString()).limit(10000),
      supabase.from("simulated_subscriptions").select("plan,status").eq("organization_id", orgId).maybeSingle(),
    ]);
    const plan = subscription.data?.status === "simulated" ? subscription.data.plan : "Inicial";
    const plannedLimit = TEST_PLAN_TOKEN_LIMITS[plan as keyof typeof TEST_PLAN_TOKEN_LIMITS] || 10000;
    if (canInitialize && (!limit.data || limit.data.plan_code !== "custom")) await supabase.from("intelligence_usage_limits").upsert({ organization_id: orgId, plan_code: plan, monthly_token_limit: plannedLimit }, { onConflict: "organization_id" });
    setKnowledge((k.data || []) as Knowledge[]);
    const total = (events.data || []).reduce((sum, item) => sum + Number(item.input_tokens || 0) + Number(item.output_tokens || 0), 0);
    const monthlyLimit = limit.data?.plan_code === "custom" ? Number(limit.data.monthly_token_limit) : plannedLimit;
    setUsage({ used: total, limit: monthlyLimit, cost: (events.data || []).reduce((sum, item) => sum + Number(item.estimated_cost_usd || 0), 0), alertAt: Number(limit.data?.alert_threshold_percent || 80), plan: limit.data?.plan_code === "custom" ? "Personalizado" : plan });
    setLimitDraft(String(monthlyLimit));
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setNotice("Entre no painel VENDEON AI para continuar."); setLoading(false); return; }
      const { data: membership } = await supabase.from("organization_members").select("organization_id,role").eq("user_id", user.id).limit(1).maybeSingle();
      if (!membership) { setNotice("Não encontrei uma empresa vinculada à sua conta."); setLoading(false); return; }
      if (!active) return;
      setOrganizationId(membership.organization_id); setRole(membership.role);
      await load(membership.organization_id, ["owner", "admin"].includes(membership.role));
    })();
    return () => { active = false; };
  }, [load, supabase]);

  const updateAgent = (patch: Partial<Agent>) => setSelected((current) => current ? { ...current, ...patch, execution_enabled: false } : current);
  const recordAudit = async (action: string, resourceType: string, resourceId: string | null, metadata: Record<string, unknown> = {}) => {
    if (!supabase) return false;
    const actorId = (await supabase.auth.getUser()).data.user?.id;
    if (!actorId) return false;
    const { error } = await supabase.rpc("record_intelligence_audit_event", {
      p_organization_id: organizationId, p_actor_id: actorId, p_action: action,
      p_resource_type: resourceType, p_resource_id: resourceId, p_metadata: metadata,
    });
    return !error;
  };
  const saveAgent = async () => {
    if (!supabase || !selected || !isManager) return;
    const validationErrors = validateAgentConfiguration(selected);
    if (validationErrors.length) { setNotice(validationErrors.join(" ")); return; }
    setSaving(true); setNotice("");
    const { id, ...agentFields } = selected;
    const payload = { ...agentFields, slug: selected.slug.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"), execution_enabled: false, updated_at: new Date().toISOString() };
    const query = id ? supabase.from("intelligence_agents").update(payload).eq("id", id).eq("organization_id", organizationId) : supabase.from("intelligence_agents").insert(payload);
    const { data, error } = await query.select("*").single();
    setSaving(false);
    if (error) { setNotice(error.code === "23505" ? "Já existe um agente com esse identificador nesta empresa." : "Não foi possível salvar. Verifique a migração e suas permissões."); return; }
    const audited = await recordAudit(selected.id ? "agent.updated" : "agent.created", "agent", data.id);
    setSelected(data as Agent); setNotice(audited ? "Configuração salva. Execução real permanece desativada." : "Configuração salva, mas a auditoria falhou. Revise a migração do ambiente de testes."); await load(organizationId, true);
  };
  const addAgent = () => { const agent = emptyAgent(organizationId); setSelected(agent); setAgents((list) => [...list, agent]); };
  const deleteAgent = async () => {
    if (!supabase || !selected?.id || selected.agent_type === "official" || !isManager || !confirm(`Excluir ${selected.name}?`)) return;
    const { error } = await supabase.from("intelligence_agents").delete().eq("id", selected.id).eq("organization_id", organizationId);
    if (error) setNotice("Não foi possível excluir este agente."); else { const audited = await recordAudit("agent.deleted", "agent", selected.id); setNotice(audited ? "Agente excluído." : "Agente excluído, mas a auditoria falhou. Revise a migração de testes."); setSelected(null); await load(organizationId, true); }
  };
  const saveKnowledge = async () => {
    if (!supabase || !entryTitle.trim() || !entryContent.trim() || !isManager) return;
    const user = (await supabase.auth.getUser()).data.user;
    const { data, error } = await supabase.from("intelligence_knowledge_entries").insert({ organization_id: organizationId, entry_type: entryType, title: entryTitle.trim(), content: entryContent.trim(), created_by: user?.id }).select("id").single();
    if (error) setNotice("Não foi possível salvar. Confira se a migração de inteligência foi aplicada no ambiente de testes.");
    else { const audited = await recordAudit("knowledge.created", "knowledge", data.id, { entryType }); setEntryTitle(""); setEntryContent(""); setNotice(audited ? "Informação adicionada à base autorizada da empresa." : "Informação salva, mas a auditoria falhou. Revise a migração de testes."); await load(organizationId, isManager); }
  };
  const importDocument = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!supabase || !file) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) { setNotice("Sua sessão expirou. Entre novamente."); return; }
    const form = new FormData(); form.append("file", file); form.append("organizationId", organizationId);
    setSaving(true); const result = await fetch("/api/intelligence/knowledge/import", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` }, body: form });
    const json = await result.json(); setSaving(false); setNotice(result.ok ? `Documento importado (${json.characterCount} caracteres).` : json.error || "Falha ao importar.");
    if (result.ok) await load(organizationId, isManager);
  };
  const deleteKnowledge = async (id: string) => {
    if (!supabase || !isManager) return;
    const { error } = await supabase.from("intelligence_knowledge_entries").delete().eq("id", id).eq("organization_id", organizationId);
    if (error) setNotice("Não foi possível excluir a informação."); else { const audited = await recordAudit("knowledge.deleted", "knowledge", id); setNotice(audited ? "Informação removida." : "Informação removida, mas a auditoria falhou. Revise a migração de testes."); setKnowledge((rows) => rows.filter((row) => row.id !== id)); }
  };
  const simulate = async () => {
    if (!supabase || !selected?.id || !question.trim()) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) { setNotice("Sua sessão expirou. Entre novamente."); return; }
    setSaving(true); setResponse(null);
    const currentQuestion = question;
    const result = await fetch("/api/intelligence/simulate", { method: "POST", headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ organizationId, agentId: selected.id, message: currentQuestion, history: simulationHistory }) });
    const json = await result.json(); setSaving(false);
    if (!result.ok) { setNotice(json.error || "Não foi possível simular."); return; }
    setResponse(json); setUsage((current) => ({ ...current, used: json.usage.usedTokens }));
    setSimulationHistory((current) => [...current, { role: "user" as const, content: currentQuestion }, { role: "assistant" as const, content: json.answer }].slice(-8));
  };
  const saveUsageLimit = async () => {
    const value = Number(limitDraft);
    if (!supabase || !isManager || !Number.isInteger(value) || value < 1 || value > 100000000) { setNotice("Informe um limite inteiro entre 1 e 100.000.000 tokens."); return; }
    const { error } = await supabase.from("intelligence_usage_limits").upsert({ organization_id: organizationId, plan_code: "custom", monthly_token_limit: value, updated_at: new Date().toISOString() }, { onConflict: "organization_id" });
    if (error) setNotice("Não foi possível atualizar o limite. Confira a migração e suas permissões.");
    else { const audited = await recordAudit("usage.limit_updated", "usage_limit", null, { planCode: "custom", monthlyTokenLimit: value }); setUsage((current) => ({ ...current, limit: value, plan: "Personalizado" })); setNotice(audited ? "Limite mensal atualizado para esta empresa." : "Limite salvo, mas a auditoria falhou. Revise a migração de testes."); }
  };
  const usagePercent = useMemo(() => Math.min(100, Math.round(usage.used / Math.max(1, usage.limit) * 100)), [usage]);

  if (loading) return <main className="intelligence-page"><p>Carregando inteligência da empresa…</p></main>;
  return <main className="intelligence-page">
    <header className="intelligence-header"><div><Link href="/" className="intelligence-back">← Voltar ao painel</Link><p className="eyebrow">VENDEON INTELLIGENCE</p><h1>Agentes e conhecimento</h1><p>Configure seus atendentes, fontes autorizadas e limites de uso em um só lugar.</p></div><div className="intelligence-mode"><span className="status-dot offline"/> SIMULAÇÃO · IA REAL DESATIVADA</div></header>
    {notice && <div className="intelligence-notice" role="status">{notice}</div>}
    {!organizationId ? <section className="intelligence-card"><h2>Acesso ao espaço de trabalho</h2><p>{notice || "Faça login no painel para continuar."}</p><Link href="/" className="intelligence-primary">Abrir painel</Link></section> : <>
      {usagePercent >= usage.alertAt && <div className="intelligence-notice" role="alert">A empresa atingiu {usagePercent}% do limite mensal de simulação. Novas simulações serão bloqueadas ao completar o limite.</div>}
      <section className="intelligence-metrics">
        <article><span>Agentes configurados</span><strong>{agents.length}</strong><small>3 oficiais e agentes personalizados</small></article>
        <article><span>Uso estimado este mês</span><strong>{usage.used.toLocaleString("pt-BR")} <small>tokens</small></strong><small>Referência de modelo: US$ {usage.cost.toFixed(6)} · cobrança real: US$ 0,00</small></article>
        <article><span>Limite mensal · plano {usage.plan}</span><strong>{usagePercent}%</strong><div className="intelligence-meter"><span style={{ width: `${usagePercent}%` }}/></div><small>{usage.used.toLocaleString("pt-BR")} de {usage.limit.toLocaleString("pt-BR")} tokens · alerta a {usage.alertAt}%</small>{isManager && <div className="intelligence-limit-edit"><input aria-label="Limite mensal de tokens" type="number" min="1" max="100000000" value={limitDraft} onChange={(event) => setLimitDraft(event.target.value)}/><button className="intelligence-secondary" onClick={() => void saveUsageLimit()}>Atualizar</button></div>}</article>
      </section>
      <div className="intelligence-layout">
        <aside className="intelligence-card intelligence-agent-list"><div className="intelligence-section-title"><div><h2>Agentes</h2><p>Separados por empresa</p></div>{isManager && <button className="intelligence-secondary" onClick={addAgent}>+ Criar</button>}</div>
          {agents.map((agent) => <button key={agent.id || agent.slug} className={`intelligence-agent-choice ${selected?.id === agent.id && agent.id ? "selected" : ""}`} onClick={() => setSelected(agent)}><span className="intelligence-avatar">{agent.name.slice(0, 1)}</span><span><b>{agent.name}</b><small>{agent.specialty || "Agente personalizado"}</small></span><i>{agent.agent_type === "official" ? "OFICIAL" : "CUSTOM"}</i></button>)}
          {!agents.length && <p className="intelligence-muted">Nenhum agente disponível. Peça ao administrador para aplicar a migração de testes.</p>}
        </aside>
        <div className="intelligence-main-column">
          {selected && <section className="intelligence-card"><div className="intelligence-section-title"><div><h2>Configuração do agente</h2><p>{selected.agent_type === "official" ? "Agente oficial VENDEON" : "Personalize instruções, objetivo e atendimento"}</p></div><span className="intelligence-disabled-pill">Execução bloqueada</span></div>
            <div className="intelligence-form-grid">
              <label>Nome<input disabled={!isManager} maxLength={60} value={selected.name} onChange={(e) => updateAgent({ name: e.target.value })}/></label>
              <label>Identificador<input disabled={!isManager || selected.agent_type === "official"} maxLength={60} value={selected.slug} onChange={(e) => updateAgent({ slug: e.target.value })}/></label>
              <label>Especialidade<input disabled={!isManager} maxLength={180} value={selected.specialty} onChange={(e) => updateAgent({ specialty: e.target.value })}/></label>
              <label>Tom de voz<select disabled={!isManager} value={selected.voice_tone} onChange={(e) => updateAgent({ voice_tone: e.target.value })}><option>profissional</option><option>acolhedor</option><option>objetivo</option><option>consultivo</option><option>informal</option></select></label>
              <label className="intelligence-full">Personalidade<textarea disabled={!isManager} maxLength={1200} rows={2} value={selected.personality} onChange={(e) => updateAgent({ personality: e.target.value })} placeholder="Como o agente se comunica e se comporta"/></label>
              <label className="intelligence-full">Objetivo comercial<textarea disabled={!isManager} maxLength={1200} rows={2} value={selected.objective} onChange={(e) => updateAgent({ objective: e.target.value })}/></label>
              <label className="intelligence-full">Instruções personalizadas<textarea disabled={!isManager} maxLength={6000} rows={4} value={selected.instructions} onChange={(e) => updateAgent({ instructions: e.target.value })} placeholder="As instruções são contexto auxiliar; não podem sobrescrever regras de segurança."/></label>
              <label className="intelligence-full">Regras de comportamento<textarea disabled={!isManager} maxLength={1000} rows={2} value={selected.behavior_rules.join("\n")} onChange={(e) => updateAgent({ behavior_rules: e.target.value.split("\n").map((rule) => rule.trim()).filter(Boolean).slice(0, 20) })}/></label>
              <label>Mensagem de saudação<input disabled={!isManager} maxLength={350} value={selected.greeting} onChange={(e) => updateAgent({ greeting: e.target.value })}/></label>
              <label>Mensagem de transferência<input disabled={!isManager} maxLength={350} value={selected.handoff_message} onChange={(e) => updateAgent({ handoff_message: e.target.value })}/></label>
              <label className="intelligence-full">Quando transferir para atendimento humano<textarea disabled={!isManager} maxLength={1000} rows={2} value={selected.handoff_rules} onChange={(e) => updateAgent({ handoff_rules: e.target.value })}/></label>
            </div>
            <div className="intelligence-hours"><b>Horário de atendimento</b><span>Fuso horário: America/São_Paulo</span><div>{WEEKDAYS.map((day) => <label key={day.id}><input type="checkbox" disabled={!isManager} checked={selected.business_hours.days.includes(day.id)} onChange={(e) => updateAgent({ business_hours: { ...selected.business_hours, days: e.target.checked ? [...selected.business_hours.days, day.id] : selected.business_hours.days.filter((value) => value !== day.id) } })}/>{day.label}</label>)}<input aria-label="Início do atendimento" type="time" disabled={!isManager} value={selected.business_hours.start} onChange={(e) => updateAgent({ business_hours: { ...selected.business_hours, start: e.target.value } })}/><input aria-label="Fim do atendimento" type="time" disabled={!isManager} value={selected.business_hours.end} onChange={(e) => updateAgent({ business_hours: { ...selected.business_hours, end: e.target.value } })}/></div></div>
            {isManager && <div className="intelligence-actions"><button className="intelligence-primary" disabled={saving} onClick={() => void saveAgent()}>{saving ? "Salvando…" : "Salvar agente"}</button>{selected.id && selected.agent_type === "custom" && <button className="intelligence-danger" onClick={() => void deleteAgent()}>Excluir agente</button>}</div>}
          </section>}
          <section className="intelligence-card"><div className="intelligence-section-title"><div><h2>Simulador seguro</h2><p>Resposta local baseada em dados autorizados; nenhuma chamada à OpenAI.</p></div><span className="intelligence-disabled-pill">Sem mensagens reais</span></div><div className="intelligence-sim-input"><textarea rows={3} maxLength={4000} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex.: Qual é o preço do produto X?"/><button className="intelligence-primary" disabled={saving || !selected?.id} onClick={() => void simulate()}>{saving ? "Simulando…" : "Simular resposta"}</button></div>{response && <div className="intelligence-response"><div><b>Resposta simulada</b><span>{response.handoff ? "Transferência humana indicada" : `Intenção: ${response.intent}`}</span></div><p>{response.answer}</p><small>{response.usage.inputTokens + response.usage.outputTokens} tokens estimados · custo de provedor: R$ 0,00 (nenhuma chamada real)</small></div>}</section>
        </div>
      </div>
      <section className="intelligence-card intelligence-knowledge"><div className="intelligence-section-title"><div><h2>Base de conhecimento</h2><p>Informações autorizadas são isoladas por empresa.</p></div><label className="intelligence-upload">Importar PDF ou TXT<input type="file" accept="application/pdf,.pdf,text/plain,.txt" disabled={!isManager || saving} onChange={(event) => void importDocument(event)}/></label></div>
        {isManager && <div className="intelligence-knowledge-form"><label>Tipo<select value={entryType} onChange={(e) => setEntryType(e.target.value)}><option value="company">Empresa</option><option value="faq">Pergunta frequente</option><option value="policy">Política comercial</option><option value="service">Produto ou serviço</option></select></label><label>Título<input maxLength={200} value={entryTitle} onChange={(e) => setEntryTitle(e.target.value)} placeholder="Ex.: Prazo de entrega"/></label><label className="intelligence-full">Informação<textarea rows={4} maxLength={50000} value={entryContent} onChange={(e) => setEntryContent(e.target.value)} placeholder="Use apenas informações confirmadas e autorizadas pela empresa."/></label><button className="intelligence-primary" disabled={saving || !entryTitle.trim() || !entryContent.trim()} onClick={() => void saveKnowledge()}>Adicionar à base</button></div>}
        <div className="intelligence-knowledge-list">{knowledge.map((item) => <article key={item.id}><div><span>{item.entry_type.toUpperCase()}</span><b>{item.title}</b>{item.source_name && <small>{item.source_name}</small>}<p>{item.content.slice(0, 320)}{item.content.length > 320 ? "…" : ""}</p></div>{isManager && <button className="intelligence-danger" onClick={() => void deleteKnowledge(item.id)}>Remover</button>}</article>)}{!knowledge.length && <p className="intelligence-muted">Adicione informações da empresa, FAQs, políticas e documentos para habilitar consultas autorizadas.</p>}</div>
      </section>
    </>}
  </main>;
}

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";
import "./styles.css";

type Row = Record<string, unknown>;
type FormState = Record<string, string>;
type Payload = { metrics: Record<string, number>; datasets: Record<string, { data: Row[]; available: boolean; reason?: string }>; sources: { revenue: string; simulatedBilling: boolean } };
const sections = [
  ["overview", "Visão geral", "⌂"], ["companies", "Empresas", "▦"], ["subscriptions", "Clientes e assinaturas", "◉"],
  ["revenue", "Faturamento e lucro", "$"], ["expenses", "Despesas", "↗"], ["growth", "Crescimento e cancelamentos", "⌁"],
  ["plans", "Planos", "▤"], ["ai", "Uso e custos de IA", "✳"], ["whatsapp", "Integrações WhatsApp", "◌"],
  ["affiliates", "Afiliados e comissões", "♧"], ["support", "Suporte administrativo", "✉"], ["notifications", "Notificações", "◈"],
  ["admins", "Administradores", "♙"], ["audit", "Auditoria e segurança", "◎"], ["settings", "Configurações", "⚙"],
] as const;

const datasets: Record<string, string> = {
  companies: "organizations", subscriptions: "subscriptions", revenue: "billing_payments", expenses: "admin_expenses",
  plans: "admin_plans", ai: "admin_ai_usage", whatsapp: "admin_whatsapp_status", affiliates: "admin_affiliates",
  support: "admin_support_tickets", notifications: "admin_notifications", admins: "admin_users", audit: "admin_audit_logs", settings: "admin_platform_settings",
};
const columns: Record<string, string[]> = {
  companies: ["name", "created_at", "whatsapp_phone_number_id"], subscriptions: ["organization_id", "plan", "amount", "status", "billing_mode", "created_at"],
  revenue: ["organization_id", "amount", "status", "paid_at", "created_at"], expenses: ["description", "category", "amount", "expense_date"],
  plans: ["name", "monthly_price", "active", "description"], ai: ["provider", "model", "request_count", "cost", "period_start"],
  whatsapp: ["organization_id", "status", "last_checked_at", "issue"], affiliates: ["name", "email", "commission_percent", "status"], commissions: ["affiliate_id", "organization_id", "amount", "status", "period_start"],
  support: ["subject", "email", "status", "created_at"], notifications: ["title", "audience", "created_at"],
  admins: ["email", "role", "status", "created_at"], audit: ["actor_id", "action", "created_at"], settings: ["key", "value", "updated_at"],
};
const brl = (value: unknown) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value ?? 0));
const display = (value: unknown) => value == null || value === "" ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);

export default function AdminPanel() {
  const [active, setActive] = useState("overview");
  const [payload, setPayload] = useState<Payload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState<FormState>({ description: "", category: "Operação", amount: "", date: "", name: "", email: "", title: "", detail: "", monthly_price: "", commission_percent: "10" });

  const load = useCallback(async () => {
    setLoading(true); setError(""); setPayload(null);
    const client = getSupabaseBrowserClient();
    const { data } = client ? await client.auth.getSession() : { data: { session: null } };
    const token = data.session?.access_token;
    if (!token) { setError("Entre na sua conta VENDEON AI para verificar sua autorização de proprietário."); setLoading(false); return; }
    const response = await fetch("/api/admin/overview", { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) setError(result.error ?? "Não foi possível acessar o painel.");
    else setPayload(result as Payload);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange(() => { void load(); });
    return () => data.subscription.unsubscribe();
  }, [load]);

  const send = async (action: string, body: Record<string, unknown>) => {
    const client = getSupabaseBrowserClient();
    const { data } = client ? await client.auth.getSession() : { data: { session: null } };
    if (!data.session?.access_token) { setMessage("Sua sessão expirou. Entre novamente."); return; }
    setBusy(true); setMessage("");
    const response = await fetch("/api/admin/actions", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify({ action, ...body }) });
    const result = await response.json().catch(() => ({}));
    setBusy(false); setMessage(response.ok ? "Alteração registrada." : result.error ?? "Não foi possível concluir a alteração.");
    if (response.ok) { await load(); setForm({ description: "", category: "Operação", amount: "", date: "", name: "", email: "", title: "", detail: "", monthly_price: "", commission_percent: "10" }); }
  };

  const metrics = payload?.metrics ?? {};
  const activeName = sections.find(([id]) => id === active)?.[1] ?? "Visão geral";
  const data = useMemo(() => payload?.datasets[ datasets[active] ?? ""]?.data ?? [], [active, payload]);
  const unavailable = active !== "overview" && payload?.datasets[datasets[active] ?? ""]?.available === false;
  const cardData = [
    ["Empresas cadastradas", metrics.companies ?? 0, "Base real do Supabase"], ["Assinaturas ativas", metrics.activeSubscriptions ?? 0, "Inclui status de simulação"],
    ["Receita no mês", brl(metrics.revenueMonth), payload?.sources.revenue ?? "Sem pagamentos confirmados"], ["Lucro no mês", brl(metrics.profitMonth), "Receita confirmada menos despesas cadastradas"],
  ];
  const colList = columns[active] ?? [];

  return <main className="admin-shell">
    <aside className="admin-sidebar">
      <div className="admin-brand"><span className="admin-mark">V</span><span><b>VENDEON</b><small>ADMINISTRAÇÃO</small></span></div>
      <div className="admin-owner"><span className="owner-dot"/> Acesso do proprietário</div>
      <nav aria-label="Administração">
        {sections.map(([id, label, icon]) => <button key={id} className={`admin-nav ${active === id ? "selected" : ""}`} onClick={() => setActive(id)}><span>{icon}</span>{label}</button>)}
      </nav>
      <div className="admin-sidebar-foot">Ambiente de testes<br/><strong>VENDEON AI</strong></div>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><div><span className="eyebrow">PAINEL ADMINISTRATIVO</span><h1>{activeName}</h1></div><div className="top-actions"><span className="safe-badge">● Testes</span><button className="refresh" onClick={() => void load()} aria-label="Atualizar dados">↻</button></div></header>
      {error && <div className="admin-alert" role="alert"><strong>Acesso não autorizado ou configuração pendente</strong><p>{error}</p><button onClick={() => void load()}>Tentar novamente</button></div>}
      {loading && <div className="admin-loading">Verificando autorização e carregando dados reais…</div>}
      {!loading && !payload && error && <>
        {active === "overview" ? <>
          <div className="welcome"><div><span className="eyebrow">PRÉVIA DO PAINEL</span><h2>Estrutura pronta para validar.</h2><p>Os indicadores aparecerão depois da conexão segura com o Supabase.</p></div><span className="live-indicator">● Sem dados carregados</span></div>
          <div className="metric-grid">{["Empresas cadastradas", "Assinaturas", "Receita no mês", "Lucro no mês"].map((label) => <article className="metric-card" key={label}><span>{label}</span><strong>—</strong><small>Aguardando conexão de dados</small></article>)}</div>
          <div className="admin-columns"><section className="data-card"><h3>Gestão da plataforma</h3><p className="empty-note">Empresas, clientes, pagamentos, despesas, planos, afiliados, suporte e auditoria serão carregados somente após a autorização do servidor.</p></section><section className="data-card"><h3>Integrações e segurança</h3><p className="empty-note">Monitoramento de IA e WhatsApp precisa de fontes reais configuradas. Nenhum valor de exemplo está sendo usado.</p></section></div>
        </> : <section className="data-card unavailable-card"><span className="eyebrow">MÓDULO ADMINISTRATIVO</span><h2>{activeName}</h2><p>O módulo está preparado para exibir e gravar registros reais. A autorização e a conexão do servidor precisam estar prontas para liberar os dados.</p></section>}
      </>}
      {!loading && payload && <>
        {active === "overview" ? <>
          <div className="welcome"><div><span className="eyebrow">CENTRAL DA PLATAFORMA</span><h2>Visão clara do negócio.</h2><p>Indicadores calculados a partir dos dados disponíveis no banco de testes.</p></div><span className="live-indicator">● Dados do ambiente de testes</span></div>
          <div className="metric-grid">{cardData.map(([label, value, note]) => <article className="metric-card" key={String(label)}><span>{label}</span><strong>{value}</strong><small>{note}</small></article>)}</div>
          <div className="metric-grid secondary-grid"><article className="metric-card"><span>Clientes cadastrados</span><strong>{metrics.customers ?? 0}</strong><small>Registros reais na tabela de clientes</small></article><article className="metric-card"><span>Crescimento no mês</span><strong>+{metrics.growth ?? 0}</strong><small>Novas empresas cadastradas</small></article><article className="metric-card"><span>Cancelamentos</span><strong>{metrics.cancellations ?? 0}</strong><small>Registros de assinatura cancelados</small></article><article className="metric-card"><span>Uso da IA</span><strong>{metrics.aiRequests ?? 0}</strong><small>{brl(metrics.aiCost)} de custo registrado</small></article></div>
          <div className="admin-columns"><section className="data-card"><div className="section-heading"><div><h3>Empresas recentes</h3><p>Organizações cadastradas no Supabase</p></div><button onClick={() => setActive("companies")}>Ver empresas →</button></div><Table rows={payload.datasets.organizations?.data.slice(0, 6) ?? []} fields={["name", "created_at"]}/></section><section className="data-card"><div className="section-heading"><div><h3>Integrações WhatsApp</h3><p>Status reportado pela configuração administrativa</p></div><button onClick={() => setActive("whatsapp")}>Monitorar →</button></div><p className="empty-note">{metrics.whatsappTotal ? `${metrics.whatsappConnected} de ${metrics.whatsappTotal} integrações conectadas.` : "Status operacional detalhado indisponível até configurar os registros de monitoramento."}</p></section></div>
          <p className="admin-footnote">Faturamento considera apenas pagamentos marcados como confirmados. Assinaturas simuladas não são cobranças. Valores sem registros aparecem como zero.</p>
        </> : <>
          {unavailable && <div className="admin-alert muted"><strong>Funcionalidade ainda indisponível</strong><p>Os registros reais deste módulo exigem a migração administrativa preparada nesta branch, backup restaurável verificado e autorização para aplicá-la.</p></div>}
          {active === "revenue" && <div className="metric-grid"><article className="metric-card"><span>Receita mensal confirmada</span><strong>{brl(metrics.revenueMonth)}</strong><small>Pagamentos confirmados neste mês</small></article><article className="metric-card"><span>Receita anual confirmada</span><strong>{brl(metrics.revenueYear)}</strong><small>Pagamentos confirmados neste ano</small></article><article className="metric-card"><span>Despesas no mês</span><strong>{brl(metrics.expensesMonth)}</strong><small>Despesas registradas</small></article><article className="metric-card"><span>Lucro no ano</span><strong>{brl((metrics.revenueYear ?? 0) - (metrics.expensesYear ?? 0))}</strong><small>Receita confirmada menos despesas</small></article></div>}
          {active === "growth" && <div className="metric-grid"><article className="metric-card"><span>Novas empresas este mês</span><strong>{metrics.growth ?? 0}</strong><small>Calculado pelo cadastro</small></article><article className="metric-card"><span>Cancelamentos</span><strong>{metrics.cancellations ?? 0}</strong><small>Na base financeira e simulada</small></article><article className="metric-card"><span>Assinaturas ativas</span><strong>{metrics.activeSubscriptions ?? 0}</strong><small>Inclui simulações identificadas</small></article></div>}
          {active === "ai" && <div className="status-note"><b>Execução da IA permanece desligada.</b> Custos e uso aparecem somente se houver registros administrativos de telemetria. Nenhuma estimativa é exibida como dado real.</div>}
          {active === "whatsapp" && <div className="status-note"><b>Mensagens reais não são enviadas por este painel.</b> O status de integração exige coleta de monitoramento configurada. Sem esse registro, a conexão é mostrada como indisponível.</div>}
          {active === "companies" && <div className="status-note"><b>Consulta em modo seguro.</b> Suspender ou excluir empresas ainda não está habilitado; isso exigiria enforcement da situação em todos os fluxos da plataforma.</div>}
          {active === "subscriptions" && <div className="status-note"><b>Assinaturas e cobranças são somente leitura.</b> Cancelamento administrativo não chama o Asaas, e simulações são diferenciadas de pagamentos reais.</div>}
          {active === "plans" && <div className="status-note"><b>Catálogo administrativo isolado.</b> Alterações gravadas aqui ainda não atualizam as opções exibidas no checkout.</div>}
          {active === "support" && <SupportQueue rows={data} send={send} busy={busy}/>}
          <ActionForm active={active} form={form} setForm={setForm} send={send} busy={busy} unavailable={unavailable ?? false}/>
          <section className="data-card table-card"><div className="section-heading"><div><h3>{activeName}</h3><p>{unavailable ? "Schema não instalado; nenhum dado fictício é mostrado." : `${data.length} registro(s) carregados do banco.`}</p></div><button onClick={() => void load()}>Atualizar</button></div><Table rows={data} fields={colList} unavailable={unavailable ?? false}/></section>
          {active === "subscriptions" && <section className="data-card table-card"><div className="section-heading"><div><h3>Clientes cadastrados pelas empresas</h3><p>Registros reais na tabela de clientes</p></div></div><Table rows={payload.datasets.customers?.data ?? []} fields={["organization_id", "name", "email", "phone", "created_at"]} unavailable={payload.datasets.customers?.available === false}/></section>}
          {active === "affiliates" && <section className="data-card table-card"><div className="section-heading"><div><h3>Comissões registradas</h3><p>Comissões com status e valor armazenados no banco</p></div></div><Table rows={payload.datasets.admin_commissions?.data ?? []} fields={columns.commissions}/></section>}
          {active === "notifications" && <p className="admin-footnote">As notificações são gravadas na central administrativa. O envio para usuários finais ainda não está integrado.</p>}
          {active === "admins" && <p className="admin-footnote">O formulário registra solicitações, mas não concede acesso. A autorização efetiva continua restrita à lista VENDEON_ADMIN_USER_IDS no ambiente de servidor.</p>}
          {message && <p className="form-message" role="status">{message}</p>}
        </>}
      </>}
    </section>
  </main>;
}

function Table({ rows, fields, unavailable = false }: { rows: Row[]; fields: string[]; unavailable?: boolean }) {
  if (unavailable) return <div className="empty-state">Sem schema administrativo instalado.</div>;
  if (!rows.length) return <div className="empty-state">Nenhum registro disponível.</div>;
  return <div className="table-scroll"><table><thead><tr>{fields.map((field) => <th key={field}>{field.replaceAll("_", " ")}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={String(row.id ?? row.key ?? i)}>{fields.map((field) => <td key={field}>{field.includes("amount") || field.includes("price") || field === "cost" ? brl(row[field]) : display(row[field])}</td>)}</tr>)}</tbody></table></div>;
}

function SupportQueue({ rows, send, busy }: { rows: Row[]; send: (action: string, body: Record<string, unknown>) => Promise<void>; busy: boolean }) {
  if (!rows.length) return null;
  return <section className="support-queue">{rows.map((row, index) => <form className="data-card support-item" key={String(row.id ?? index)} onSubmit={(event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void send("ticket.update", { id: row.id, status: fields.get("status"), reply: fields.get("reply") });
  }}><div><b>{display(row.subject)}</b><small>{display(row.email)} · {display(row.created_at)}</small><p>{display(row.message)}</p></div><div className="support-fields"><label>Status<select name="status" defaultValue={String(row.status ?? "open")}><option value="open">Aberto</option><option value="in_progress">Em andamento</option><option value="resolved">Resolvido</option><option value="closed">Fechado</option></select></label><label>Resposta administrativa<textarea name="reply" defaultValue={String(row.admin_reply ?? "")} maxLength={2000}/></label><button className="primary-button" disabled={busy}>Salvar chamado</button></div></form>)}</section>;
}

function ActionForm({ active, form, setForm, send, busy, unavailable }: { active: string; form: Record<string, string>; setForm: (value: (old: Record<string, string>) => Record<string, string>) => void; send: (action: string, body: Record<string, unknown>) => Promise<void>; busy: boolean; unavailable: boolean }) {
  const field = (name: string, label: string, type = "text") => <label>{label}<input type={type} value={form[name] ?? ""} onChange={(event) => setForm((old) => ({ ...old, [name]: event.target.value }))}/></label>;
  const submit = (event: React.FormEvent) => { event.preventDefault(); if (active === "expenses") void send("expense.create", { description: form.description, category: form.category, amount: Number(form.amount), date: form.date }); if (active === "plans") void send("plan.save", { name: form.name, monthly_price: Number(form.monthly_price), description: form.detail }); if (active === "affiliates") void send("affiliate.create", { name: form.name, email: form.email, commission_percent: Number(form.commission_percent) }); if (active === "notifications") void send("notification.create", { title: form.title, message: form.detail }); if (active === "admins") void send("admin.request", { email: form.email }); if (active === "settings") void send("settings.save", { key: form.name, value: form.detail }); };
  const enabled = ["expenses", "plans", "affiliates", "notifications", "admins", "settings"].includes(active);
  if (!enabled) return null;
  return <form className="data-card action-form" onSubmit={submit}><div className="section-heading"><div><h3>{active === "admins" ? "Solicitar acesso administrativo" : `Adicionar ${activeNameFor(active)}`}</h3><p>{active === "admins" ? "A inclusão no servidor também exige adicionar o ID do usuário à variável VENDEON_ADMIN_USER_IDS." : "A alteração será gravada na base do ambiente de testes."}</p></div></div><div className="form-grid">
    {active === "expenses" && <>{field("description", "Descrição")}{field("category", "Categoria")}{field("amount", "Valor em R$", "number")}{field("date", "Data", "date")}</>}
    {active === "plans" && <>{field("name", "Nome do plano")}{field("monthly_price", "Preço mensal em R$", "number")}{field("detail", "Descrição")}</>}
    {active === "affiliates" && <>{field("name", "Nome")}{field("email", "E-mail", "email")}{field("commission_percent", "Comissão (%)", "number")}</>}
    {active === "notifications" && <>{field("title", "Título")}{field("detail", "Mensagem")}</>}
    {active === "admins" && field("email", "E-mail", "email")}
    {active === "settings" && <>{field("name", "Chave")}{field("detail", "Valor de configuração")}</>}
    </div><button className="primary-button" disabled={busy || unavailable}>{busy ? "Salvando…" : active === "admins" ? "Registrar solicitação" : "Salvar"}</button>{unavailable && <small>Disponível após migração aprovada.</small>}</form>;
}
function activeNameFor(id: string) { return sections.find(([key]) => key === id)?.[1].toLowerCase() ?? "registro"; }

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "../lib/supabase-browser";
import "./styles.css";

type Row = Record<string, unknown>;
type FormState = Record<string, string>;
type Payload = { metrics: Record<string, number | null>; datasets: Record<string, { data: Row[]; available: boolean; reason?: string }>; sources: { revenue: string; simulatedBilling: boolean; aiCost: string; whatsappCost: string; externalNotifications: boolean } };
const sections = [
  ["overview", "Visão geral", "⌂"], ["companies", "Empresas", "▦"], ["subscriptions", "Clientes e assinaturas", "◉"],
  ["revenue", "Faturamento e lucro", "$"], ["expenses", "Despesas", "↗"], ["growth", "Crescimento e cancelamentos", "⌁"],
  ["plans", "Planos", "▤"], ["ai", "Uso e custos de IA", "✳"], ["whatsapp", "Integrações WhatsApp", "◌"],
  ["affiliates", "Afiliados e comissões", "♧"], ["support", "Suporte administrativo", "✉"], ["notifications", "Notificações", "◈"],
  ["admins", "Administradores", "♙"], ["audit", "Auditoria e segurança", "◎"], ["settings", "Configurações", "⚙"],
] as const;

const datasets: Record<string, string> = {
  companies: "organizations", subscriptions: "subscriptions", revenue: "billing_payments", expenses: "admin_expenses",
  plans: "admin_plans", ai: "intelligence_usage_events", whatsapp: "whatsapp_accounts", affiliates: "admin_affiliates",
  support: "admin_support_tickets", notifications: "admin_notifications", externalNotifications: "admin_notification_outbox", admins: "admin_users", audit: "admin_audit_logs", settings: "admin_platform_settings",
};
const columns: Record<string, string[]> = {
  companies: ["name", "admin_status", "created_at"], subscriptions: ["organization_id", "plan", "amount", "status", "billing_mode", "created_at"],
  revenue: ["organization_id", "amount", "status", "paid_at", "created_at"], expenses: ["description", "category", "amount", "expense_date"],
  plans: ["name", "monthly_price", "active", "description"], ai: ["organization_id", "mode", "provider", "model", "input_tokens", "output_tokens", "estimated_cost_usd", "blocked", "created_at"],
  whatsapp: ["organization_id", "display_phone_number", "connection_status", "api_version", "last_health_check_at", "last_error_code"], affiliates: ["name", "email", "commission_percent", "status"], commissions: ["payment_id", "payment_amount", "commission_percent", "amount", "status", "period_start"], externalNotifications: ["organization_id", "channel", "title", "delivery_status", "created_at"],
  support: ["subject", "email", "status", "created_at"], notifications: ["title", "audience", "read", "created_at"],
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
  const [form, setForm] = useState<FormState>({ description: "", category: "Operação", amount: "", date: "", name: "", email: "", title: "", detail: "", monthly_price: "", plan_code: "Inicial", plan_active: "true", commission_percent: "10", affiliate_id: "", organization_id: "", period_start: "", payment_id: "", channel: "email", admin_role: "support" });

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

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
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
    if (response.ok) { await load(); setForm({ description: "", category: "Operação", amount: "", date: "", name: "", email: "", title: "", detail: "", monthly_price: "", plan_code: "Inicial", plan_active: "true", commission_percent: "10", affiliate_id: "", organization_id: "", period_start: "", payment_id: "", channel: "email", admin_role: "support" }); }
  };

  const metrics = payload?.metrics ?? {};
  const activeName = sections.find(([id]) => id === active)?.[1] ?? "Visão geral";
  const data = useMemo(() => payload?.datasets[ datasets[active] ?? ""]?.data ?? [], [active, payload]);
  const unavailable = active !== "overview" && payload?.datasets[datasets[active] ?? ""]?.available === false;
  const cardData = [
    ["Empresas cadastradas", metrics.companies ?? "—", "Base real do Supabase"], ["Assinaturas ativas", metrics.activeSubscriptions ?? "—", "Inclui status de simulação"],
    ["Receita no mês", metrics.revenueMonth == null ? "—" : brl(metrics.revenueMonth), payload?.sources.revenue ?? "Sem pagamentos confirmados"], ["Lucro no mês", metrics.profitMonth == null ? "—" : brl(metrics.profitMonth), "Receita confirmada menos despesas cadastradas"],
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
          <div className="metric-grid secondary-grid"><article className="metric-card"><span>Clientes cadastrados</span><strong>{metrics.customers ?? "—"}</strong><small>Registros reais na tabela de clientes</small></article><article className="metric-card"><span>Crescimento no mês</span><strong>{metrics.growth == null ? "—" : `+${metrics.growth}`}</strong><small>Novas empresas cadastradas</small></article><article className="metric-card"><span>Cancelamentos</span><strong>{metrics.cancellations ?? "—"}</strong><small>Registros de assinatura cancelados</small></article><article className="metric-card"><span>Uso da IA</span><strong>{metrics.aiRequests ?? "—"}</strong><small>{metrics.aiEstimatedCostUsd == null ? "Custo estimado indisponível" : `US$ ${metrics.aiEstimatedCostUsd.toFixed(4)} estimados`}</small></article></div>
          <div className="admin-columns"><section className="data-card"><div className="section-heading"><div><h3>Empresas recentes</h3><p>Organizações cadastradas no Supabase</p></div><button onClick={() => setActive("companies")}>Ver empresas →</button></div><Table rows={payload.datasets.organizations?.data.slice(0, 6) ?? []} fields={["name", "admin_status", "created_at"]}/></section><section className="data-card"><div className="section-heading"><div><h3>Integrações WhatsApp</h3><p>Saúde informada pelo banco do Work 4</p></div><button onClick={() => setActive("whatsapp")}>Monitorar →</button></div><p className="empty-note">{metrics.whatsappTotal == null ? "Fonte de saúde indisponível até aplicar a migração da integração." : `${metrics.whatsappConnected} de ${metrics.whatsappTotal} integrações conectadas.`}</p></section></div>
          <p className="admin-footnote">Faturamento considera pagamentos confirmados no Sandbox. Simulações não são cobranças. “—” indica que a fonte ainda não está disponível.</p>
        </> : <>
          {unavailable && <div className="admin-alert muted"><strong>Funcionalidade ainda indisponível</strong><p>Confira a conexão, as permissões e o limite de registros.</p></div>}
          {active === "revenue" && <div className="metric-grid"><article className="metric-card"><span>Receita mensal confirmada</span><strong>{metrics.revenueMonth == null ? "—" : brl(metrics.revenueMonth)}</strong><small>Pagamentos confirmados neste mês</small></article><article className="metric-card"><span>Receita anual confirmada</span><strong>{metrics.revenueYear == null ? "—" : brl(metrics.revenueYear)}</strong><small>Pagamentos confirmados neste ano</small></article><article className="metric-card"><span>Despesas no mês</span><strong>{metrics.expensesMonth == null ? "—" : brl(metrics.expensesMonth)}</strong><small>Despesas registradas</small></article><article className="metric-card"><span>Lucro no ano</span><strong>{metrics.profitYear == null ? "—" : brl(metrics.profitYear)}</strong><small>Receita confirmada menos despesas</small></article></div>}
          {active === "growth" && <div className="metric-grid"><article className="metric-card"><span>Novas empresas este mês</span><strong>{metrics.growth ?? 0}</strong><small>Calculado pelo cadastro</small></article><article className="metric-card"><span>Cancelamentos</span><strong>{metrics.cancellations ?? 0}</strong><small>Na base financeira e simulada</small></article><article className="metric-card"><span>Assinaturas ativas</span><strong>{metrics.activeSubscriptions ?? 0}</strong><small>Inclui simulações identificadas</small></article></div>}
          {active === "ai" && <div className="status-note"><b>Execução da IA permanece desligada.</b> O Work 5 registra uso e custo estimado em USD; isso não é uma fatura do provedor. As simulações são separadas de chamadas reais.</div>}
          {active === "whatsapp" && <div className="status-note"><b>Nenhuma mensagem é enviada por este painel.</b> Conexões e saúde vêm da tabela do Work 4. Tokens e segredos da Meta não são consultados; custo aparece somente quando gravado pela integração.</div>}
          {active === "companies" && <div className="status-note"><b>Suspensão é reversível e auditada.</b> Não exclui dados. A aplicação da migração administrativa e a validação dos fluxos do Work 4 ainda são necessárias para enforcement completo nas rotas de WhatsApp.</div>}
          {active === "subscriptions" && <div className="status-note"><b>Assinaturas e cobranças são somente leitura.</b> Cancelamento administrativo não chama o Asaas, e simulações são diferenciadas de pagamentos reais.</div>}
          {active === "plans" && <div className="status-note"><b>Contrato financeiro conectado.</b> O checkout Sandbox lê o preço ativo deste catálogo; contratos já criados preservam o valor registrado.</div>}
          {active === "support" && <SupportQueue rows={data} send={send} busy={busy}/>}
          <ActionForm active={active} form={form} setForm={setForm} send={send} busy={busy} unavailable={unavailable ?? false}/>
          <section className="data-card table-card"><div className="section-heading"><div><h3>{activeName}</h3><p>{unavailable ? "Consulta indisponível ou incompleta." : `${data.length} registro(s) carregados do banco.`}</p></div><button onClick={() => void load()}>Atualizar</button></div><Table rows={data} fields={colList} unavailable={unavailable ?? false}/></section>
          {active === "subscriptions" && <section className="data-card table-card"><div className="section-heading"><div><h3>Clientes cadastrados pelas empresas</h3><p>Registros reais na tabela de clientes</p></div></div><Table rows={payload.datasets.customers?.data ?? []} fields={["organization_id", "name", "email", "phone", "created_at"]} unavailable={payload.datasets.customers?.available === false}/></section>}
          {active === "companies" && <CompanyControls rows={data} send={send} busy={busy}/>}
          {active === "notifications" && <NotificationControls rows={data} send={send} busy={busy}/>}
          {active === "affiliates" && <>
            <ActionForm active="affiliate-assignment" form={form} setForm={setForm} send={send} busy={busy} unavailable={payload.datasets.admin_affiliate_organizations?.available === false}/>
            <ActionForm active="commission-calculate" form={form} setForm={setForm} send={send} busy={busy} unavailable={payload.datasets.admin_commissions?.available === false}/>
            <CommissionHistory rows={payload.datasets.admin_commissions?.data ?? []} send={send} busy={busy} unavailable={payload.datasets.admin_commissions?.available === false}/>
          </>}
          {active === "notifications" && <>
            <p className="admin-footnote">Notificações externas ficam apenas como rascunho preparado. Não existe worker ou endpoint de envio; status preparado não significa entrega.</p>
            <ActionForm active="external-notification" form={form} setForm={setForm} send={send} busy={busy} unavailable={payload.datasets.admin_notification_outbox?.available === false}/>
            <section className="data-card table-card"><div className="section-heading"><div><h3>Rascunhos externos</h3><p>Fila inerte; nenhum e-mail ou WhatsApp foi enviado.</p></div></div><Table rows={payload.datasets.admin_notification_outbox?.data ?? []} fields={columns.externalNotifications}/></section>
          </>}
          {active === "admins" && <p className="admin-footnote">O formulário registra solicitações, mas não concede acesso. A autorização efetiva continua restrita à lista VENDEON_ADMIN_USER_IDS no ambiente de servidor.</p>}
          {message && <p className="form-message" role="status">{message}</p>}
        </>}
      </>}
    </section>
  </main>;
}

function Table({ rows, fields, unavailable = false }: { rows: Row[]; fields: string[]; unavailable?: boolean }) {
  if (unavailable) return <div className="empty-state">Consulta indisponível ou incompleta.</div>;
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

function CompanyControls({ rows, send, busy }: { rows: Row[]; send: (action: string, body: Record<string, unknown>) => Promise<void>; busy: boolean }) {
  return <section className="data-card table-card"><div className="section-heading"><div><h3>Acesso das empresas</h3><p>Qualquer alteração exige confirmação e justificativa, e fica registrada na auditoria.</p></div></div>
    {!rows.length ? <div className="empty-state">Nenhuma empresa disponível.</div> : <div className="support-queue">{rows.map((row, index) => <article className="data-card support-item" key={String(row.id ?? index)}><div><b>{display(row.name)}</b><small>{display(row.id)} · {display(row.admin_status)}</small><p>{display(row.status_reason)}</p></div><div className="support-fields"><button className="primary-button" disabled={busy || !["active", "suspended"].includes(String(row.admin_status))} onClick={() => {
      const status = row.admin_status === "suspended" ? "active" : "suspended";
      const label = status === "suspended" ? "suspender" : "reativar";
      if (!window.confirm(`Confirmar ${label} esta empresa? Os dados serão preservados.`)) return;
      const reason = window.prompt("Informe a justificativa (mínimo de 3 caracteres):")?.trim();
      if (!reason || reason.length < 3) return;
      void send("company.set-status", { organization_id: row.id, status, reason, confirmed: true });
    }}>{row.admin_status === "suspended" ? "Reativar empresa" : "Suspender empresa"}</button></div></article>)}</div>}
  </section>;
}

function NotificationControls({ rows, send, busy }: { rows: Row[]; send: (action: string, body: Record<string, unknown>) => Promise<void>; busy: boolean }) {
  return <section className="data-card table-card"><div className="section-heading"><div><h3>Central interna</h3><p>Somente administradores. E-mail, WhatsApp e outros envios externos estão desativados.</p></div></div>
    {!rows.length ? <div className="empty-state">Nenhuma notificação administrativa.</div> : <div className="support-queue">{rows.map((row, index) => <article className="data-card support-item" key={String(row.id ?? index)}><div><b>{display(row.title)}</b><small>{display(row.audience)} · {display(row.created_at)} · {row.read == null ? "Leitura indisponível" : row.read ? "Lida" : "Não lida"}</small><p>{display(row.message)}</p></div>{row.read === false && <button className="primary-button" disabled={busy} onClick={() => void send("notification.read", { id: row.id })}>Marcar como lida</button>}</article>)}</div>}
  </section>;
}


function CommissionHistory({ rows, send, busy, unavailable }: { rows: Row[]; send: (action: string, body: Record<string, unknown>) => Promise<void>; busy: boolean; unavailable: boolean }) {
  if (unavailable) return <section className="data-card table-card"><div className="empty-state">Histórico de comissões indisponível sem a migração administrativa.</div></section>;
  return <section className="data-card table-card"><div className="section-heading"><div><h3>Histórico e aprovações</h3><p>Comissões calculadas sobre pagamentos confirmados; aprovação não transfere dinheiro.</p></div></div>
    {!rows.length ? <div className="empty-state">Nenhuma comissão calculada.</div> : <div className="support-queue">{rows.map((row, index) => <article className="data-card support-item" key={String(row.id ?? index)}><div><b>{brl(row.amount)} · {display(row.status)}</b><small>Pagamento {display(row.payment_id)} · Empresa {display(row.organization_id)}</small><p>{brl(row.payment_amount)} × {display(row.commission_percent)}% · período {display(row.period_start)}</p></div>{row.status === "pending" && <button className="primary-button" disabled={busy} onClick={() => { if (window.confirm("Aprovar esta comissão? Nenhum valor será transferido.")) void send("commission.approve", { commission_id: row.id, confirmed: true }); }}>Aprovar comissão</button>}</article>)}</div>}
  </section>;
}

function ActionForm({ active, form, setForm, send, busy, unavailable }: { active: string; form: Record<string, string>; setForm: (value: (old: Record<string, string>) => Record<string, string>) => void; send: (action: string, body: Record<string, unknown>) => Promise<void>; busy: boolean; unavailable: boolean }) {
  const field = (name: string, label: string, type = "text") => <label>{label}<input type={type} value={form[name] ?? ""} onChange={(event) => setForm((old) => ({ ...old, [name]: event.target.value }))}/></label>;
  const submit = (event: React.FormEvent) => { event.preventDefault(); if (active === "expenses") void send("expense.create", { description: form.description, category: form.category, amount: Number(form.amount), date: form.date }); if (active === "plans") void send("plan.save", { id: form.plan_code, name: form.name, monthly_price: Number(form.monthly_price), active: form.plan_active !== "false", description: form.detail }); if (active === "affiliates") void send("affiliate.create", { name: form.name, email: form.email, commission_percent: Number(form.commission_percent) }); if (active === "affiliate-assignment") void send("affiliate.assign-company", { affiliate_id: form.affiliate_id, organization_id: form.organization_id }); if (active === "commission-calculate") void send("commission.calculate", { payment_id: form.payment_id }); if (active === "external-notification") void send("notification.prepare-external", { organization_id: form.organization_id, channel: form.channel, title: form.title, message: form.detail }); if (active === "notifications") void send("notification.create", { title: form.title, message: form.detail }); if (active === "support") void send("ticket.create", { email: form.email, subject: form.title, message: form.detail, organization_id: form.organization_id || null }); if (active === "admins") void send("admin.request", { email: form.email, role: form.admin_role }); if (active === "settings") void send("settings.save", { key: form.name, value: form.detail }); };
  const enabled = ["expenses", "plans", "affiliates", "affiliate-assignment", "commission-calculate", "external-notification", "notifications", "support", "admins", "settings"].includes(active);
  if (!enabled) return null;
  return <form className="data-card action-form" onSubmit={submit}><div className="section-heading"><div><h3>{active === "admins" ? "Solicitar acesso administrativo" : `Adicionar ${activeNameFor(active)}`}</h3><p>{active === "admins" ? "Registra apenas uma solicitação pendente. O acesso continua exclusivo à allowlist global do proprietário; este formulário não ativa usuários nem eleva privilégios." : "A alteração será gravada na base do ambiente de testes."}</p></div></div><div className="form-grid">
    {active === "expenses" && <>{field("description", "Descrição")}{field("category", "Categoria")}{field("amount", "Valor em R$", "number")}{field("date", "Data", "date")}</>}
    {active === "commission-calculate" && field("payment_id", "ID do pagamento confirmado")}
    {active === "affiliate-assignment" && <>{field("affiliate_id", "ID do afiliado ativo")}{field("organization_id", "ID da empresa indicada")}</>}
    {active === "external-notification" && <>{field("organization_id", "ID da empresa destinatária")}<label>Canal<select value={form.channel ?? "email"} onChange={(event) => setForm((old) => ({ ...old, channel: event.target.value }))}><option value="email">E-mail (rascunho)</option><option value="whatsapp">WhatsApp (rascunho)</option></select></label>{field("title", "Título")}{field("detail", "Mensagem")}</>}
    {active === "plans" && <><label>Código do checkout<select value={form.plan_code ?? "Inicial"} onChange={(event) => setForm((old) => ({ ...old, plan_code: event.target.value }))}><option value="Inicial">Inicial</option><option value="Profissional">Profissional</option><option value="Empresarial">Empresarial</option></select></label>{field("name", "Nome exibido")}{field("monthly_price", "Preço mensal em R$", "number")}<label>Disponibilidade<select value={form.plan_active ?? "true"} onChange={(event) => setForm((old) => ({ ...old, plan_active: event.target.value }))}><option value="true">Ativo no checkout</option><option value="false">Pausado para novas assinaturas</option></select></label>{field("detail", "Descrição")}</>}
    {active === "affiliates" && <>{field("name", "Nome")}{field("email", "E-mail", "email")}{field("commission_percent", "Comissão (%)", "number")}</>}
    {active === "commissions" && <>{field("affiliate_id", "ID do afiliado")}{field("organization_id", "ID da empresa (opcional)")}{field("amount", "Valor de comissão pendente em R$", "number")}{field("period_start", "Início do período", "date")}</>}
    {active === "notifications" && <>{field("title", "Título")}{field("detail", "Mensagem")}</>}
    {active === "support" && <>{field("email", "E-mail de contato", "email")}{field("organization_id", "ID da empresa (opcional)")}{field("title", "Assunto")}{field("detail", "Relato")}</>}
    {active === "admins" && field("email", "E-mail", "email")}
    {active === "settings" && <>{field("name", "Chave")}{field("detail", "Valor de configuração")}</>}
    </div><button className="primary-button" disabled={busy || unavailable}>{busy ? "Salvando…" : active === "admins" ? "Registrar solicitação" : "Salvar"}</button>{unavailable && <small>Disponível após migração aprovada.</small>}</form>;
}
function activeNameFor(id: string) { return sections.find(([key]) => key === id)?.[1].toLowerCase() ?? "registro"; }

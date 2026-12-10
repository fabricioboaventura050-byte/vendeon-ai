"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useActiveOrganization } from "./lib/active-organization";

type Lead = { id: string; name: string; email: string | null; phone: string | null; stage: string; interest: string | null; value: number };
type Customer = { id: string; name: string; email: string | null; phone: string | null };
type Product = { id: string; name: string; description: string | null; price: number; active: boolean };
type ChatMessage = { id: string; from: "client" | "agent"; text: string; time: string; status?: string };
type Conversation = { id: string; name: string; phone: string; preview: string; time: string; unread: number; messages: ChatMessage[] };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let supabase: SupabaseClient | null = null;
if (url && anon) supabase = createClient(url, anon);

const initialConversations: Conversation[] = [];
const navItems = [
  { id: "dashboard", label: "Visão geral", icon: "◫" },
  { id: "inbox", label: "Caixa de entrada", icon: "▤" },
  { id: "automation", label: "Automações", icon: "✧" },
  { id: "intelligence", label: "Agentes e conhecimento", icon: "✧" },
  { id: "contacts", label: "Contatos", icon: "♙" },
  { id: "knowledge", label: "Produtos e respostas", icon: "▣" },
  { id: "plans", label: "Planos", icon: "◇" },
  { id: "company-preview", label: "Minha empresa", icon: "▦" },
  { id: "companies-demo", label: "Gerenciar empresas", icon: "▥" },
  { id: "subscriptions-demo", label: "Assinaturas", icon: "▤" },
  { id: "reports-demo", label: "Relatórios", icon: "▥" },
  { id: "team-demo", label: "Funcionários", icon: "♙" },
  { id: "notifications-demo", label: "Notificações", icon: "◉" },
  { id: "settings", label: "Configurações", icon: "⚙" }
];

export default function Home() {
  const router = useRouter();
  const { organizationId, role: memberRole, organizations, loading: organizationsLoading } = useActiveOrganization();
  const activeOrganization = organizations.find(item => item.id === organizationId);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [dataOrganizationId, setDataOrganizationId] = useState("");
  const crmGeneration = useRef(0);
  const activeOrganizationRef = useRef(organizationId);
  useEffect(() => { activeOrganizationRef.current = organizationId; }, [organizationId]);
  const [whatsappPhoneId, setWhatsappPhoneId] = useState("");
  const [whatsappPhoneIdDraft, setWhatsappPhoneIdDraft] = useState("");
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadInterest, setLeadInterest] = useState("");
  const [leadValue, setLeadValue] = useState("0");
  const [leadStage, setLeadStage] = useState("Novo");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [editingCustomerId, setEditingCustomerId] = useState("");
  const [conversations, setConversations] = useState(initialConversations);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [activeChat, setActiveChat] = useState("");
  const inboxGeneration = useRef(0);
  const sendingRef = useRef(false);
  const idempotencyRef = useRef(new Map<string, string>());
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [conversationFilter, setConversationFilter] = useState<"all" | "unread">("all");
  const [productName, setProductName] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [editingProductId, setEditingProductId] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<"Inicial" | "Profissional" | "Empresarial">("Inicial");
  const [demoPrices, setDemoPrices] = useState<Record<"Inicial" | "Profissional" | "Empresarial", string>>({Inicial:"59,90",Profissional:"129,90",Empresarial:"249,90"});
  const [demoSubscriptionPreview, setDemoSubscriptionPreview] = useState(false);
  const [companyDraftName, setCompanyDraftName] = useState("");
  const [companyDraftSector, setCompanyDraftSector] = useState("Varejo");
  const [companyDraftDescription, setCompanyDraftDescription] = useState("");
  const [companyDraftHours, setCompanyDraftHours] = useState("");
  const [companyDraftAssistant, setCompanyDraftAssistant] = useState("Assistente virtual");
  const [companyDraftPreview, setCompanyDraftPreview] = useState(false);
  const [companyDraftColor, setCompanyDraftColor] = useState("#158653");
  const [companyDraftStyle, setCompanyDraftStyle] = useState<"classico" | "arredondado">("arredondado");
  const [companyDemoSearch, setCompanyDemoSearch] = useState("");
  const [companyDemoPlan, setCompanyDemoPlan] = useState("Todos");
  const [companyDemoStatus, setCompanyDemoStatus] = useState("Todos");
  const [subscriptionDemoFilter, setSubscriptionDemoFilter] = useState("Todas");
  const [reportsDemoPeriod, setReportsDemoPeriod] = useState<"7" | "30">("7");
  const [teamDemoRole, setTeamDemoRole] = useState<"Administrador" | "Atendente" | "Visualizador">("Atendente");
  const [teamDemoPreview, setTeamDemoPreview] = useState(false);
  const [staffDemoSearch, setStaffDemoSearch] = useState("");
  const [staffDemoRole, setStaffDemoRole] = useState("Todas");
  const [staffDemoSelected, setStaffDemoSelected] = useState<string | null>(null);
  const [noticeDemoFilter, setNoticeDemoFilter] = useState("Todas");
  const [noticeDemoRead, setNoticeDemoRead] = useState<string[]>([]);
  const [agentName, setAgentName] = useState("Assistente VENDEON");
  const [agentGreeting, setAgentGreeting] = useState("Olá! Como posso ajudar você hoje?");
  const [agentTone, setAgentTone] = useState<"profissional" | "amigavel" | "objetivo">("profissional");
  const [agentEscalation, setAgentEscalation] = useState("Quando o cliente solicitar atendimento humano ou quando preço, estoque e prazo não estiverem confirmados.");
  const [agentPreview, setAgentPreview] = useState(false);


  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) { setConversations([]); setActiveChat(""); }
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadData(orgId: string) {
    if (!supabase || !orgId) return;
    const generation = ++crmGeneration.current;
    setDataOrganizationId("");
    setLeads([]); setCustomers([]); setProducts([]);
    setWhatsappPhoneId(""); setWhatsappPhoneIdDraft("");
    const [l, c, productsResult, org] = await Promise.all([
      supabase.from("leads").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("customers").select("id, name, email, phone").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("products").select("*").eq("organization_id", orgId).order("created_at", { ascending: false }),
      supabase.from("organizations").select("whatsapp_phone_number_id").eq("id", orgId).maybeSingle()
    ]);
    if (generation !== crmGeneration.current) return;
    const configuredPhoneId = org.data?.whatsapp_phone_number_id || "";
    setWhatsappPhoneId(configuredPhoneId);
    setWhatsappPhoneIdDraft(configuredPhoneId);
    if (l.error || c.error || productsResult.error || org.error) {
      setMessage("Não foi possível carregar os dados da empresa ativa.");
      setDataOrganizationId(orgId);
      return;
    }
    setLeads((l.data || []) as Lead[]);
    setCustomers((c.data || []) as Customer[]);
    setProducts((productsResult.data || []) as Product[]);
    setDataOrganizationId(orgId);
  }
  useEffect(() => {
    let stopped = false;
    void Promise.resolve().then(() => {
      if (stopped) return;
      if (!user) {
        setLeads([]); setCustomers([]); setProducts([]); setConversations([]); setActiveChat("");
        setDataOrganizationId(""); return;
      }
      setConversations([]); setActiveChat(""); setDraft(""); idempotencyRef.current.clear();
      setSearch(""); setContactSearch(""); setEditingCustomerId(""); setEditingProductId("");
      if (!organizationId) {
        setLeads([]); setCustomers([]); setProducts([]); setDataOrganizationId(""); return;
      }
      void loadData(organizationId);
    });
    if (!user || !organizationId) return () => { stopped = true; };

    const generation = ++inboxGeneration.current;
    let running = false;
    async function refresh() {
      if (!supabase || !organizationId || stopped || running || sendingRef.current) return;
      running = true;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session || stopped) return;
        const response = await fetch(`/api/messages?organization_id=${encodeURIComponent(organizationId)}`, { cache: "no-store", headers: { Authorization: `Bearer ${session.access_token}` } });
        if (!response.ok) {
          if (!stopped && (response.status === 401 || response.status === 403)) { setConversations([]); setActiveChat(""); }
          return;
        }
        const { messages } = await response.json();
        if (!Array.isArray(messages) || stopped || generation !== inboxGeneration.current || sendingRef.current) return;
        const groups = new Map<string, Conversation>();
        const seen = new Set<string>();
        for (const msg of messages) {
          if (typeof msg?.phone_number !== "string" || typeof msg?.message_id !== "string" || seen.has(msg.message_id)) continue;
          seen.add(msg.message_id);
          const phone = msg.phone_number;
          const time = new Date(msg.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
          let chat = groups.get(phone);
          if (!chat) {
            chat = { id: phone, name: msg.contact_name || phone, phone, preview: msg.message_text || "", time, unread: 0, messages: [] };
            groups.set(phone, chat);
          }
          if (chat.name === phone && msg.contact_name) chat.name = msg.contact_name;
          chat.messages.unshift({ id: msg.message_id, from: msg.direction === "outgoing" ? "agent" : "client", text: msg.message_text || "", time, status: msg.status });
        }
        const chats = Array.from(groups.values());
        setConversations(chats);
        setActiveChat(current => groups.has(current) ? current : chats[0]?.id ?? "");
      } catch (error) { console.error("Erro ao atualizar conversas", error); }
      finally { running = false; if (!stopped) setLoadingMessages(false); }
    }
    void Promise.resolve().then(() => {
      if (stopped) return;
      setLoadingMessages(true);
      void refresh();
    });
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 5000);
    return () => { stopped = true; clearInterval(timer); };
  }, [user, organizationId]);

  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage("");
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { data: { company_name: company || "Minha empresa" } } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (mode === "signup" && !result.data.session) setMessage("Cadastro recebido! Verifique seu e-mail para confirmar a conta.");
    else setMessage("Acesso realizado.");
  }

  async function signout() {
    await supabase?.auth.signOut();
    setLeads([]); setProducts([]);
    setConversations([]); setActiveChat("");
  }

  const activeConversation = conversations.find(c => c.id === activeChat) ?? conversations[0];
  const filteredConversations = useMemo(() => conversations.filter(c =>
    (conversationFilter === "all" || c.unread > 0) &&
    `${c.name} ${c.phone} ${c.preview}`.toLowerCase().includes(search.toLowerCase())
  ), [conversations, search, conversationFilter]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const orgAtStart = organizationId;
    if (!draft.trim() || !activeConversation || sendingRef.current || !supabase || !orgAtStart) return;
    const phone = activeConversation.phone.replace(/\D/g, "");
    const text = draft.trim();
    const chatId = activeConversation.id;
    sendingRef.current = true;
    setMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setMessage("Faça login novamente para enviar mensagens.");
        return;
      }
      const idempotencyScope = `${organizationId}:${chatId}:${text}`;
      let idempotencyKey = idempotencyRef.current.get(idempotencyScope);
      if (!idempotencyKey) { idempotencyKey = crypto.randomUUID().replace(/-/g, ""); idempotencyRef.current.set(idempotencyScope, idempotencyKey); }
      if (activeOrganizationRef.current !== orgAtStart) {
        setMessage("A empresa ativa mudou. Selecione novamente a conversa antes de enviar.");
        return;
      }
      const response = await fetch("/api/send-message", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ organization_id: orgAtStart, to: phone, text, idempotency_key: idempotencyKey }),
      });
      const result = await response.json().catch(() => null);
      if (activeOrganizationRef.current !== orgAtStart) return;
      if (result?.deliveryUnknown || !result || (response.ok && result.success !== true)) {
        setMessage("Envio não confirmado. Confira a conversa antes de reenviar.");
        alert("Envio não confirmado. Confira a conversa antes de reenviar.");
        return;
      }
      if (!response.ok || result.success !== true) {
        setMessage(typeof result.error === "string" ? result.error : "Não foi possível enviar a mensagem.");
        return;
      }
      idempotencyRef.current.delete(idempotencyScope);
      const now = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      setConversations(current => current.map(c => c.id === chatId ? {
        ...c, preview: text, time: now,
        messages: [...c.messages, { id: result.messageId, from: "agent", text, time: now, status: "sent" }]
      } : c));
      setDraft(current => current.trim() === text ? "" : current);
      if (result.historySaved !== true) {
        setMessage("Mensagem aceita pela Meta, mas histórico não salvo. Não reenvie.");
        alert("Mensagem aceita pela Meta, mas histórico não salvo. Não reenvie.");
      }
    } catch {
      setMessage("Envio não confirmado. Confira a conversa antes de reenviar.");
      alert("Envio não confirmado. Confira a conversa antes de reenviar.");
    } finally {
      sendingRef.current = false;
    }
  }

  async function addCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !organizationId || !customerName.trim()) {
      setMessage("Informe o nome e aguarde o carregamento da empresa.");
      return;
    }
    const values = {
      name: customerName.trim(),
      email: customerEmail.trim() || null,
      phone: customerPhone.trim() || null
    };
    const query = editingCustomerId
      ? supabase.from("customers").update(values).eq("id", editingCustomerId).eq("organization_id", organizationId)
      : supabase.from("customers").insert({ organization_id: organizationId, ...values });
    const { data, error } = await query.select("id, name, email, phone").single();
    if (error || !data) {
      setMessage("Não foi possível cadastrar o cliente. Confira sua permissão na empresa.");
      return;
    }
    setCustomers(current => editingCustomerId
      ? current.map(customer => customer.id === editingCustomerId ? data as Customer : customer)
      : [data as Customer, ...current]);
    const wasEditing = Boolean(editingCustomerId);
    setEditingCustomerId("");
    setCustomerName(""); setCustomerEmail(""); setCustomerPhone("");
    setMessage(wasEditing ? "Cliente atualizado." : "Cliente cadastrado com sucesso.");
  }

  function editCustomer(customer: Customer) {
    setEditingCustomerId(customer.id); setCustomerName(customer.name);
    setCustomerEmail(customer.email || ""); setCustomerPhone(customer.phone || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteCustomer(customer: Customer) {
    if (!supabase || !["owner", "admin"].includes(memberRole) || !window.confirm(`Excluir o cadastro de ${customer.name}?`)) return;
    const { error } = await supabase.from("customers").delete().eq("id", customer.id).eq("organization_id", organizationId);
    if (error) { setMessage("Não foi possível excluir o cliente. Confira sua permissão."); return; }
    setCustomers(current => current.filter(item => item.id !== customer.id));
    setMessage("Cliente excluído.");
  }

  async function addLead(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !organizationId || !leadName.trim()) {
      setMessage("Informe um nome e aguarde o carregamento da empresa.");
      return;
    }
    const numericValue = Number(leadValue.replace(",", "."));
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      setMessage("Informe um valor válido para a oportunidade.");
      return;
    }
    const { data, error } = await supabase.from("leads").insert({
      organization_id: organizationId,
      name: leadName.trim(),
      email: leadEmail.trim() || null,
      phone: leadPhone.trim() || null,
      interest: leadInterest.trim() || null,
      stage: leadStage,
      value: numericValue
    }).select("*").single();
    if (error || !data) {
      setMessage("Não foi possível cadastrar o cliente. Confira sua permissão na empresa.");
      return;
    }
    setLeads(current => [data as Lead, ...current]);
    setLeadName(""); setLeadEmail(""); setLeadPhone(""); setLeadInterest("");
    setLeadValue("0"); setLeadStage("Novo");
    setMessage("Cliente cadastrado com sucesso.");
  }

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !organizationId || !productName.trim()) {
      setMessage("Informe o nome e aguarde o carregamento da empresa.");
      return;
    }
    const price = Number(productPrice.replace(",", "."));
    if (!Number.isFinite(price) || price < 0) {
      setMessage("Confira o preço do produto.");
      return;
    }
    const values = {
      name: productName.trim(),
      description: productDescription.trim() || null,
      price
    };
    const query = editingProductId
      ? supabase.from("products").update(values).eq("id", editingProductId).eq("organization_id", organizationId)
      : supabase.from("products").insert({ organization_id: organizationId, ...values, active: true });
    const { data, error } = await query.select("*").single();
    if (error || !data) {
      setMessage("Não foi possível cadastrar o produto. A função de administrador é necessária.");
      return;
    }
    setProducts(current => editingProductId
      ? current.map(product => product.id === editingProductId ? data as Product : product)
      : [data as Product, ...current]);
    const wasEditing = Boolean(editingProductId);
    setEditingProductId("");
    setProductName(""); setProductPrice(""); setProductDescription("");
    setMessage(wasEditing ? "Produto atualizado." : "Produto cadastrado com sucesso.");
  }

  function editProduct(product: Product) {
    setEditingProductId(product.id); setProductName(product.name);
    setProductPrice(String(product.price)); setProductDescription(product.description || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function toggleProduct(product: Product) {
    if (!supabase || !["owner", "admin"].includes(memberRole)) return;
    const { data, error } = await supabase.from("products").update({ active: !product.active })
      .eq("id", product.id).eq("organization_id", organizationId).select("*").single();
    if (error || !data) { setMessage("Não foi possível alterar o status do produto."); return; }
    setProducts(current => current.map(item => item.id === product.id ? data as Product : item));
    setMessage(product.active ? "Produto arquivado." : "Produto ativado.");
  }

  async function saveWhatsAppPhoneId(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !organizationId || !["owner", "admin"].includes(memberRole)) {
      setMessage("Somente proprietário ou administrador pode alterar a integração.");
      return;
    }
    const value = whatsappPhoneIdDraft.trim();
    if (value && !/^\\d{5,30}$/.test(value)) {
      setMessage("Informe somente o ID numérico do telefone comercial fornecido pela Meta.");
      return;
    }
    const { data, error } = await supabase.from("organizations")
      .update({ whatsapp_phone_number_id: value || null })
      .eq("id", organizationId)
      .select("whatsapp_phone_number_id")
      .maybeSingle();
    if (error || !data) {
      setMessage("Não foi possível salvar o ID da Meta. Confira sua permissão e tente novamente.");
      return;
    }
    const saved = data.whatsapp_phone_number_id || "";
    setWhatsappPhoneId(saved);
    setWhatsappPhoneIdDraft(saved);
    setMessage("ID do telefone salvo. A conexão ainda precisa ser validada com a Meta.");
  }

  async function changeLeadStage(leadId: string, stage: string) {
    if (!supabase) return;
    const { error } = await supabase.from("leads").update({ stage }).eq("id", leadId).eq("organization_id", organizationId);
    if (error) { setMessage("Não foi possível atualizar a etapa deste cliente."); return; }
    setLeads(current => current.map(lead => lead.id === leadId ? { ...lead, stage } : lead));
  }

  async function deleteLead(leadId: string) {
    if (!supabase || !window.confirm("Excluir este cliente e oportunidade?")) return;
    const { error } = await supabase.from("leads").delete().eq("id", leadId).eq("organization_id", organizationId);
    if (error) { setMessage("Não foi possível excluir este registro. Apenas administradores podem excluí-lo."); return; }
    setLeads(current => current.filter(lead => lead.id !== leadId));
    setMessage("Registro excluído.");
  }

  const filteredProducts = products.filter(p => `${p.name} ${p.description || ""}`.toLowerCase().includes(productSearch.toLowerCase()));
  const filteredCustomers = customers.filter(customer => `${customer.name} ${customer.email || ""} ${customer.phone || ""}`.toLowerCase().includes(contactSearch.trim().toLowerCase()));

  if (loading) return <main className="auth-screen"><div className="auth-card">Carregando VENDEON AI...</div></main>;

  if (!supabase) return <main className="auth-screen"><section className="auth-card">
    <div className="brand"><span className="brand-mark">V</span><b>VENDEON<span> AI</span></b></div>
    <h1>Vamos conectar sua plataforma</h1>
    <p>As variáveis do Supabase ainda não foram encontradas. Confira NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY na Vercel.</p>
    <a className="primary-btn" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Abrir Supabase ↗</a>
  </section></main>;

  if (!user) return <main className="auth-screen"><section className="auth-card">
    <div className="brand"><span className="brand-mark">V</span><b>VENDEON<span> AI</span></b></div>
    <div className="eyebrow">ATENDIMENTO INTELIGENTE</div>
    <h1>{mode === "signup" ? "Crie sua conta" : "Bem-vindo de volta"}</h1>
    <p className="muted">Organize suas conversas e prepare seu atendimento com inteligência artificial.</p>
    <form className="auth-form" onSubmit={authenticate}>
      {mode === "signup" && <label>Nome da empresa<input value={company} onChange={e => setCompany(e.target.value)} placeholder="Minha empresa" /></label>}
      <label>E-mail<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@empresa.com" /></label>
      <label>Senha<input type="password" minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" /></label>
      <button className="primary-btn" disabled={busy}>{busy ? "Aguarde..." : mode === "signup" ? "Criar conta" : "Entrar"}</button>
    </form>
    <button className="text-btn" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setMessage(""); }}>
      {mode === "signup" ? "Já tenho uma conta — entrar" : "Criar uma conta"}
    </button>
    {message && <p className="form-message">{message}</p>}
  </section></main>;

  if (organizationsLoading) return <main className="auth-screen"><section className="auth-card" role="status"><h1>Carregando suas empresas…</h1><p>Seus dados ficam ocultos até a empresa ativa ser validada.</p></section></main>;
  if (!organizationId) return <main className="auth-screen"><section className="auth-card"><h1>Selecione a empresa ativa</h1><p>Use o seletor no topo para escolher uma empresa antes de abrir conversas, contatos ou produtos.</p></section></main>;
  if (organizationId && dataOrganizationId !== organizationId) return <main className="auth-screen"><section className="auth-card" role="status"><h1>Carregando empresa ativa…</h1><p>Os dados da empresa anterior foram ocultados durante a troca.</p></section></main>;

  const title = navItems.find(n => n.id === tab)?.label ?? "Visão geral";
  const totalMessages = conversations.reduce((sum, conversation) => sum + conversation.messages.length, 0);
  const filteredLeads = leads.filter(lead => `${lead.name} ${lead.email || ""} ${lead.phone || ""} ${lead.stage}`.toLowerCase().includes(contactSearch.trim().toLowerCase()));
  const conversationContacts = conversations.filter(conversation => `${conversation.name} ${conversation.phone}`.toLowerCase().includes(contactSearch.trim().toLowerCase()));

  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">V</span><b>VENDEON<span> AI</span></b></div>
      <div className="workspace"><span className="workspace-dot" /><div><small>ESPAÇO DE TRABALHO</small><strong>{activeOrganization?.name || "Selecione uma empresa"}</strong></div><span className="chevron">⌄</span></div>
      <div className="nav-caption">MENU PRINCIPAL</div>
      <nav>{navItems.map(item => <button key={item.id} className={`nav-item ${tab === item.id ? "active" : ""}`} onClick={() => {
        const routes: Record<string, string> = { "company-preview": "/empresa", automation: "/agente", intelligence: "/agentes", plans: "/planos", "subscriptions-demo": "/planos", "reports-demo": "/relatorios", "team-demo": "/equipe", "notifications-demo": "/notificacoes" };
        const destination = routes[item.id];
        if (destination) router.push(destination); else setTab(item.id);
      }}><span className="nav-icon">{item.icon}</span>{item.label}{item.id === "inbox" && conversations.length > 0 && <em>{conversations.length}</em>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="connection-mini"><span className="status-dot offline" /><div><b>WhatsApp não conectado</b><small>Conecte sua conta para começar</small></div></div>
        <button className="profile" onClick={signout}><span className="avatar">{(user.email || "U").slice(0,1).toUpperCase()}</span><span><b>{user.email}</b><small>Sair da conta</small></span><span className="profile-more">⋯</span></button>
      </div>
    </aside>

    <section className="main-area">
      <header className="topbar"><div className="mobile-brand"><span className="brand-mark">V</span><b>VENDEON<span> AI</span></b></div><div className="breadcrumb">Workspace <span>/</span> <b>{title}</b></div><div className="top-actions"><span className="plan-pill">PLANO INICIAL</span><span className="avatar small-avatar">{(user.email || "U").slice(0,1).toUpperCase()}</span></div></header>

      {message && <div className="global-message">{message}<button onClick={() => setMessage("")}>×</button></div>}

      {tab === "dashboard" && <div className="standard-page dashboard-page">
        <div className="page-heading"><div><div className="eyebrow">RESUMO DO ESPAÇO DE TRABALHO</div><h1>Visão geral</h1><p>Acompanhe as informações disponíveis na sua VENDEON AI.</p></div></div>
        <div className="dashboard-metrics">
          <section className="surface-card metric-card"><span>Conversas carregadas</span><strong>{conversations.length}</strong><small>Registros agrupados por contato na caixa de entrada</small></section>
          <section className="surface-card metric-card"><span>Mensagens carregadas</span><strong>{totalMessages}</strong><small>Mensagens retornadas pela API nesta sessão</small></section>
          <section className="surface-card metric-card"><span>Clientes cadastrados</span><strong>{customers.length}</strong><small>Registros da empresa ativa</small></section>
          <section className="surface-card metric-card"><span>Produtos cadastrados</span><strong>{products.length}</strong><small>Itens disponíveis na base de produtos</small></section>
        </div>
        <div className="dashboard-panels">
          <section className="surface-card"><h2>Atendimento</h2><p>{loadingMessages ? "Carregando conversas..." : conversations.length ? "Suas conversas estão disponíveis para consulta." : "Nenhuma conversa carregada nesta sessão."}</p><button className="outline-btn dashboard-action" onClick={() => setTab("inbox")}>Abrir caixa de entrada</button></section>
          <section className="surface-card"><h2>Agente de IA</h2><p>Desativado. A ativação depende de backup restaurável e testes reais da integração WhatsApp.</p><button className="outline-btn dashboard-action" onClick={() => setTab("automation")}>Ver preparação do agente</button></section>
        </div>
        <p className="dashboard-disclaimer">Indicadores desta sessão, não relatórios de desempenho ou de mensagens entregues. A conexão real com o WhatsApp ainda não foi verificada.</p>
      </div>}

      {tab === "inbox" && <div className="inbox-page">
        <div className="page-heading"><div><div className="eyebrow">CENTRAL DE ATENDIMENTO</div><h1>Caixa de entrada</h1><p>Gerencie suas conversas em um só lugar.</p></div><button className="connect-btn" onClick={() => setTab("settings")}>＋ Conectar WhatsApp</button></div>
        <div className={`inbox-layout ${mobileChatOpen ? "mobile-chat-open" : ""}`}>
          <section className="conversation-panel">
            <div className="conversation-head"><b>Conversas</b><span className="count-pill">{conversations.length}</span><button className="subtle-icon" aria-label="Mais opções">•••</button></div>
            <div className="search-box"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar conversa..." /></div>
            <div className="filter-row"><button className={`filter ${conversationFilter === "all" ? "active-filter" : ""}`} onClick={() => setConversationFilter("all")}>Todas</button><button className={`filter ${conversationFilter === "unread" ? "active-filter" : ""}`} onClick={() => setConversationFilter("unread")}>Não lidas</button></div>
            <div className="conversation-list">{filteredConversations.map(c => <button key={c.id} className={`conversation ${activeChat === c.id ? "selected" : ""}`} onClick={() => { setActiveChat(c.id); setMobileChatOpen(true); }}>
              <span className="contact-avatar">{c.name.split(" ").map(x => x[0]).slice(0,2).join("")}</span><span className="conversation-info"><span className="conversation-line"><b>{c.name}</b><small>{c.time}</small></span><span className="conversation-line"><span>{c.preview}</span>{c.unread > 0 && <em>{c.unread}</em>}</span></span>
            </button>)}{filteredConversations.length === 0 && <div className="empty-state">Nenhuma conversa encontrada.</div>}</div>
            <div className="demo-note">Conversas carregadas pela API · conexão com WhatsApp ainda não verificada</div>
          </section>
          <section className="chat-panel">
            {activeConversation ? <>
              <div className="chat-header"><button type="button" className="mobile-back" onClick={() => setMobileChatOpen(false)} aria-label="Voltar às conversas">←</button><span className="contact-avatar">{activeConversation.name.split(" ").map(x => x[0]).slice(0,2).join("")}</span><div><b>{activeConversation.name}</b><small>{activeConversation.phone} · atendimento</small></div><button className="subtle-icon chat-menu">•••</button></div>
              <div className="chat-body"><div className="date-chip">Hoje</div>{activeConversation.messages.map(m => <div key={m.id} className={`message-row ${m.from === "agent" ? "outgoing" : "incoming"}`}><div className="chat-bubble">{m.text}<small>{m.time} {m.from === "agent" ? (m.status === "read" ? "Lida ✓✓" : m.status === "delivered" ? "Entregue ✓✓" : m.status === "failed" ? "Falhou" : m.status === "sent" ? "Enviada ✓" : "Enviando") : ""}</small></div></div>)}</div>
              <form className="composer" onSubmit={sendMessage}><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Mensagem (janela de 24 horas)" disabled={!activeConversation} /><button className="send-btn" disabled={!draft.trim() || !activeConversation} aria-label="Enviar mensagem">➤</button></form>
              <div className="demo-warning">Envio real bloqueado nesta branch de testes. Nenhuma mensagem será enviada.</div>
            </> : <div className="empty-state">Selecione uma conversa.</div>}
          </section>
          <aside className="details-panel"><div className="details-title">Atendimento com IA</div><div className="ai-card"><span className="ai-spark">✧</span><b>Agente VENDEON</b><p>Seu assistente poderá responder clientes automaticamente quando a integração estiver configurada.</p><span className="status-label"><i className="status-dot offline" /> Desativado</span><button className="outline-btn" onClick={() => setTab("automation")}>Configurar agente</button></div><div className="details-title second-title">Detalhes do contato</div><div className="contact-detail"><span className="contact-avatar large">{activeConversation?.name.split(" ").map(x => x[0]).slice(0,2).join("") || "?"}</span><b>{activeConversation?.name || "Contato"}</b><small>{activeConversation?.phone || ""}</small><span className="detail-tag">Novo contato</span></div></aside>
        </div>
      </div>}

      {tab === "automation" && <div className="standard-page"><div className="page-heading"><div><div className="eyebrow">CONFIGURAÇÃO DO AGENTE</div><h1>Automações</h1><p>Prepare o comportamento do atendente sem ativar respostas automáticas.</p></div></div>
        <section className="surface-card"><div className="card-top"><span className="feature-icon">✧</span><span className="status-label"><i className="status-dot offline" />IA desativada</span></div><h2>Agente de atendimento</h2><p>Os ajustes abaixo são temporários e servem apenas para visualizar uma configuração futura.</p><div className="info-box">Ativação bloqueada até backup completo e restaurável, isolamento entre empresas e testes reais do WhatsApp. Nenhuma mensagem será enviada por esta tela.</div></section>
        <section className="surface-card"><h2>Personalidade e saudação</h2><div className="agent-fields"><label>Nome do atendente<input maxLength={60} value={agentName} onChange={e => setAgentName(e.target.value)} placeholder="Nome do atendente" /></label><label>Estilo de atendimento<select value={agentTone} onChange={e => setAgentTone(e.target.value as "profissional" | "amigavel" | "objetivo")}><option value="profissional">Profissional</option><option value="amigavel">Amigável</option><option value="objetivo">Objetivo</option></select></label><label>Mensagem de boas-vindas<textarea rows={3} maxLength={350} value={agentGreeting} onChange={e => setAgentGreeting(e.target.value)} /></label><label>Quando chamar um atendente humano<textarea rows={4} maxLength={600} value={agentEscalation} onChange={e => setAgentEscalation(e.target.value)} /></label></div><div className="agent-actions"><button type="button" className="connect-btn" onClick={() => setAgentPreview(true)}>Visualizar configuração</button><button type="button" className="outline-btn" onClick={() => {setAgentName("Assistente VENDEON");setAgentGreeting("Olá! Como posso ajudar você hoje?");setAgentTone("profissional");setAgentEscalation("Quando o cliente solicitar atendimento humano ou quando preço, estoque e prazo não estiverem confirmados.");setAgentPreview(false);}}>Restaurar exemplo</button></div></section>
        {agentPreview && <section className="surface-card"><h2>Prévia das instruções</h2><div className="agent-preview"><b>{agentName.trim() || "Atendente sem nome"}</b><p><strong>Tom:</strong> {agentTone === "amigavel" ? "Amigável" : agentTone === "objetivo" ? "Objetivo" : "Profissional"}</p><p><strong>Saudação:</strong> {agentGreeting || "Não definida"}</p><p><strong>Encaminhamento humano:</strong> {agentEscalation || "Não definido"}</p><p><strong>Regra obrigatória:</strong> Não inventar preços, estoque, prazo ou condições de pagamento. Solicitar confirmação humana.</p></div><div className="info-box">Somente visualização local. Nenhuma IA foi executada ou configurada no servidor.</div></section>}
        <p className="dashboard-disclaimer">Os ajustes desta tela não são salvos. Ao atualizar ou fechar a página, eles retornam aos valores de exemplo.</p>
      </div>}

      {tab === "contacts" && <div className="standard-page"><div className="page-heading"><div><div className="eyebrow">RELACIONAMENTO</div><h1>Contatos</h1><p>Consulte os clientes cadastrados e os contatos identificados nas conversas.</p></div></div>
        <section className="surface-card">
          <h2>Pesquisar clientes</h2>
          <input className="crm-search" value={contactSearch} onChange={e => setContactSearch(e.target.value)} placeholder="Buscar por nome, telefone ou e-mail" aria-label="Pesquisar clientes" />
          <div className="crm-summary"><span>{filteredCustomers.length} clientes cadastrados</span><span>{conversationContacts.length} contatos nas conversas</span></div>
        </section>
        <section className="surface-card"><h2>{editingCustomerId ? "Editar cliente" : "Cadastrar cliente"}</h2><form className="product-form" onSubmit={addCustomer}><input required maxLength={120} value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="Nome do cliente" /><input type="email" maxLength={254} value={customerEmail} onChange={e=>setCustomerEmail(e.target.value)} placeholder="E-mail (opcional)" /><input type="tel" maxLength={32} value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} placeholder="Telefone (opcional)" /><button className="connect-btn" type="submit" disabled={!organizationId || !["owner","admin","agent"].includes(memberRole)}>{editingCustomerId ? "Salvar alterações" : "Cadastrar cliente"}</button>{editingCustomerId&&<button className="outline-btn" type="button" onClick={()=>{setEditingCustomerId("");setCustomerName("");setCustomerEmail("");setCustomerPhone("");}}>Cancelar</button>}</form><p>Os dados são salvos na lista de clientes desta empresa e protegidos pelo RLS.</p></section>
        <section className="surface-card"><h2>Clientes cadastrados</h2><div className="table-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Ações</th></tr></thead><tbody>{filteredCustomers.map(customer => <tr key={customer.id}><td><b>{customer.name}</b></td><td>{customer.email || "—"}</td><td>{customer.phone || "—"}</td><td><div className="notice-demo-actions"><button type="button" className="outline-btn" disabled={! ["owner","admin","agent"].includes(memberRole)} onClick={()=>editCustomer(customer)}>Editar</button>{["owner","admin"].includes(memberRole)&&<button type="button" className="outline-btn" onClick={()=>void deleteCustomer(customer)}>Excluir</button>}</div></td></tr>)}{filteredCustomers.length === 0 && <tr><td colSpan={4} className="empty-state">Nenhum cliente cadastrado encontrado.</td></tr>}</tbody></table></div></section>
        <section className="surface-card"><h2>Cadastrar oportunidade no CRM</h2><form className="product-form" onSubmit={addLead}><input required maxLength={120} value={leadName} onChange={e=>setLeadName(e.target.value)} placeholder="Nome do contato" /><input type="email" maxLength={254} value={leadEmail} onChange={e=>setLeadEmail(e.target.value)} placeholder="E-mail (opcional)" /><input type="tel" maxLength={32} value={leadPhone} onChange={e=>setLeadPhone(e.target.value)} placeholder="Telefone (opcional)" /><input maxLength={160} value={leadInterest} onChange={e=>setLeadInterest(e.target.value)} placeholder="Interesse (opcional)" /><input inputMode="decimal" maxLength={20} value={leadValue} onChange={e=>setLeadValue(e.target.value)} aria-label="Valor da oportunidade" placeholder="Valor da oportunidade (R$)" /><select value={leadStage} onChange={e=>setLeadStage(e.target.value)} aria-label="Etapa do CRM"><option>Novo</option><option>Em contato</option><option>Negociação</option><option>Ganho</option><option>Perdido</option></select><button className="connect-btn" type="submit" disabled={!organizationId || !["owner","admin","agent"].includes(memberRole)}>Criar oportunidade</button></form></section>
        <section className="surface-card"><h2>Funil de vendas</h2><p>Atualize a etapa; a exclusão é reservada a administradores e proprietários.</p><div className="table-wrap"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Interesse</th><th>Etapa</th><th>Valor</th><th>Ações</th></tr></thead><tbody>{filteredLeads.map(l => <tr key={l.id}><td><b>{l.name}</b></td><td>{l.email || "—"}</td><td>{l.phone || "—"}</td><td>{l.interest || "—"}</td><td><select value={l.stage} disabled={!["owner","admin","agent"].includes(memberRole)} onChange={e=>void changeLeadStage(l.id,e.target.value)} aria-label={"Etapa de " + l.name}><option>Novo</option><option>Em contato</option><option>Negociação</option><option>Ganho</option><option>Perdido</option></select></td><td>{Number(l.value).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}</td><td>{["owner","admin"].includes(memberRole)&&<button type="button" className="outline-btn" onClick={()=>void deleteLead(l.id)}>Excluir</button>}</td></tr>)}{filteredLeads.length === 0 && <tr><td colSpan={7} className="empty-state">Nenhuma oportunidade no funil.</td></tr>}</tbody></table></div></section>
        <section className="surface-card"><h2>Contatos das conversas</h2><p>Identificados pelas mensagens recebidas. Ainda não são clientes cadastrados no CRM.</p><div className="crm-conversation-list">{conversationContacts.map(c => <div className="crm-conversation" key={c.phone}><span className="contact-avatar">{c.name.slice(0,2).toUpperCase()}</span><div><b>{c.name}</b><small>{c.phone}</small></div><button className="outline-btn" onClick={() => { setActiveChat(c.id); setMobileChatOpen(true); setTab("inbox"); }}>Ver conversa</button></div>)}{conversationContacts.length === 0 && <p className="empty-state">Nenhum contato de conversa encontrado.</p>}</div></section>
        <p className="dashboard-disclaimer">Cada empresa vê apenas seus registros. Convites de equipe e envio pelo WhatsApp permanecem bloqueados nesta prévia.</p>
      </div>}

      {tab === "knowledge" && <div className="standard-page"><div className="page-heading"><div><div className="eyebrow">CATÁLOGO E BASE DE RESPOSTAS</div><h1>Produtos e respostas</h1><p>Cadastre e consulte produtos da empresa ativa.</p></div></div>
        <section className="surface-card"><h2>Pesquisar produtos</h2><input className="crm-search" aria-label="Pesquisar produtos" placeholder="Buscar por nome ou descrição" value={productSearch} onChange={e => setProductSearch(e.target.value)} /><div className="crm-summary"><span>{filteredProducts.length} produtos cadastrados</span></div></section>
        <section className="surface-card"><h2>{editingProductId ? "Editar produto ou serviço" : "Cadastrar produto ou serviço"}</h2><p>O cadastro será salvo na empresa ativa. Somente proprietário ou administrador pode gerenciar produtos.</p><form className="product-form" onSubmit={addProduct}><input required maxLength={120} value={productName} onChange={e => setProductName(e.target.value)} placeholder="Nome do produto ou serviço" /><input inputMode="decimal" maxLength={20} required value={productPrice} onChange={e => setProductPrice(e.target.value)} placeholder="Preço (R$)" /><input maxLength={1000} value={productDescription} onChange={e => setProductDescription(e.target.value)} placeholder="Descrição (opcional)" /><button className="connect-btn" type="submit" disabled={!organizationId || !["owner","admin"].includes(memberRole)}>{editingProductId ? "Salvar alterações" : "Cadastrar produto"}</button>{editingProductId&&<button className="outline-btn" type="button" onClick={()=>{setEditingProductId("");setProductName("");setProductPrice("");setProductDescription("");}}>Cancelar</button>}</form></section>
        <section className="surface-card"><h2>Produtos cadastrados</h2><p>Produtos ativos e arquivados da empresa.</p><div className="table-wrap"><table><thead><tr><th>Produto</th><th>Descrição</th><th>Preço</th><th>Status</th><th>Ações</th></tr></thead><tbody>{filteredProducts.map(p => <tr key={p.id}><td><b>{p.name}</b></td><td>{p.description || "—"}</td><td>{Number(p.price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td><td>{p.active ? "Ativo" : "Arquivado"}</td><td><div className="notice-demo-actions"><button type="button" className="outline-btn" disabled={! ["owner","admin"].includes(memberRole)} onClick={()=>editProduct(p)}>Editar</button><button type="button" className="outline-btn" disabled={! ["owner","admin"].includes(memberRole)} onClick={()=>void toggleProduct(p)}>{p.active ? "Arquivar" : "Ativar"}</button></div></td></tr>)}{filteredProducts.length === 0 && <tr><td colSpan={5} className="empty-state">Nenhum produto cadastrado encontrado.</td></tr>}</tbody></table></div></section>
        <section className="surface-card"><h2>Respostas comerciais sugeridas</h2><p>Modelos para revisão humana. Não são enviados automaticamente.</p><div className="response-examples"><div><b>Saudação</b><p>Olá! Como podemos ajudar você hoje?</p></div><div><b>Preço e disponibilidade</b><p>Vou confirmar o preço e a disponibilidade com nossa equipe.</p></div><div><b>Atendimento humano</b><p>Claro! Vou encaminhar sua solicitação para um atendente.</p></div></div></section>
        <p className="dashboard-disclaimer">A IA segue desativada e não responde automaticamente. Os produtos cadastrados são salvos no espaço de trabalho atual.</p>
      </div>}

      {tab === "plans" && <div className="standard-page"><div className="page-heading"><div><div className="eyebrow">PREPARAÇÃO COMERCIAL</div><h1>Planos e assinaturas</h1><p>Defina valores ilustrativos e simule como um cliente veria a escolha do plano.</p></div></div>
        <div className="info-box">Demonstração sem cobranças. Os valores abaixo são sugestões editáveis, não preços oficiais. Não há checkout, assinatura ativa ou alteração de permissões. Nenhuma informação é salva no banco de dados.</div>
        <div className="plans-grid">{([
          { name: "Inicial" as const, subtitle: "Para começar", features: ["Painel e caixa de entrada", "Consulta de contatos", "Catálogo de produtos"] },
          { name: "Profissional" as const, subtitle: "Para equipes em crescimento", features: ["Recursos do Inicial", "Preparação de automações", "Gestão de equipe (planejada)"] },
          { name: "Empresarial" as const, subtitle: "Para operações maiores", features: ["Recursos do Profissional", "Múltiplos atendentes (planejado)", "Relatórios avançados (planejados)"] }
        ]).map(plan => <section className={`surface-card plan-card ${selectedPlan === plan.name ? "plan-selected" : ""}`} key={plan.name}><span className="eyebrow">MODELO DE PLANO · VALOR SUGERIDO</span><h2>{plan.name}</h2><p>{plan.subtitle}</p><label className="demo-price-label">Preço mensal de exemplo (R$)<input inputMode="decimal" maxLength={10} value={demoPrices[plan.name]} onChange={e => {setDemoPrices(old=>({...old,[plan.name]:e.target.value.replace(/[^0-9,.]/g,"")}));setDemoSubscriptionPreview(false);}} aria-label={`Preço mensal de exemplo do plano ${plan.name}`}/></label><ul>{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul><button type="button" className={selectedPlan === plan.name ? "connect-btn" : "outline-btn"} onClick={() => {setSelectedPlan(plan.name);setDemoSubscriptionPreview(false);}}>{selectedPlan === plan.name ? "Selecionado na prévia" : "Selecionar para comparar"}</button></section>)}</div>
        <section className="surface-card"><h2>Simulação de contratação</h2><p>Plano selecionado: <b>{selectedPlan}</b></p><p>Valor mensal ilustrativo: <b>R$ {demoPrices[selectedPlan] || "não informado"}</b></p><button type="button" className="connect-btn" onClick={() => setDemoSubscriptionPreview(true)}>Simular contratação</button>{demoSubscriptionPreview && <div className="demo-subscription-result" role="status"><strong>Simulação concluída</strong><p>Exemplo de escolha: plano {selectedPlan}, R$ {demoPrices[selectedPlan] || "não informado"} por mês.</p><p>Nenhuma assinatura foi criada e nenhum pagamento foi realizado. Este botão não contrata serviços.</p></div>}</section>
        <section className="surface-card"><h2>Antes de vender assinaturas reais</h2><p>Precisamos confirmar os preços e limites comerciais, concluir o backup restaurável, validar o isolamento entre empresas e implementar permissões, cobrança segura e cancelamento. Automações e WhatsApp continuam sujeitos a testes reais.</p></section>
      </div>}

      {tab === "company-preview" && <div className="standard-page">
        <div className="page-heading"><div><div className="eyebrow">PREPARAÇÃO DO ESPAÇO DE TRABALHO</div><h1>Minha empresa</h1><p>Simule o cadastro e a identidade do seu futuro espaço de atendimento.</p></div></div>
        <section className="surface-card"><h2>Cadastro demonstrativo</h2><div className="info-box">Prévia local: nenhum dado será salvo, nenhuma empresa será criada e nenhum acesso será concedido. Evite inserir dados pessoais ou informações confidenciais. O isolamento entre empresas ainda depende de testes de segurança.</div>
          <div className="company-fields">
            <label>Nome da empresa<input value={companyDraftName} maxLength={80} onChange={e => {setCompanyDraftName(e.target.value);setCompanyDraftPreview(false);}} placeholder="Ex.: Loja Exemplo" /></label>
            <label>Ramo de atividade<select value={companyDraftSector} onChange={e => {setCompanyDraftSector(e.target.value);setCompanyDraftPreview(false);}}><option>Varejo</option><option>Serviços</option><option>Beleza e estética</option><option>Alimentação</option><option>Educação</option><option>Outro</option></select></label>
            <label>Nome do futuro atendente<input value={companyDraftAssistant} maxLength={60} onChange={e => {setCompanyDraftAssistant(e.target.value);setCompanyDraftPreview(false);}} placeholder="Ex.: Assistente da loja" /></label>
            <label>Horário de atendimento (opcional)<input value={companyDraftHours} maxLength={100} onChange={e => {setCompanyDraftHours(e.target.value);setCompanyDraftPreview(false);}} placeholder="Ex.: Segunda a sexta, das 9h às 18h" /></label>
            <label className="company-wide">Apresentação do negócio (opcional)<textarea rows={3} maxLength={400} value={companyDraftDescription} onChange={e => {setCompanyDraftDescription(e.target.value);setCompanyDraftPreview(false);}} placeholder="Descreva o que a empresa oferece, sem dados confidenciais" /></label>
          </div>
          <div className="company-identity"><h3>Identidade visual</h3><p>Escolha uma cor e o estilo do ícone para simular a aparência da sua empresa.</p><div className="company-palette" role="group" aria-label="Cor da empresa">{([{name:"Verde",hex:"#158653"},{name:"Azul",hex:"#2563eb"},{name:"Roxo",hex:"#7c3aed"},{name:"Laranja",hex:"#c35c13"},{name:"Grafite",hex:"#374151"}]).map(color => <button key={color.hex} type="button" className={companyDraftColor===color.hex ? "company-color active" : "company-color"} aria-label={`Cor ${color.name}`} aria-pressed={companyDraftColor===color.hex} onClick={() => {setCompanyDraftColor(color.hex);setCompanyDraftPreview(false);}}><span style={{backgroundColor:color.hex}} />{color.name}</button>)}</div><label className="company-style-label">Estilo do ícone<select value={companyDraftStyle} onChange={e => {setCompanyDraftStyle(e.target.value as "classico" | "arredondado");setCompanyDraftPreview(false);}}><option value="arredondado">Arredondado</option><option value="classico">Clássico</option></select></label></div>
          <div className="agent-actions"><button type="button" className="connect-btn" onClick={() => setCompanyDraftPreview(true)}>Visualizar empresa</button><button type="button" className="outline-btn" onClick={() => {setCompanyDraftName("");setCompanyDraftSector("Varejo");setCompanyDraftDescription("");setCompanyDraftHours("");setCompanyDraftAssistant("Assistente virtual");setCompanyDraftColor("#158653");setCompanyDraftStyle("arredondado");setCompanyDraftPreview(false);}}>Limpar rascunho</button></div>
        </section>
        {companyDraftPreview && <section className="surface-card"><div className="company-preview-head"><span className="company-preview-icon" style={{backgroundColor:companyDraftColor,borderRadius:companyDraftStyle==="classico"?"5px":"15px"}}>{(companyDraftName.trim()[0] || "E").toLocaleUpperCase("pt-BR")}</span><div><span className="eyebrow">PRÉVIA DA EMPRESA</span><h2>{companyDraftName.trim() || "Empresa sem nome"}</h2><p>{companyDraftSector} · Cor {companyDraftColor} · Ícone {companyDraftStyle==="classico"?"clássico":"arredondado"}</p></div></div><div className="company-preview-detail"><p><b>Atendente:</b> {companyDraftAssistant.trim() || "Não informado"}</p><p><b>Horário:</b> {companyDraftHours.trim() || "Não informado"}</p><p><b>Apresentação:</b> {companyDraftDescription.trim() || "Não informada"}</p></div><div className="info-box">Esta é apenas uma simulação visual. Não representa uma empresa cadastrada no sistema.</div></section>}
        <p className="dashboard-disclaimer">Os campos são temporários e desaparecem ao recarregar a página. Nenhuma informação é enviada ao banco de dados por este formulário.</p>
      </div>}

      {tab === "companies-demo" && <div className="standard-page">
        <div className="page-heading"><div><div className="eyebrow">ADMINISTRAÇÃO · DEMONSTRAÇÃO</div><h1>Gerenciar empresas</h1><p>Explore como poderá funcionar a gestão de clientes da VENDEON AI.</p></div></div>
        <section className="surface-card"><h2>Painel demonstrativo</h2><div className="info-box">Os registros abaixo são inteiramente fictícios. Não representam empresas cadastradas, assinaturas contratadas ou pagamentos recebidos. Nenhum dado é consultado ou gravado no Supabase nesta área.</div>
        <div className="company-demo-stats"><div><span>Empresas de exemplo</span><strong>3</strong></div><div><span>Assinaturas reais nesta tela</span><strong>0</strong></div><div><span>Receita registrada nesta tela</span><strong>R$ 0,00</strong></div></div>
        <div className="company-demo-filters"><label>Pesquisar<input placeholder="Nome de empresa fictícia" value={companyDemoSearch} onChange={e=>setCompanyDemoSearch(e.target.value)}/></label><label>Plano<select value={companyDemoPlan} onChange={e=>setCompanyDemoPlan(e.target.value)}><option>Todos</option><option>Inicial</option><option>Profissional</option><option>Empresarial</option></select></label><label>Situação<select value={companyDemoStatus} onChange={e=>setCompanyDemoStatus(e.target.value)}><option>Todos</option><option>Em avaliação</option><option>Em preparação</option><option>Planejado</option></select></label></div>
        <div className="company-demo-list">{([
          {name:"Loja Horizonte (exemplo)",sector:"Varejo",plan:"Inicial",status:"Em avaliação",color:"#158653"},
          {name:"Estúdio Aurora (exemplo)",sector:"Beleza e estética",plan:"Profissional",status:"Em preparação",color:"#2563eb"},
          {name:"Grupo Solaris (exemplo)",sector:"Serviços",plan:"Empresarial",status:"Planejado",color:"#7c3aed"}
        ]).filter(item=>(companyDemoPlan==="Todos"||item.plan===companyDemoPlan)&&(companyDemoStatus==="Todos"||item.status===companyDemoStatus)&&item.name.toLocaleLowerCase("pt-BR").includes(companyDemoSearch.toLocaleLowerCase("pt-BR").trim())).map(item=><article className="company-demo-item" key={item.name}><div className="company-demo-avatar" style={{backgroundColor:item.color}}>{item.name[0]}</div><div className="company-demo-name"><strong>{item.name}</strong><span>{item.sector} · Dados fictícios</span></div><div className="company-demo-tags"><span>{item.plan}</span><span>{item.status}</span></div></article>)}{!([
          {name:"Loja Horizonte (exemplo)",plan:"Inicial",status:"Em avaliação"},
          {name:"Estúdio Aurora (exemplo)",plan:"Profissional",status:"Em preparação"},
          {name:"Grupo Solaris (exemplo)",plan:"Empresarial",status:"Planejado"}
        ]).some(item=>(companyDemoPlan==="Todos"||item.plan===companyDemoPlan)&&(companyDemoStatus==="Todos"||item.status===companyDemoStatus)&&item.name.toLocaleLowerCase("pt-BR").includes(companyDemoSearch.toLocaleLowerCase("pt-BR").trim()))&&<p className="company-demo-empty">Nenhuma empresa de exemplo corresponde aos filtros.</p>}</div>
        </section><section className="surface-card"><h2>Próximas etapas para uso real</h2><p>Antes de cadastrar clientes reais, precisamos concluir o backup restaurável, validar o isolamento de dados entre empresas, definir permissões de administradores e testar os fluxos de assinatura e pagamento.</p><div className="info-box">Esta página é somente leitura e não oferece cadastro, alteração de planos, cobrança ou acesso a dados de clientes.</div></section>
      </div>}

      {tab === "subscriptions-demo" && <div className="standard-page">
        <div className="page-heading"><div><div className="eyebrow">ASSINATURAS · DEMONSTRAÇÃO</div><h1>Gestão de assinaturas</h1><p>Visualize como poderá acompanhar os planos e vencimentos das empresas clientes.</p></div></div>
        <div className="info-box">Dados inteiramente fictícios para demonstração. Nenhuma assinatura foi criada, nenhum pagamento foi processado e esta tela não consulta nem grava informações de cobrança.</div>
        <section className="surface-card"><h2>Resumo de exemplo</h2><div className="company-demo-stats"><div><span>Assinaturas fictícias</span><strong>3</strong></div><div><span>Em dia (simulação)</span><strong>1</strong></div><div><span>Pendentes ou vencidas (simulação)</span><strong>2</strong></div></div>
        <label className="company-style-label">Filtrar situação<select value={subscriptionDemoFilter} onChange={e=>setSubscriptionDemoFilter(e.target.value)}><option>Todas</option><option>Em dia</option><option>Pendente</option><option>Vencida</option></select></label>
        <div className="company-demo-list" style={{marginTop:20}}>{([
          {name:"Loja Horizonte (exemplo)",plan:"Inicial",price:"R$ 59,90",due:"10/12/2026",status:"Em dia"},
          {name:"Estúdio Aurora (exemplo)",plan:"Profissional",price:"R$ 129,90",due:"15/12/2026",status:"Pendente"},
          {name:"Grupo Solaris (exemplo)",plan:"Empresarial",price:"R$ 249,90",due:"20/11/2026",status:"Vencida"}
        ]).filter(item=>subscriptionDemoFilter==="Todas"||item.status===subscriptionDemoFilter).map(item=><article className="company-demo-item" key={item.name}><div className="company-demo-name"><strong>{item.name}</strong><span>Plano {item.plan} · {item.price}/mês · Vencimento ilustrativo: {item.due}</span></div><div className="company-demo-tags"><span>{item.status} · exemplo</span></div></article>)}{subscriptionDemoFilter!=="Todas" && !(["Em dia","Pendente","Vencida"].includes(subscriptionDemoFilter)) && <p>Nenhum registro de exemplo.</p>}</div></section>
        <section className="surface-card"><h2>O que falta para funcionar de verdade?</h2><p>Backup completo e restauração testada, isolamento de empresas, permissões administrativas, integração segura com provedor de pagamento e tratamento de cancelamentos e inadimplência.</p><div className="info-box">Esta tela não possui botões de cobrança ou alteração de assinaturas reais. Os vencimentos são datas fixas de exemplo, não informações atuais de clientes.</div></section>
      </div>}

      {tab === "reports-demo" && <div className="standard-page">
        <div className="page-heading"><div><div className="eyebrow">RELATÓRIOS · DADOS FICTÍCIOS</div><h1>Relatórios</h1><p>Uma prévia de indicadores comerciais para empresas que usarem a VENDEON AI.</p></div></div>
        <div className="info-box">Todos os números e gráficos desta página são fictícios, criados apenas para demonstrar a interface. Não representam vendas, mensagens, pagamentos ou clientes reais. Nenhum dado é consultado ou salvo no Supabase nesta área.</div>
        <section className="surface-card"><h2>Período de exemplo</h2><div className="reports-period"><button type="button" className={reportsDemoPeriod==="7"?"connect-btn":"outline-btn"} onClick={()=>setReportsDemoPeriod("7")}>7 dias</button><button type="button" className={reportsDemoPeriod==="30"?"connect-btn":"outline-btn"} onClick={()=>setReportsDemoPeriod("30")}>30 dias</button></div>
        <div className="company-demo-stats"><div><span>Atendimentos fictícios</span><strong>{reportsDemoPeriod==="7"?"42":"186"}</strong></div><div><span>Vendas fictícias</span><strong>{reportsDemoPeriod==="7"?"8":"35"}</strong></div><div><span>Assinaturas fictícias</span><strong>3</strong></div></div></section>
        <section className="surface-card"><h2>Atendimentos por período</h2><p>Volume ilustrativo de conversas, sem conexão com o WhatsApp.</p><div className="reports-bars" role="img" aria-label={reportsDemoPeriod==="7"?"Gráfico fictício de atendimentos em sete dias":"Gráfico fictício de atendimentos em trinta dias"}>{(reportsDemoPeriod==="7"?[3,5,4,8,6,9,7]:[12,18,14,22,19,27,24]).map((v,i)=><div className="reports-bar-column" key={i}><span className="reports-bar-value">{v}</span><div className="reports-bar" style={{height:`${Math.max(10,v/30*100)}%`}}/><span className="reports-bar-label">{reportsDemoPeriod==="7"?["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"][i]:`S${i+1}`}</span></div>)}</div><p className="reports-chart-note">Valores ilustrativos. Os totais dos cartões são independentes dos valores do gráfico.</p></section>
        <section className="surface-card"><h2>Vendas por canal · exemplo</h2><div className="reports-channel"><div><span>Atendimento humano</span><strong>{reportsDemoPeriod==="7"?"5":"23"}</strong></div><div className="reports-channel-track"><span style={{width:reportsDemoPeriod==="7"?"62.5%":"65.7%"}}/></div></div><div className="reports-channel"><div><span>Outros canais (fictícios)</span><strong>{reportsDemoPeriod==="7"?"3":"12"}</strong></div><div className="reports-channel-track"><span style={{width:reportsDemoPeriod==="7"?"37.5%":"34.3%"}}/></div></div><p className="reports-chart-note">Não indica que a IA tenha realizado vendas. As respostas automáticas continuam desativadas.</p></section>
        <section className="surface-card"><h2>Para ativar relatórios reais no futuro</h2><p>Precisaremos do backup completo e restaurável, validação de isolamento por empresa, fontes confiáveis de eventos e regras de acesso. Nenhum desses requisitos foi dispensado.</p></section>
      </div>}

      {tab === "team-demo" && <div className="standard-page">
        <div className="page-heading"><div><div className="eyebrow">EQUIPE · DEMONSTRAÇÃO</div><h1>Gerenciar funcionários</h1><p>Veja como uma empresa poderá organizar os membros da equipe e suas funções.</p></div></div>
        <div className="info-box">Todos os funcionários abaixo são fictícios. Esta tela não consulta nem altera usuários, convites, permissões ou dados do Supabase. Nenhuma conta real é criada.</div>
        <section className="surface-card"><h2>Equipe de exemplo</h2><div className="company-demo-stats"><div><span>Funcionários fictícios</span><strong>3</strong></div><div><span>Administradores (exemplo)</span><strong>1</strong></div><div><span>Atendentes (exemplo)</span><strong>1</strong></div></div>
        <div className="staff-demo-filters"><label>Pesquisar funcionário<input type="search" placeholder="Nome fictício" value={staffDemoSearch} onChange={e=>setStaffDemoSearch(e.target.value)} /></label><label>Filtrar função<select value={staffDemoRole} onChange={e=>setStaffDemoRole(e.target.value)}><option>Todas</option><option>Administrador</option><option>Atendente</option><option>Visualizador</option></select></label></div>
        <div className="staff-demo-list">{([{name:"Marina Costa (exemplo)",role:"Administrador",description:"Gestão do espaço de trabalho"},{name:"Lucas Almeida (exemplo)",role:"Atendente",description:"Atendimento de conversas"},{name:"Ana Ribeiro (exemplo)",role:"Visualizador",description:"Consulta de informações"}] as const).filter(p=>(staffDemoRole==="Todas"||p.role===staffDemoRole)&&p.name.toLocaleLowerCase("pt-BR").includes(staffDemoSearch.toLocaleLowerCase("pt-BR"))).map(p=><div className="staff-demo-item" key={p.name}><div><strong>{p.name}</strong><p>{p.description}</p><span className="staff-demo-pill">{p.role} · fictício</span></div><button type="button" className="outline-btn" onClick={()=>setStaffDemoSelected(staffDemoSelected===p.name?null:p.name)}>{staffDemoSelected===p.name?"Ocultar":"Ver função"}</button>{staffDemoSelected===p.name&&<div className="staff-demo-detail"><strong>Permissões propostas</strong><p>{p.role==="Administrador"?"Gerenciar equipe, configurações e atendimentos da própria empresa.":p.role==="Atendente"?"Consultar e responder conversas atribuídas, sem gerenciar faturamento ou permissões.":"Consultar informações e relatórios autorizados, sem editar dados."}</p><p>Prévia visual, não representa permissões aplicadas no servidor.</p></div>}</div>)}{!([{name:"Marina Costa (exemplo)",role:"Administrador"},{name:"Lucas Almeida (exemplo)",role:"Atendente"},{name:"Ana Ribeiro (exemplo)",role:"Visualizador"}] as const).some(p=>(staffDemoRole==="Todas"||p.role===staffDemoRole)&&p.name.toLocaleLowerCase("pt-BR").includes(staffDemoSearch.toLocaleLowerCase("pt-BR")))&&<p>Nenhum funcionário fictício corresponde ao filtro.</p>}</div></section>
        <section className="surface-card"><h2>Próximos requisitos para funcionários reais</h2><p>Antes de permitir convites ou cadastro real, precisamos validar o backup completo e restaurável, isolamento entre empresas, políticas de acesso no banco, autenticação e auditoria. Nenhum convite ou alteração real está disponível nesta prévia.</p></section>
      </div>}

      {tab === "notifications-demo" && <div className="standard-page">
        <div className="page-heading"><div><div className="eyebrow">CENTRAL DE NOTIFICAÇÕES · DEMONSTRAÇÃO</div><h1>Notificações</h1><p>Uma prévia de como acompanhar avisos importantes da sua empresa.</p></div></div>
        <div className="info-box">Todos os avisos desta tela são fictícios. Nenhuma notificação real é enviada, consultada ou salva. O status de leitura é temporário e desaparece ao recarregar a página.</div>
        <section className="surface-card"><h2>Resumo de exemplo</h2><div className="company-demo-stats"><div><span>Avisos fictícios</span><strong>4</strong></div><div><span>Não lidos nesta sessão</span><strong>{4-noticeDemoRead.length}</strong></div><div><span>Lidos nesta sessão</span><strong>{noticeDemoRead.length}</strong></div></div><div className="notice-demo-actions"><label>Filtrar avisos<select value={noticeDemoFilter} onChange={e=>setNoticeDemoFilter(e.target.value)}><option>Todas</option><option>Não lidas</option><option>Lidas</option></select></label><button type="button" className="outline-btn" onClick={()=>setNoticeDemoRead(["mensagem","atendimento","seguranca","assinatura"])}>Marcar todas como lidas</button><button type="button" className="outline-btn" onClick={()=>setNoticeDemoRead([])}>Restaurar exemplo</button></div></section>
        <section className="surface-card"><h2>Avisos de demonstração</h2><div className="notice-demo-list">{([{id:"mensagem",type:"Mensagem",title:"Nova mensagem não lida (exemplo)",body:"Uma conversa fictícia aguarda visualização."},{id:"atendimento",type:"Atendimento",title:"Atendimento pendente (exemplo)",body:"Um atendimento ilustrativo aguarda retorno humano."},{id:"seguranca",type:"Segurança",title:"Revisão de segurança necessária",body:"Antes do uso real, validar isolamento entre empresas e backup restaurável."},{id:"assinatura",type:"Assinatura",title:"Vencimento ilustrativo",body:"Exemplo de aviso de plano. Nenhuma cobrança foi criada."}] as const).filter(n=>noticeDemoFilter==="Todas"||(noticeDemoFilter==="Lidas"?noticeDemoRead.includes(n.id):!noticeDemoRead.includes(n.id))).map(n=><div className="notice-demo-item" key={n.id}><div><span className="staff-demo-pill">{n.type} · exemplo</span><h3>{n.title}</h3><p>{n.body}</p><small>{noticeDemoRead.includes(n.id)?"Lida nesta sessão":"Não lida · fictícia"}</small></div><button type="button" className="outline-btn" onClick={()=>setNoticeDemoRead(prev=>prev.includes(n.id)?prev.filter(id=>id!==n.id):[...prev,n.id])}>{noticeDemoRead.includes(n.id)?"Marcar não lida":"Marcar lida"}</button></div>)}{noticeDemoFilter!=="Todas" && (noticeDemoFilter==="Lidas"?noticeDemoRead.length===0:noticeDemoRead.length===4) && <p>Nenhum aviso fictício neste filtro.</p>}</div></section>
        <section className="surface-card"><h2>Antes das notificações reais</h2><p>Será necessário concluir o backup completo e restaurável, validar isolamento e permissões entre empresas e implementar eventos confiáveis. A integração WhatsApp e a IA permanecem sem ativação por esta tela.</p></section>
      </div>}

      {tab === "settings" && <div className="standard-page"><div className="page-heading"><div><div className="eyebrow">CANAIS E PREFERÊNCIAS</div><h1>Configurações</h1><p>Gerencie as conexões do seu atendimento.</p></div></div><section className="surface-card integration-card"><div className="integration-logo">◉</div><div className="integration-copy"><span className="status-label"><i className="status-dot offline" /> Não conectado</span><h2>WhatsApp Business Platform</h2><p>Para receber e responder mensagens reais, será necessário conectar uma conta do WhatsApp Business pela plataforma oficial da Meta, configurar webhooks e credenciais seguras no servidor.</p><a className="text-link" href="https://developers.facebook.com/docs/whatsapp/cloud-api/" target="_blank" rel="noreferrer">Consultar documentação oficial da Meta ↗</a></div><button className="outline-btn" onClick={() => window.open("https://developers.facebook.com/apps/", "_blank")}>Preparar conexão</button></section><section className="surface-card"><div className="eyebrow">WEBHOOK OFICIAL · CONFIGURAÇÃO DE TESTE</div><h2>Identificação do telefone Meta</h2><p>Informe o ID numérico do telefone comercial cadastrado no aplicativo Meta. Este ID identifica a empresa para registrar mensagens recebidas.</p><div className="info-box">Esta configuração não conecta o WhatsApp nem ativa respostas. O envio real e a IA continuam desativados. O segredo do aplicativo e a chave do servidor nunca devem ser colocados aqui.</div><form className="product-form" onSubmit={saveWhatsAppPhoneId}><input inputMode="numeric" maxLength={30} value={whatsappPhoneIdDraft} onChange={e=>setWhatsappPhoneIdDraft(e.target.value.replace(/\\D/g,""))} placeholder="ID numérico do telefone Meta" aria-label="ID numérico do telefone Meta" disabled={!["owner","admin"].includes(memberRole)} /><button type="submit" className="connect-btn" disabled={!organizationId || !["owner","admin"].includes(memberRole)}>Salvar identificação</button></form><p>{whatsappPhoneId ? "ID salvo. A recepção ainda não foi validada." : "Nenhum ID configurado."}</p></section><section className="surface-card"><div className="eyebrow">GESTÃO DE EQUIPE · SIMULAÇÃO</div><h2>Equipe e permissões</h2><p>Prepare como os membros da equipe poderão acessar o espaço de trabalho. As opções abaixo são apenas uma prévia local e não alteram usuários ou permissões reais.</p><div className="info-box">Nenhum convite será enviado. Não há gravação de dados ou modificação das políticas de segurança do Supabase.</div><label className="company-style-label" style={{marginTop:20}}>Função de exemplo<select value={teamDemoRole} onChange={e=>{setTeamDemoRole(e.target.value as "Administrador" | "Atendente" | "Visualizador");setTeamDemoPreview(false);}}><option>Administrador</option><option>Atendente</option><option>Visualizador</option></select></label><button type="button" className="connect-btn" style={{marginTop:16}} onClick={()=>setTeamDemoPreview(true)}>Visualizar permissões</button>{teamDemoPreview && <div className="demo-subscription-result" role="status"><strong>{teamDemoRole} · prévia de permissões</strong><p>{teamDemoRole==="Administrador"?"Modelo futuro: gerenciar configurações, equipe e atendimentos da própria empresa.":teamDemoRole==="Atendente"?"Modelo futuro: consultar e responder conversas atribuídas, sem administrar faturamento ou permissões.":"Modelo futuro: consultar relatórios autorizados, sem editar conversas, equipe ou configurações."}</p><p>Estas regras são propostas de interface, não controles de acesso implementados no servidor.</p></div>}</section><section className="surface-card"><div className="eyebrow">SEGURANÇA · PLANEJAMENTO</div><h2>Proteção dos dados das empresas</h2><p>Antes de habilitar usuários reais, será necessário validar isolamento entre empresas, regras de acesso no banco, autenticação e trilha de auditoria. O backup completo e restaurável continua obrigatório antes de migrações.</p></section><section className="surface-card account-card"><h2>Conta</h2><p>{user.email}</p><button className="outline-btn" onClick={signout}>Sair da conta</button></section></div>}

      <footer className="footer">VENDEON AI <span>•</span> Central de atendimento · Prévia de interface</footer>
    </section>
  </main>;
                                                                        }


"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/app/lib/supabase-browser";
import { parseEmbeddedSignupMessage } from "@/app/lib/whatsapp-meta.mjs";
import { useActiveOrganization } from "@/app/lib/active-organization";

type MetaWindow = Window & { FB?: { init(options: Record<string, unknown>): void; login(callback: (response: Record<string, unknown>) => void, options: Record<string, unknown>): void }; fbAsyncInit?: () => void };
declare const process: { env: { NEXT_PUBLIC_META_APP_ID?: string; NEXT_PUBLIC_META_CONFIG_ID?: string; NEXT_PUBLIC_META_GRAPH_API_VERSION?: string } };

export default function WhatsAppSetupPage() {
  const { organizationId } = useActiveOrganization();
  const [accountsOrganizationId, setAccountsOrganizationId] = useState("");
  const loadGeneration = useRef(0);
  const activeOrganization = useRef(organizationId);
  useEffect(() => { activeOrganization.current = organizationId; }, [organizationId]);
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState("");
  const configured = Boolean(process.env.NEXT_PUBLIC_META_APP_ID && process.env.NEXT_PUBLIC_META_CONFIG_ID);

  const session = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase?.auth.getSession() ?? { data: { session: null } };
    if (!data.session) throw new Error("Entre na plataforma novamente.");
    return { supabase, token: data.session.access_token };
  }, []);
  const load = useCallback(async () => {
    const generation = ++loadGeneration.current;
    const orgId = organizationId;
    setAccounts([]);
    setAccountsOrganizationId("");
    if (!orgId) { setMessage(""); return; }
    try {
      const { token } = await session();
      const response = await fetch(`/api/whatsapp/accounts?organization_id=${encodeURIComponent(orgId)}`, {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
      });
      const data = await response.json();
      if (generation !== loadGeneration.current || activeOrganization.current !== orgId) return;
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar os números.");
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
      setAccountsOrganizationId(orgId);
    } catch (error) {
      if (generation === loadGeneration.current && activeOrganization.current === orgId)
        setMessage(error instanceof Error ? error.message : "Falha ao carregar.");
    }
  }, [organizationId, session]);
  useEffect(() => {
    const w = window as MetaWindow;
    const appId = process.env.NEXT_PUBLIC_META_APP_ID;
    if (appId && !w.FB) {
      w.fbAsyncInit = () => w.FB?.init({ appId, cookie: true, xfbml: false, version: process.env.NEXT_PUBLIC_META_GRAPH_API_VERSION || "v27.0" });
      const script = document.createElement("script");
      script.src = "https://connect.facebook.net/pt_BR/sdk.js";
      script.async = true; script.defer = true; script.crossOrigin = "anonymous";
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => { setPin(""); void load(); });
    return () => { loadGeneration.current += 1; };
  }, [load, organizationId]);

  async function connect() {
    if (!configured) { setMessage("Configure o App ID e o Config ID do Embedded Signup na Vercel Preview."); return; }
    setBusy(true); setMessage("");
    let messageHandler: ((event: MessageEvent) => void) | undefined;
    try {
      const orgId = organizationId;
      if (!orgId) throw new Error("Selecione a empresa ativa antes de conectar um número.");
      const { token } = await session();
      const begin = await fetch("/api/whatsapp/signup", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "begin", organization_id: orgId }),
      });
      const begun = await begin.json();
      if (!begin.ok) throw new Error(begun.error || "Não foi possível iniciar o cadastro seguro.");
      const state = begun.state as string;
      const detailsPromise = new Promise<{ phone_number_id: string; business_account_id: string; is_coexistence: true }>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("Tempo do cadastro expirado. Inicie novamente.")), 90_000);
        messageHandler = event => {
          const data = parseEmbeddedSignupMessage(event.origin, event.data);
          if (!data) return;
          if (data.event === "CANCEL" || data.event === "ERROR") { clearTimeout(timer); reject(new Error("Cadastro Meta cancelado ou recusado.")); return; }
          if (data.event.startsWith("FINISH") &&
              (data.event !== "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" || !data.phoneNumberId || !data.businessAccountId || !data.isCoexistence)) {
            clearTimeout(timer); reject(new Error("A Meta não concluiu o fluxo oficial de coexistência para um número do WhatsApp Business App.")); return;
          }
          if (data.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" && data.phoneNumberId && data.businessAccountId && data.isCoexistence) {
            clearTimeout(timer); resolve({ phone_number_id: data.phoneNumberId, business_account_id: data.businessAccountId, is_coexistence: true });
          }
        };
        window.addEventListener("message", messageHandler);
      });
      const w = window as MetaWindow;
      if (!w.FB) throw new Error("SDK da Meta ainda está carregando. Tente novamente.");
      const codePromise = new Promise<string>((resolve, reject) => {
        w.FB!.login(response => {
          const auth = response.authResponse as Record<string, unknown> | undefined;
          if (typeof auth?.code !== "string") reject(new Error("A Meta não autorizou o Embedded Signup."));
          else resolve(auth.code);
        }, { config_id: process.env.NEXT_PUBLIC_META_CONFIG_ID, response_type: "code", override_default_response_type: true, state,
          extras: { version: "v5" } });
      });
      const [details, code] = await Promise.all([detailsPromise, codePromise]);
      if (activeOrganization.current !== orgId) throw new Error("A empresa ativa mudou. Reinicie a conexão para evitar configurar o número na empresa errada.");
      const complete = await fetch("/api/whatsapp/signup", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "complete", organization_id: orgId, state, code, ...details }),
      });
      const result = await complete.json();
      if (!complete.ok) throw new Error(result.error || "A Meta não concluiu a conexão.");
      setMessage("Cadastro Meta recebido. Conclua o registro do número com o PIN de 6 dígitos da empresa.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha na conexão Meta."); }
    finally { if (messageHandler) window.removeEventListener("message", messageHandler); setBusy(false); }
  }
  async function register(accountId: string) {
    setBusy(true); setMessage("");
    try {
      const orgId = organizationId;
      if (!orgId) throw new Error("Selecione a empresa ativa antes de registrar o número.");
      const { token } = await session();
      if (activeOrganization.current !== orgId) throw new Error("A empresa ativa mudou. Selecione o número novamente.");
      const response = await fetch("/api/whatsapp/signup", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "register", organization_id: orgId, account_id: accountId, pin }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível registrar o número.");
      setPin("");
      setMessage("Número registrado e conectado à Meta.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha ao registrar."); }
    finally { setBusy(false); }
  }

  return <main style={{ maxWidth: 820, margin: "32px auto", padding: 24 }}>
    <a href="/empresa">← Dados da empresa</a>
    <h1>WhatsApp Business</h1>
    <p>Conecte pela Meta Cloud API oficial usando somente a coexistência do WhatsApp Business App. O número continua no app e na plataforma. Este fluxo não registra novamente o número nem solicita sincronização de contatos ou histórico.</p>
    <button type="button" onClick={connect} disabled={busy || !organizationId || !configured}
      style={{ padding: "12px 18px", border: 0, borderRadius: 8, background: "#16a34a", color: "white", fontWeight: 700 }}>
      {busy ? "Conectando…" : "Conectar pela Meta"}
    </button>
    {!configured && <p>O fluxo Embedded Signup aguarda App ID e Config ID da Meta na configuração da Preview.</p>}
    {message && <p role="status">{message}</p>}
    <h2>Números conectados</h2>
    {accountsOrganizationId === organizationId && accounts.length ? <ul>{accounts.map(a => <li key={String(a.id)}>
      {String(a.display_phone_number || a.phone_number_id)} — {String(a.connection_status)}
      {a.connection_status === "pending_setup" && <div>
        <label>PIN de registro definido pela empresa (6 dígitos) <input inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ""))} /></label>
        <button type="button" disabled={busy || pin.length !== 6} onClick={() => void register(String(a.id))}>Registrar número</button>
      </div>}
    </li>)}</ul> : <p>{organizationId ? "Nenhum número conectado nesta empresa." : "Selecione a empresa ativa para consultar ou configurar seus números."}</p>}
  </main>;
}

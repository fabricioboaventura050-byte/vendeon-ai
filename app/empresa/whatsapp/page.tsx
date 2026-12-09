"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/app/lib/supabase-browser";

type MetaWindow = Window & { FB?: { init(options: Record<string, unknown>): void; login(callback: (response: Record<string, unknown>) => void, options: Record<string, unknown>): void }; fbAsyncInit?: () => void };
declare const process: { env: { NEXT_PUBLIC_META_APP_ID?: string; NEXT_PUBLIC_META_CONFIG_ID?: string; NEXT_PUBLIC_META_GRAPH_API_VERSION?: string } };

export default function WhatsAppSetupPage() {
  const [organizationId, setOrganizationId] = useState("");
  const [accounts, setAccounts] = useState<Record<string, unknown>[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const configured = Boolean(process.env.NEXT_PUBLIC_META_APP_ID && process.env.NEXT_PUBLIC_META_CONFIG_ID);

  async function session() {
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase?.auth.getSession() ?? { data: { session: null } };
    if (!data.session) throw new Error("Entre na plataforma novamente.");
    return { supabase, token: data.session.access_token, userId: data.session.user.id };
  }
  async function load() {
    try {
      const { supabase, token, userId } = await session();
      const { data: membership } = await supabase!.from("organization_members").select("organization_id")
        .eq("user_id", userId).limit(1).maybeSingle();
      if (!membership) throw new Error("Sua conta ainda não está vinculada a uma empresa.");
      setOrganizationId(membership.organization_id);
      const response = await fetch(`/api/whatsapp/accounts?organization_id=${membership.organization_id}`, {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar os números.");
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha ao carregar."); }
  }
  useEffect(() => {
    const w = window as MetaWindow;
    const appId = process.env.NEXT_PUBLIC_META_APP_ID;
    if (appId && !w.FB) {
      w.fbAsyncInit = () => w.FB?.init({ appId, cookie: true, xfbml: false, version: process.env.NEXT_PUBLIC_META_GRAPH_API_VERSION || "v26.0" });
      const script = document.createElement("script");
      script.src = "https://connect.facebook.net/pt_BR/sdk.js";
      script.async = true; script.defer = true; script.crossOrigin = "anonymous";
      document.body.appendChild(script);
    }
    void Promise.resolve().then(load);
  }, []);

  async function connect() {
    if (!configured) { setMessage("Configure o App ID e o Config ID do Embedded Signup na Vercel Preview."); return; }
    setBusy(true); setMessage("");
    let messageHandler: ((event: MessageEvent) => void) | undefined;
    try {
      const { token } = await session();
      const begin = await fetch("/api/whatsapp/signup", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "begin", organization_id: organizationId }),
      });
      const begun = await begin.json();
      if (!begin.ok) throw new Error(begun.error || "Não foi possível iniciar o cadastro seguro.");
      const state = begun.state as string;
      const detailsPromise = new Promise<{ phone_number_id: string; business_account_id: string }>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error("Tempo do cadastro expirado. Inicie novamente.")), 90_000);
        messageHandler = event => {
          if (event.origin !== "https://www.facebook.com" || typeof event.data !== "object" || !event.data) return;
          const data = event.data as { type?: string; event?: string; data?: Record<string, unknown> };
          if (data.type !== "WA_EMBEDDED_SIGNUP") return;
          if (data.event === "CANCEL" || data.event === "ERROR") { clearTimeout(timer); reject(new Error("Cadastro Meta cancelado ou recusado.")); return; }
          if (data.event === "FINISH" && typeof data.data?.phone_number_id === "string" && typeof data.data?.waba_id === "string") {
            clearTimeout(timer); resolve({ phone_number_id: data.data.phone_number_id, business_account_id: data.data.waba_id });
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
          extras: { featureType: "whatsapp_embedded_signup", sessionInfoVersion: "3" } });
      });
      const [details, code] = await Promise.all([detailsPromise, codePromise]);
      const complete = await fetch("/api/whatsapp/signup", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "complete", organization_id: organizationId, state, code, ...details }),
      });
      const result = await complete.json();
      if (!complete.ok) throw new Error(result.error || "A Meta não concluiu a conexão.");
      setMessage("Número oficial conectado.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Falha na conexão Meta."); }
    finally { if (messageHandler) window.removeEventListener("message", messageHandler); setBusy(false); }
  }
  return <main style={{ maxWidth: 820, margin: "32px auto", padding: 24 }}>
    <a href="/empresa">← Dados da empresa</a>
    <h1>WhatsApp Business</h1>
    <p>Conecte um número pela Meta Cloud API oficial. Cada empresa acessa apenas os próprios números.</p>
    <button type="button" onClick={connect} disabled={busy || !organizationId || !configured}
      style={{ padding: "12px 18px", border: 0, borderRadius: 8, background: "#16a34a", color: "white", fontWeight: 700 }}>
      {busy ? "Conectando…" : "Conectar pela Meta"}
    </button>
    {!configured && <p>O fluxo Embedded Signup aguarda App ID e Config ID da Meta na configuração da Preview.</p>}
    {message && <p role="status">{message}</p>}
    <h2>Números conectados</h2>
    {accounts.length ? <ul>{accounts.map(a => <li key={String(a.id)}>{String(a.display_phone_number || a.phone_number_id)} — {String(a.connection_status)}</li>)}</ul> : <p>Nenhum número conectado.</p>}
  </main>;
}

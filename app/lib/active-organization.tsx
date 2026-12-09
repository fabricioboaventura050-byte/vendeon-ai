"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getSupabaseBrowserClient } from "./supabase-browser";
import { ACTIVE_ORGANIZATION_STORAGE_KEY, resolveActiveOrganization } from "./organization-selection.mjs";

export type ActiveOrganization = { id: string; name: string; role: string };
type OrganizationContextValue = {
  organizations: ActiveOrganization[];
  organizationId: string;
  role: string;
  loading: boolean;
  error: string;
  selectOrganization: (id: string) => void;
  refreshOrganizations: () => Promise<void>;
};
const OrganizationContext = createContext<OrganizationContextValue>({
  organizations: [], organizationId: "", role: "", loading: true, error: "",
  selectOrganization: () => undefined, refreshOrganizations: async () => undefined,
});
const roleNames: Record<string, string> = {
  owner: "Proprietário", admin: "Administrador", agent: "Atendente", analyst: "Analista",
};

export function ActiveOrganizationProvider({ children }: { children: ReactNode }) {
  const [organizations, setOrganizations] = useState<ActiveOrganization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const currentUserId = useRef("");
  const refreshVersion = useRef(0);

  const refresh = useCallback(async () => {
    const requestVersion = ++refreshVersion.current;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      currentUserId.current = "";
      setOrganizations([]); setOrganizationId(""); setAuthenticated(false);
      setError("Configuração do Supabase indisponível."); setLoading(false); return;
    }
    setLoading(true); setError("");
    const { data: { user } } = await supabase.auth.getUser();
    if (requestVersion !== refreshVersion.current) return;
    if (!user) {
      currentUserId.current = "";
      window.localStorage.removeItem(ACTIVE_ORGANIZATION_STORAGE_KEY);
      setOrganizations([]); setOrganizationId(""); setAuthenticated(false); setLoading(false); return;
    }
    if (currentUserId.current && currentUserId.current !== user.id) {
      setOrganizations([]); setOrganizationId("");
      window.localStorage.removeItem(ACTIVE_ORGANIZATION_STORAGE_KEY);
    }
    currentUserId.current = user.id;
    setAuthenticated(true);
    const { data: memberships, error: membershipError } = await supabase.from("organization_members")
      .select("organization_id,role").eq("user_id", user.id);
    if (requestVersion !== refreshVersion.current) return;
    if (membershipError) {
      setOrganizations([]); setOrganizationId(""); setError("Não foi possível carregar suas empresas."); setLoading(false); return;
    }
    const rows = memberships ?? [];
    const ids = Array.from(new Set(rows.map(row => row.organization_id).filter((id): id is string => typeof id === "string")));
    if (!ids.length) {
      setOrganizations([]); setOrganizationId(""); setError(""); setLoading(false); return;
    }
    const { data: names, error: namesError } = await supabase.from("organizations").select("id,name").in("id", ids);
    if (requestVersion !== refreshVersion.current) return;
    if (namesError) {
      setOrganizations([]); setOrganizationId(""); setError("Não foi possível carregar os nomes das empresas."); setLoading(false); return;
    }
    const nameById = new Map((names ?? []).map(row => [row.id, row.name]));
    const nextOrganizations = rows.flatMap(row => {
      const name = nameById.get(row.organization_id);
      return typeof name === "string" ? [{ id: row.organization_id, name, role: row.role }] : [];
    });
    const saved = window.localStorage.getItem(ACTIVE_ORGANIZATION_STORAGE_KEY) ?? "";
    const nextId = resolveActiveOrganization(nextOrganizations, saved);
    setOrganizations(nextOrganizations);
    setOrganizationId(nextId);
    if (nextId) window.localStorage.setItem(ACTIVE_ORGANIZATION_STORAGE_KEY, nextId);
    else window.localStorage.removeItem(ACTIVE_ORGANIZATION_STORAGE_KEY);
    setLoading(false);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { void Promise.resolve().then(() => refresh()); return; }
    let active = true;
    void Promise.resolve().then(() => { if (active) void refresh(); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      if (active) void refresh();
    });
    return () => { active = false; refreshVersion.current += 1; subscription.unsubscribe(); };
  }, [refresh]);

  const selectOrganization = useCallback((id: string) => {
    if (!organizations.some(item => item.id === id)) return;
    setOrganizationId(id);
    window.localStorage.setItem(ACTIVE_ORGANIZATION_STORAGE_KEY, id);
  }, [organizations]);

  const role = organizations.find(item => item.id === organizationId)?.role ?? "";
  const value = useMemo(() => ({ organizations, organizationId, role, loading, error, selectOrganization, refreshOrganizations: refresh }),
    [organizations, organizationId, role, loading, error, selectOrganization, refresh]);

  return <OrganizationContext.Provider value={value}>
    {authenticated && <div role="region" aria-label="Empresa ativa" style={{display:"flex",alignItems:"center",gap:10,padding:"8px 16px",background:"#f1f5f3",borderBottom:"1px solid #dce5df",fontFamily:"Arial,sans-serif",fontSize:14}}>
      <label htmlFor="vendeon-active-organization" style={{fontWeight:700}}>Empresa ativa</label>
      <select id="vendeon-active-organization" value={organizationId} disabled={loading || organizations.length < 2}
        onChange={event => selectOrganization(event.target.value)} style={{maxWidth:"min(420px, 65vw)",padding:"7px 10px",border:"1px solid #b9c8bf",borderRadius:8,background:"#fff"}}>
        {organizations.length > 1 && <option value="">Selecione uma empresa</option>}
        {organizations.map(item => <option key={item.id} value={item.id}>{item.name} · {roleNames[item.role] ?? item.role}</option>)}
      </select>
      {loading && <span role="status">Carregando empresas…</span>}
      {error && <span role="status">{error}</span>}
      {!loading && authenticated && organizations.length > 1 && !organizationId && <span role="status">Selecione a empresa antes de continuar.</span>}
    </div>}
    {children}
  </OrganizationContext.Provider>;
}

export function useActiveOrganization() {
  return useContext(OrganizationContext);
}

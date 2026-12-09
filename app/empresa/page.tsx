
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { useActiveOrganization } from "@/app/lib/active-organization";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export default function EmpresaPage() {
  const [nome, setNome] = useState("");
  const { organizationId, role } = useActiveOrganization();
  const [loadedOrganizationId,setLoadedOrganizationId]=useState("");
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function carregarEmpresa() {
      if (!supabase) { setMensagem("Supabase não configurado."); setVerificando(false); return; }
      setNome("");
      setLoadedOrganizationId("");
      setVerificando(true);
      const { data: userData } = await supabase.auth.getUser();
      if (!mounted) return;
      const user = userData.user;
      setAutenticado(!!user);
      if (!user) { setVerificando(false); return; }
      if (!organizationId) {
        setMensagem("Selecione a empresa ativa no topo para consultar ou alterar os dados.");
        setVerificando(false);
        return;
      }
      const { data: organization, error } = await supabase.from("organizations")
        .select("name").eq("id", organizationId).maybeSingle();
      if (!mounted) return;
      if (error || !organization) setMensagem("Não foi possível carregar os dados da empresa selecionada.");
      else { setNome(organization.name); setLoadedOrganizationId(organizationId); setMensagem(""); }
      setVerificando(false);
    }
    void carregarEmpresa();
    return () => { mounted = false; };
  }, [organizationId]);

  async function salvarEmpresa(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !organizationId || !nome.trim()) return;
    if (!["owner", "admin"].includes(role)) {
      setMensagem("Somente o proprietário ou administrador pode alterar os dados da empresa.");
      return;
    }
    setCarregando(true);
    setMensagem("");
    const { error } = await supabase.from("organizations")
      .update({ name: nome.trim() })
      .eq("id", organizationId);
    setCarregando(false);
    if (error) { setMensagem("Não foi possível salvar o nome da empresa. Confira suas permissões."); return; }
    setMensagem("Nome da empresa atualizado.");
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "#f5f7f8",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      fontFamily: "Arial, sans-serif"
    }}>
      <section style={{
        background: "#fff",
        borderRadius: 16,
        padding: 30,
        maxWidth: 420,
        width: "100%",
        boxShadow: "0 8px 30px #00000012"
      }}>
        <h1 style={{ color: "#15966b" }}>
          VENDEON AI
        </h1>

        <h2>Dados da empresa</h2>
        <p><Link href="/empresa/whatsapp">Conectar WhatsApp Business pela Meta →</Link></p>

        {verificando || (organizationId && loadedOrganizationId !== organizationId) ? (
          <p role="status">Carregando dados da empresa ativa...</p>
        ) : !autenticado ? (
          <>
            <p>Entre na sua conta para continuar.</p>
            <Link href="/">Fazer login</Link>
          </>
        ) : !organizationId ? (
          <p role="status">Selecione a empresa ativa no seletor do topo. Nenhum dado será carregado até a seleção.</p>
        ) : (
          <form onSubmit={salvarEmpresa}>
            <label htmlFor="nomeEmpresa">
              Nome da empresa
            </label>

            <input
              id="nomeEmpresa"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Digite o nome da empresa"
              maxLength={120}
              required
              style={{
                width: "100%",
                padding: 12,
                marginTop: 10,
                marginBottom: 18,
                border: "1px solid #ddd",
                borderRadius: 8,
                boxSizing: "border-box"
              }}
            />

            <button
              type="submit"
              disabled={carregando || !["owner", "admin"].includes(role)}
              style={{
                width: "100%",
                padding: 14,
                background: "#15966b",
                color: "#fff",
                border: 0,
                borderRadius: 8,
                cursor: "pointer"
              }}
            >
              {carregando
                ? "Salvando..."
                : "Salvar alterações"}
            </button>
          </form>
        )}

        {mensagem && <p role="status">{mensagem}</p>}

        <p>
          <Link href="/">Voltar ao painel</Link>
        </p>
      </section>
    </main>
  );
}


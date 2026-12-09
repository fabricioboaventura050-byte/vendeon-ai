
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import Link from "next/link";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export default function EmpresaPage() {
  const [nome, setNome] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [role, setRole] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function carregarEmpresa() {
      if (!supabase) { setMensagem("Supabase não configurado."); setVerificando(false); return; }
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!mounted) return;
      setAutenticado(!!user);
      if (!user) { setVerificando(false); return; }
      const { data: membership } = await supabase.from("organization_members")
        .select("organization_id, role").eq("user_id", user.id).limit(1).maybeSingle();
      if (!mounted) return;
      if (!membership) { setMensagem("Não há uma empresa vinculada a esta conta."); setVerificando(false); return; }
      setOrganizationId(membership.organization_id);
      setRole(membership.role);
      const { data: organization, error } = await supabase.from("organizations")
        .select("name").eq("id", membership.organization_id).maybeSingle();
      if (!mounted) return;
      if (error || !organization) setMensagem("Não foi possível carregar os dados da empresa.");
      else setNome(organization.name);
      setVerificando(false);
    }
    void carregarEmpresa();
    return () => { mounted = false; };
  }, []);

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
    await supabase.auth.updateUser({ data: { company_name: nome.trim() } });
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

        {verificando ? (
          <p>Verificando sua conta...</p>
        ) : !autenticado ? (
          <>
            <p>Entre na sua conta para continuar.</p>
            <Link href="/">Fazer login</Link>
          </>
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


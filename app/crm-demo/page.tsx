"use client";
import { useMemo, useState } from "react";

type Stage = "Novo cliente" | "Em atendimento" | "Negociação" | "Venda concluída";
type Opportunity = { id: number; name: string; interest: string; value: number; stage: Stage };
const stages: Stage[] = ["Novo cliente", "Em atendimento", "Negociação", "Venda concluída"];
const seed: Opportunity[] = [
  { id: 1, name: "Ana Souza (exemplo)", interest: "Plano Inicial", value: 59.9, stage: "Novo cliente" },
  { id: 2, name: "Loja Horizonte (exemplo)", interest: "Plano Profissional", value: 129.9, stage: "Em atendimento" },
  { id: 3, name: "Estúdio Aurora (exemplo)", interest: "Plano Empresarial", value: 249.9, stage: "Negociação" },
  { id: 4, name: "Grupo Solaris (exemplo)", interest: "Plano Profissional", value: 129.9, stage: "Venda concluída" },
];
const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const card: React.CSSProperties = { background: "white", border: "1px solid #e4ebe7", borderRadius: 18, padding: 20, boxShadow: "0 6px 24px rgba(20,60,40,.04)" };
const field: React.CSSProperties = { width: "100%", padding: 13, borderRadius: 10, border: "1px solid #dce5df", fontSize: 15, boxSizing: "border-box" };
export default function CrmDemoPage() {
  const [items, setItems] = useState<Opportunity[]>(seed);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [interest, setInterest] = useState("");
  const [value, setValue] = useState("");
  const [notice, setNotice] = useState("");
  const filtered = useMemo(() => items.filter(item => (item.name + " " + item.interest).toLowerCase().includes(query.toLowerCase())), [items, query]);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = Number(value.replace(",", "."));
    if (!name.trim() || !interest.trim() || !Number.isFinite(parsed) || parsed < 0) {
      setNotice("Preencha nome, interesse e um valor válido.");
      return;
    }
    setItems(current => [...current, { id: Date.now(), name: name.trim() + " (simulação)", interest: interest.trim(), value: parsed, stage: "Novo cliente" }]);
    setName(""); setInterest(""); setValue("");
    setNotice("Oportunidade adicionada somente nesta sessão.");
  }
  function move(id: number, stage: Stage) { setItems(current => current.map(item => item.id === id ? { ...item, stage } : item)); }
  return <main style={{ minHeight: "100vh", background: "#f5f8f6", color: "#173329", fontFamily: "Arial, sans-serif", padding: "24px 16px" }}>
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 28 }}>
        <strong style={{ fontSize: 22 }}>VENDEON <span style={{ color: "#168453" }}>AI</span></strong>
        <span style={{ padding: "9px 14px", background: "#e4f5ec", borderRadius: 30, color: "#11643f", fontWeight: 700 }}>CRM · DEMONSTRAÇÃO</span>
      </header>
      <p style={{ color: "#168453", letterSpacing: 2, fontWeight: 700, fontSize: 13 }}>RELACIONAMENTO E VENDAS</p>
      <h1 style={{ fontSize: 34, margin: "8px 0" }}>Funil de vendas</h1>
      <p style={{ color: "#66766e", lineHeight: 1.6 }}>Organize oportunidades fictícias e acompanhe cada etapa. Esta tela não acessa nem altera o Supabase.</p>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, margin: "24px 0" }}>
        <div style={card}><div>Oportunidades fictícias</div><h2 style={{ color: "#128052" }}>{items.length}</h2></div>
        <div style={card}><div>Valor potencial ilustrativo</div><h2 style={{ color: "#128052" }}>{money(total)}</h2></div>
        <div style={card}><div>Vendas concluídas na simulação</div><h2 style={{ color: "#128052" }}>{items.filter(x => x.stage === "Venda concluída").length}</h2></div>
      </section>
      <section style={{ ...card, marginBottom: 22 }}>
        <h2>Adicionar oportunidade fictícia</h2>
        <form onSubmit={add} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
          <input aria-label="Nome do cliente" placeholder="Nome do cliente fictício" value={name} onChange={e => setName(e.target.value)} style={field} />
          <input aria-label="Interesse" placeholder="Produto ou serviço" value={interest} onChange={e => setInterest(e.target.value)} style={field} />
          <input aria-label="Valor em reais" inputMode="decimal" placeholder="Valor (R$)" value={value} onChange={e => setValue(e.target.value)} style={field} />
          <button type="submit" style={{ border: 0, background: "#128052", color: "white", borderRadius: 10, padding: 14, fontWeight: 700 }}>+ Adicionar exemplo</button>
        </form>
        {notice && <p role="status" style={{ color: "#11643f" }}>{notice}</p>}
      </section>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: 18 }}>
        <h2 style={{ margin: 0 }}>Etapas do funil</h2>
        <input aria-label="Pesquisar oportunidades" placeholder="Pesquisar oportunidades..." value={query} onChange={e => setQuery(e.target.value)} style={{ ...field, maxWidth: 320 }} />
      </div>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(235px, 1fr))", gap: 16 }}>
        {stages.map(stage => <div key={stage} style={{ ...card, background: "#eef4f0", padding: 14, minHeight: 210 }}>
          <h3 style={{ fontSize: 16, margin: "6px 0 16px" }}>{stage} <span style={{ float: "right", color: "#168453" }}>{filtered.filter(x => x.stage === stage).length}</span></h3>
          {filtered.filter(x => x.stage === stage).map(item => <article key={item.id} style={{ ...card, marginBottom: 12, padding: 15 }}>
            <strong>{item.name}</strong>
            <p style={{ color: "#6c7971", fontSize: 14 }}>{item.interest}</p>
            <p style={{ color: "#128052", fontWeight: 700 }}>{money(item.value)}</p>
            <label style={{ fontSize: 12, color: "#66766e" }}>Mover para
              <select aria-label={"Alterar etapa de " + item.name} value={item.stage} onChange={e => move(item.id, e.target.value as Stage)} style={{ ...field, marginTop: 5, padding: 10 }}>
                {stages.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </article>)}
          {filtered.every(x => x.stage !== stage) && <p style={{ color: "#84928a", fontSize: 14 }}>Nenhuma oportunidade nesta etapa.</p>}
        </div>)}
      </section>
      <div style={{ ...card, marginTop: 24 }}>
        <strong>Ambiente demonstrativo e seguro</strong>
        <p style={{ color: "#68766f", lineHeight: 1.6 }}>Todos os dados são fictícios ou digitados apenas nesta sessão. Ao atualizar a página, a simulação é reiniciada. Não há cobrança, WhatsApp, IA ou gravação no banco.</p>
        <button onClick={() => { setItems(seed); setNotice("Simulação restaurada."); }} style={{ padding: "12px 18px", borderRadius: 10, border: "1px solid #bdd6c7", background: "white", color: "#11643f" }}>Restaurar exemplos</button>
      </div>
    </div>
  </main>;
}
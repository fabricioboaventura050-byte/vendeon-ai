"use client";
import { useMemo, useState } from "react";
type Stage = "Novo cliente" | "Em atendimento" | "Negociação" | "Venda concluída";
type Demo = { id: number; name: string; phone: string; message: string; interest: string; value: number; stage: Stage };
const stages: Stage[] = ["Novo cliente", "Em atendimento", "Negociação", "Venda concluída"];
const chats = [
  { id: 1, name: "Ana Souza (exemplo)", phone: "(11) 90000-0001", message: "Olá! Gostaria de conhecer o Plano Inicial.", interest: "Plano Inicial", value: 59.9 },
  { id: 2, name: "Loja Horizonte (exemplo)", phone: "(11) 90000-0002", message: "Vocês têm um plano para minha loja?", interest: "Plano Profissional", value: 129.9 },
  { id: 3, name: "Estúdio Aurora (exemplo)", phone: "(11) 90000-0003", message: "Quero saber como funciona para minha equipe.", interest: "Plano Empresarial", value: 249.9 },
];
const panel: React.CSSProperties = { background: "#fff", border: "1px solid #dce9e1", borderRadius: 18, padding: 18 };
const btn: React.CSSProperties = { background: "#128052", color: "#fff", border: 0, borderRadius: 10, padding: "12px 16px", fontWeight: 700, cursor: "pointer" };
export default function InboxCrmDemo() {
  const [selected, setSelected] = useState(1);
  const [items, setItems] = useState<Demo[]>([]);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [notes, setNotes] = useState<Record<number, string[]>>({});
  const [draftNote, setDraftNote] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const chat = chats.find(x => x.id === selected)!;
  const filtered = useMemo(() => chats.filter(x => (x.name + " " + x.message).toLowerCase().includes(query.toLowerCase())), [query]);
  function create() {
    if (items.some(x => x.id === chat.id)) { setNotice("Este contato já possui uma oportunidade na simulação."); return; }
    setItems(current => [...current, { ...chat, stage: "Novo cliente" }]);
    setNotice("Oportunidade fictícia criada no funil, apenas nesta sessão.");
    setHistoryOpen(true);
  }
  return <main style={{ minHeight: "100vh", padding: "24px 16px", background: "#f5f8f6", color: "#173329", fontFamily: "Arial, sans-serif" }}>
    <div style={{ maxWidth: 1080, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "center" }}><strong style={{ fontSize: 22 }}>VENDEON <span style={{ color: "#128052" }}>AI</span></strong><span style={{ background: "#e4f5ec", color: "#11643f", borderRadius: 30, padding: "10px 14px", fontWeight: 700 }}>CAIXA + CRM · DEMONSTRAÇÃO</span></header>
      <h1 style={{ marginBottom: 8 }}>Da conversa à venda</h1>
      <p style={{ color: "#66766e", lineHeight: 1.6 }}>Teste como uma conversa pode se transformar em oportunidade de venda. Todos os contatos, telefones e valores são fictícios. Não há conexão com WhatsApp, Supabase ou IA.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginTop: 24 }}>
        <section style={panel}><h2>Caixa de entrada fictícia</h2><input aria-label="Pesquisar conversas fictícias" placeholder="Buscar conversa..." value={query} onChange={e => setQuery(e.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: 13, border: "1px solid #dce5df", borderRadius: 10, marginBottom: 12 }} />
          {filtered.map(x => <button key={x.id} onClick={() => {setSelected(x.id);setNotice("");setDraftNote("");setHistoryOpen(false);}} style={{ width: "100%", textAlign: "left", background: selected === x.id ? "#eaf5ee" : "#fff", border: "1px solid #dce9e1", borderRadius: 12, padding: 14, marginBottom: 9, color: "#173329" }}><strong>{x.name}</strong><div style={{ fontSize: 13, color: "#69796f", marginTop: 6 }}>{x.message}</div></button>)}
          {filtered.length === 0 && <p>Nenhuma conversa fictícia encontrada.</p>}
        </section>
        <section style={panel}><h2>Conversa selecionada</h2><strong>{chat.name}</strong><p style={{ color: "#69796f" }}>{chat.phone} · número fictício</p><div style={{ background: "#f5f8f6", borderRadius: 14, padding: 16, margin: "20px 0" }}>{chat.message}</div><p><strong>Interesse:</strong> {chat.interest}</p><p><strong>Valor ilustrativo:</strong> {chat.value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p><button style={btn} onClick={create} disabled={items.some(x => x.id === chat.id)}>{items.some(x => x.id === chat.id) ? "Já está no funil" : "+ Criar oportunidade fictícia"}</button>{notice && <p role="status" style={{ color: "#11643f" }}>{notice}</p>}</section>
      </div>
      <section style={{ ...panel, marginTop: 20 }}>
        <h2>Histórico de atendimento · demonstração</h2>
        <p style={{ color: "#69796f" }}>Acompanhe o atendimento de {chat.name} em uma ficha fictícia. As anotações ficam apenas nesta sessão.</p>
        <button style={{ ...btn, background: "#e4f5ec", color: "#11643f" }} onClick={() => setHistoryOpen(!historyOpen)}>{historyOpen ? "Ocultar ficha" : "Ver ficha do cliente"}</button>
        {historyOpen && <div style={{ marginTop: 16, padding: 16, border: "1px solid #dce9e1", borderRadius: 14 }}>
          <h3 style={{ marginTop: 0 }}>{chat.name}</h3>
          <p><strong>Telefone fictício:</strong> {chat.phone}</p>
          <p><strong>Interesse:</strong> {chat.interest}</p>
          <p><strong>Mensagem recebida (exemplo):</strong> {chat.message}</p>
          <p><strong>Situação no funil:</strong> {items.find(x => x.id === chat.id)?.stage ?? "Ainda não virou oportunidade"}</p>
          <h3>Registro de atividades</h3>
          <ol style={{ lineHeight: 1.8 }}>
            <li>Conversa fictícia disponível para demonstração</li>
            {items.some(x => x.id === chat.id) && <li>Oportunidade criada nesta sessão</li>}
            {(notes[chat.id] || []).map((note, index) => <li key={index}>{note}</li>)}
          </ol>
          <form onSubmit={e => { e.preventDefault(); if (!draftNote.trim()) return; setNotes(old => ({...old, [chat.id]: [...(old[chat.id] || []), draftNote.trim()]})); setDraftNote(""); }}>
            <label htmlFor="nota-demo">Nova anotação fictícia</label>
            <textarea id="nota-demo" aria-label="Nova anotação fictícia" value={draftNote} onChange={e => setDraftNote(e.target.value)} maxLength={500} placeholder="Ex.: Cliente pediu mais informações sobre o plano..." style={{ display: "block", width: "100%", boxSizing: "border-box", minHeight: 90, margin: "8px 0 12px", borderRadius: 10, padding: 12, border: "1px solid #dce5df", fontFamily: "inherit" }}/>
            <button style={btn} type="submit">Salvar anotação nesta sessão</button>
          </form>
        </div>}
      </section>
      <section style={{ ...panel, marginTop: 20 }}><h2>Funil conectado à simulação</h2><p style={{ color: "#69796f" }}>{items.length} oportunidades criadas nesta sessão. Atualizar a página reinicia os exemplos.</p><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(205px, 1fr))", gap: 12 }}>{stages.map(stage => <div key={stage} style={{ background: "#eef4f0", borderRadius: 14, padding: 12 }}><h3 style={{ fontSize: 15 }}>{stage} · {items.filter(x => x.stage === stage).length}</h3>{items.filter(x => x.stage === stage).map(item => <article key={item.id} style={{ background: "#fff", padding: 12, borderRadius: 12, marginBottom: 10 }}><strong>{item.name}</strong><p style={{ fontSize: 13 }}>{item.interest}</p><label style={{ fontSize: 13 }}>Mover para<select aria-label={"Etapa de " + item.name} value={item.stage} onChange={e => setItems(current => current.map(x => x.id === item.id ? {...x, stage: e.target.value as Stage} : x))} style={{ display: "block", width: "100%", marginTop: 6, padding: 9, borderRadius: 8, border: "1px solid #dce5df" }}>{stages.map(s => <option key={s}>{s}</option>)}</select></label></article>)}{items.every(x => x.stage !== stage) && <p style={{ fontSize: 13, color: "#69796f" }}>Nenhuma oportunidade.</p>}</div>)}</div></section>
      <div style={{ ...panel, marginTop: 20 }}><strong>Teste seguro</strong><p>Esta rota não envia mensagens, não cadastra clientes reais, não executa IA e não grava dados no banco.</p><button style={{...btn, background:"#fff", color:"#11643f", border:"1px solid #bdd6c7"}} onClick={() => {setItems([]);setSelected(1);setQuery("");setNotes({});setDraftNote("");setHistoryOpen(false);setNotice("Simulação reiniciada.");}}>Reiniciar simulação</button></div>
    </div>
  </main>;
}

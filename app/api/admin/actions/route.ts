import { NextResponse } from "next/server";
import { isDenied, requirePlatformAdmin, writeAudit } from "../_auth";

export const dynamic = "force-dynamic";
const text = (value: unknown, max = 180) => typeof value === "string" ? value.trim().slice(0, max) : "";
const amount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

export async function POST(request: Request) {
  const access = await requirePlatformAdmin(request);
  if (isDenied(access)) return access;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Solicitação inválida." }, { status: 400 });
  const { db, userId } = access;
  let result: { error: { message: string } | null } = { error: null };
  const action = text(body.action, 50);

  if (action === "expense.create") {
    const description = text(body.description);
    const category = text(body.category, 60);
    const value = amount(body.amount);
    if (!description || !category || value === null) return NextResponse.json({ error: "Informe descrição, categoria e valor válido." }, { status: 400 });
    result = await db.from("admin_expenses").insert({ description, category, amount: value, expense_date: text(body.date, 10) || new Date().toISOString().slice(0, 10), created_by: userId });
  } else if (action === "plan.save") {
    const name = text(body.name, 80);
    const value = amount(body.monthly_price);
    if (!name || value === null) return NextResponse.json({ error: "Informe o nome e preço mensal do plano." }, { status: 400 });
    result = await db.from("admin_plans").upsert({ id: text(body.id, 80) || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, monthly_price: value, active: body.active !== false, description: text(body.description, 500), updated_by: userId });
  } else if (action === "ticket.update") {
    const id = text(body.id, 80);
    const status = text(body.status, 30);
    if (!id || !["open", "in_progress", "resolved", "closed"].includes(status)) return NextResponse.json({ error: "Chamado ou situação inválida." }, { status: 400 });
    result = await db.from("admin_support_tickets").update({ status, admin_reply: text(body.reply, 2000), updated_by: userId, updated_at: new Date().toISOString() }).eq("id", id);
  } else if (action === "notification.create") {
    const title = text(body.title, 120);
    const message = text(body.message, 1000);
    if (!title || !message) return NextResponse.json({ error: "Informe título e mensagem." }, { status: 400 });
    result = await db.from("admin_notifications").insert({ title, message, audience: text(body.audience, 40) || "all", created_by: userId });
  } else if (action === "affiliate.create") {
    const name = text(body.name, 120);
    const email = text(body.email, 254).toLowerCase();
    const commission = amount(body.commission_percent);
    if (!name || !email.includes("@") || commission === null || commission > 100) return NextResponse.json({ error: "Informe nome, e-mail e comissão entre 0 e 100%." }, { status: 400 });
    result = await db.from("admin_affiliates").insert({ name, email, commission_percent: commission, status: "active", created_by: userId });
  } else if (action === "settings.save") {
    const key = text(body.key, 80);
    if (!/^[a-z0-9_.-]+$/.test(key)) return NextResponse.json({ error: "Chave de configuração inválida." }, { status: 400 });
    if (JSON.stringify(body.value ?? null).length > 2000) return NextResponse.json({ error: "O valor da configuração excede o limite permitido." }, { status: 400 });
    result = await db.from("admin_platform_settings").upsert({ key, value: body.value ?? null, updated_by: userId, updated_at: new Date().toISOString() });
  } else if (action === "admin.request") {
    const email = text(body.email, 254).toLowerCase();
    if (!email.includes("@")) return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
    result = await db.from("admin_users").upsert({ email, role: "platform_admin", status: "pending_allowlist", created_by: userId }, { onConflict: "email" });
  } else {
    return NextResponse.json({ error: "Ação não reconhecida." }, { status: 400 });
  }
  if (result.error) return NextResponse.json({ error: "Não foi possível salvar. Verifique se a migração administrativa foi aplicada após backup e aprovação." }, { status: 503 });
  await writeAudit(db, userId, action, { record_id: text(body.id, 80) || null });
  return NextResponse.json({ ok: true });
}

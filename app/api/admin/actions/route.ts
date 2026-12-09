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
  } else if (action === "ticket.create") {
    const email = text(body.email, 254).toLowerCase();
    const subject = text(body.subject, 180);
    const content = text(body.message, 4000);
    const organizationId = text(body.organization_id, 80) || null;
    if (!email.includes("@") || !subject || !content || (organizationId && !/^[0-9a-f-]{36}$/i.test(organizationId))) {
      return NextResponse.json({ error: "E-mail, assunto e relato são obrigatórios; ID da empresa deve ser válido." }, { status: 400 });
    }
    result = await db.from("admin_support_tickets").insert({ email, subject, message: content, organization_id: organizationId, status: "open" });
  } else if (action === "notification.create") {
    const title = text(body.title, 120);
    const message = text(body.message, 1000);
    if (!title || !message) return NextResponse.json({ error: "Informe título e mensagem." }, { status: 400 });
    result = await db.from("admin_notifications").insert({ title, message, audience: "admin", created_by: userId });
  } else if (action === "notification.read") {
    const notificationId = text(body.id, 80);
    if (!/^[0-9a-f-]{36}$/i.test(notificationId)) return NextResponse.json({ error: "Notificação inválida." }, { status: 400 });
    result = await db.from("admin_notification_reads").upsert({ notification_id: notificationId, admin_user_id: userId, read_at: new Date().toISOString() }, { onConflict: "notification_id,admin_user_id" });
  } else if (action === "company.set-status") {
    const organizationId = text(body.organization_id, 80);
    const status = text(body.status, 20);
    const reason = text(body.reason, 500);
    if (body.confirmed !== true) return NextResponse.json({ error: "Confirme a alteração antes de continuar." }, { status: 400 });
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !["active", "suspended"].includes(status) || reason.length < 3) {
      return NextResponse.json({ error: "Empresa, situação e justificativa são obrigatórias." }, { status: 400 });
    }
    const { error } = await db.rpc("admin_set_company_status", {
      p_organization_id: organizationId, p_status: status, p_reason: reason, p_actor_id: userId,
    });
    result = { error: error ? { message: error.message } : null };
  } else if (action === "commission.create") {
    const affiliateId = text(body.affiliate_id, 80);
    const organizationId = text(body.organization_id, 80) || null;
    const value = amount(body.amount);
    const period = text(body.period_start, 10);
    if (!/^[0-9a-f-]{36}$/i.test(affiliateId) || (organizationId && !/^[0-9a-f-]{36}$/i.test(organizationId)) || value === null || !/^\d{4}-\d{2}-\d{2}$/.test(period)) {
      return NextResponse.json({ error: "Afiliado, valor e período válidos são obrigatórios." }, { status: 400 });
    }
    result = await db.from("admin_commissions").insert({ affiliate_id: affiliateId, organization_id: organizationId, amount: value, period_start: period, status: "pending" });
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
  if (action !== "company.set-status") await writeAudit(db, userId, action, { record_id: text(body.id, 80) || null });
  return NextResponse.json({ ok: true });
}

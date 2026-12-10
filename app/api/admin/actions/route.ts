import { NextResponse } from "next/server";
import { isDenied, requirePlatformAdmin } from "../_auth";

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
  const audited = async (payload: Record<string, unknown>) => {
    try {
      return await db.rpc("admin_write_audited_action", {
        p_actor_id: userId, p_action: action, p_payload: payload,
      });
    } catch {
      return { error: { message: "ADMIN_AUDITED_ACTION_FAILED" } };
    }
  };

  if (action === "expense.create") {
    const description = text(body.description);
    const category = text(body.category, 60);
    const value = amount(body.amount);
    if (!description || !category || value === null) return NextResponse.json({ error: "Informe descrição, categoria e valor válido." }, { status: 400 });
    result = await audited({ description, category, amount: value, expense_date: text(body.date, 10) || new Date().toISOString().slice(0, 10) });
  } else if (action === "plan.save") {
    const id = text(body.id, 80);
    const name = text(body.name, 80);
    const value = amount(body.monthly_price);
    if (!["Inicial", "Profissional", "Empresarial"].includes(id) || !name || value === null) {
      return NextResponse.json({ error: "Escolha um dos planos suportados e informe nome e preço válido." }, { status: 400 });
    }
    result = await audited({ id, name, monthly_price: value, active: body.active !== false, description: text(body.description, 500) });
  } else if (action === "ticket.update") {
    const id = text(body.id, 80);
    const status = text(body.status, 30);
    if (!id || !["open", "in_progress", "resolved", "closed"].includes(status)) return NextResponse.json({ error: "Chamado ou situação inválida." }, { status: 400 });
    result = await audited({ id, status, admin_reply: text(body.reply, 2000) });
  } else if (action === "ticket.create") {
    const email = text(body.email, 254).toLowerCase();
    const subject = text(body.subject, 180);
    const content = text(body.message, 4000);
    const organizationId = text(body.organization_id, 80) || null;
    if (!email.includes("@") || !subject || !content || (organizationId && !/^[0-9a-f-]{36}$/i.test(organizationId))) {
      return NextResponse.json({ error: "E-mail, assunto e relato são obrigatórios; ID da empresa deve ser válido." }, { status: 400 });
    }
    result = await audited({ email, subject, message: content, organization_id: organizationId });
  } else if (action === "notification.create") {
    const title = text(body.title, 120);
    const message = text(body.message, 1000);
    if (!title || !message) return NextResponse.json({ error: "Informe título e mensagem." }, { status: 400 });
    result = await audited({ title, message, audience: "admin" });
  } else if (action === "notification.read") {
    const notificationId = text(body.id, 80);
    if (!/^[0-9a-f-]{36}$/i.test(notificationId)) return NextResponse.json({ error: "Notificação inválida." }, { status: 400 });
    result = await audited({ notification_id: notificationId });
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
  } else if (action === "affiliate.assign-company") {
    const affiliateId = text(body.affiliate_id, 80);
    const organizationId = text(body.organization_id, 80);
    if (!/^[0-9a-f-]{36}$/i.test(affiliateId) || !/^[0-9a-f-]{36}$/i.test(organizationId)) {
      return NextResponse.json({ error: "Informe um afiliado e uma empresa válidos." }, { status: 400 });
    }
    result = await audited({ affiliate_id: affiliateId, organization_id: organizationId });
  } else if (action === "commission.calculate") {
    const paymentId = text(body.payment_id, 80);
    if (!/^[0-9a-f-]{36}$/i.test(paymentId)) return NextResponse.json({ error: "Informe um pagamento confirmado válido." }, { status: 400 });
    try {
      result = await db.rpc("admin_calculate_commission", { p_payment_id: paymentId, p_actor_id: userId });
    } catch {
      result = { error: { message: "ADMIN_COMMISSION_CALCULATION_FAILED" } };
    }
  } else if (action === "commission.approve") {
    const commissionId = text(body.commission_id, 80);
    if (body.confirmed !== true) return NextResponse.json({ error: "Confirme a aprovação da comissão." }, { status: 400 });
    if (!/^[0-9a-f-]{36}$/i.test(commissionId)) return NextResponse.json({ error: "Comissão inválida." }, { status: 400 });
    try {
      result = await db.rpc("admin_approve_commission", { p_commission_id: commissionId, p_actor_id: userId });
    } catch {
      result = { error: { message: "ADMIN_COMMISSION_APPROVAL_FAILED" } };
    }
  } else if (action === "notification.prepare-external") {
    const organizationId = text(body.organization_id, 80);
    const channel = text(body.channel, 20);
    const title = text(body.title, 120);
    const message = text(body.message, 1000);
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !["email", "whatsapp"].includes(channel) || !title || !message) {
      return NextResponse.json({ error: "Empresa, canal, título e mensagem são obrigatórios." }, { status: 400 });
    }
    result = await audited({ organization_id: organizationId, channel, title, message });
  } else if (action === "affiliate.create") {
    const name = text(body.name, 120);
    const email = text(body.email, 254).toLowerCase();
    const commission = amount(body.commission_percent);
    if (!name || !email.includes("@") || commission === null || commission > 100) return NextResponse.json({ error: "Informe nome, e-mail e comissão entre 0 e 100%." }, { status: 400 });
    result = await audited({ name, email, commission_percent: commission });
  } else if (action === "settings.save") {
    const key = text(body.key, 80);
    if (!/^[a-z0-9_.-]+$/.test(key)) return NextResponse.json({ error: "Chave de configuração inválida." }, { status: 400 });
    if (JSON.stringify(body.value ?? null).length > 2000) return NextResponse.json({ error: "O valor da configuração excede o limite permitido." }, { status: 400 });
    result = await audited({ key, value: body.value ?? null });
  } else if (action === "admin.request") {
    const email = text(body.email, 254).toLowerCase();
    const role = text(body.role, 20);
    if (!email.includes("@") || !["support", "finance", "analyst"].includes(role)) {
      return NextResponse.json({ error: "Informe e-mail e perfil de solicitação válidos." }, { status: 400 });
    }
    result = await audited({ email, role });
  } else {
    return NextResponse.json({ error: "Ação não reconhecida." }, { status: 400 });
  }
  if (result.error) return NextResponse.json({ error: "Não foi possível salvar. Verifique se a migração administrativa foi aplicada após backup e aprovação." }, { status: 503 });
  return NextResponse.json({ ok: true });
}

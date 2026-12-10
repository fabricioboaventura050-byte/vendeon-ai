import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, organizationAccess, record } from "@/app/lib/whatsapp-server";
export async function GET(request: NextRequest) {
  try {
    const organizationId = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, organizationId);
    const { data, error } = await db.from("whatsapp_conversations").select("*").eq("organization_id", organizationId)
      .order("updated_at", { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ conversations: data ?? [] });
  } catch (error) { return apiError(error); }
}
export async function PATCH(request: NextRequest) {
  try {
    const body = record(await request.json().catch(() => null));
    const organizationId = typeof body.organization_id === "string" ? body.organization_id : "";
    const { db, user } = await organizationAccess(request, organizationId, ["owner", "admin", "agent"]);
    const conversationId = typeof body.conversation_id === "string" ? body.conversation_id : "";
    if (!conversationId) throw new ApiError(400, "Conversa obrigatória.");
    const { data: conversation, error: lookupError } = await db.from("whatsapp_conversations").select("id,organization_id")
      .eq("id", conversationId).eq("organization_id", organizationId).maybeSingle();
    if (lookupError || !conversation) throw new ApiError(404, "Conversa não encontrada.");
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.action === "assign" || body.action === "transfer") {
      const assignee = body.assigned_to === null ? null : typeof body.assigned_to === "string" ? body.assigned_to : "";
      if (assignee) {
        const { data: member } = await db.from("organization_members").select("user_id")
          .eq("organization_id", organizationId).eq("user_id", assignee).maybeSingle();
        if (!member) throw new ApiError(400, "Funcionário não pertence a esta empresa.");
      }
      patch.assigned_to = assignee || null; patch.state = "open";
    } else if (body.action === "resolve") patch.state = "resolved";
    else if (body.action === "reopen") patch.state = "open";
    else if (body.action === "agent") {
      if (!["VICK AI", "ALFA AI", "NEXUS AI"].includes(String(body.ai_agent))) throw new ApiError(400, "Agente inválido.");
      patch.ai_agent = body.ai_agent; patch.handling_mode = "human";
    } else if (body.action === "mode") {
      if (body.handling_mode !== "human" && body.handling_mode !== "ai") throw new ApiError(400, "Modo inválido.");
      if (body.handling_mode === "ai" && process.env.WHATSAPP_AI_ENABLED !== "true") throw new ApiError(403, "Atendimento por IA permanece desativado.");
      patch.handling_mode = body.handling_mode;
    } else throw new ApiError(400, "Ação inválida.");
    const { data, error } = await db.from("whatsapp_conversations").update(patch)
      .eq("id", conversationId).eq("organization_id", organizationId).select("*").single();
    if (error) throw error;
    return NextResponse.json({ conversation: data, updated_by: user.id });
  } catch (error) { return apiError(error); }
}

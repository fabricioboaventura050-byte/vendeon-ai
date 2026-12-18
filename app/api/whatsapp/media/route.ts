import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, decryptToken, graphVersion, organizationAccess, record } from "@/app/lib/whatsapp-server";
export const runtime = "nodejs";
const ALLOWED = new Set(["image/jpeg","image/png","image/webp","audio/aac","audio/mp4","audio/mpeg","audio/amr","audio/ogg","video/mp4","video/3gpp","application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","text/plain"]);
export async function POST(request: NextRequest) {
  try {
    if (process.env.WHATSAPP_SEND_ENABLED !== "true") throw new ApiError(403, "Upload para a Meta desativado.");
    const form = await request.formData();
    const org = typeof form.get("organization_id") === "string" ? String(form.get("organization_id")) : "";
    const accountId = typeof form.get("account_id") === "string" ? String(form.get("account_id")) : "";
    const { db } = await organizationAccess(request, org, ["owner","admin","agent"]);
    const { data: account } = await db.from("whatsapp_accounts").select("id,phone_number_id,connection_status").eq("id", accountId).eq("organization_id", org).maybeSingle();
    if (!account) throw new ApiError(404, "Número conectado não encontrado.");
    if (account.connection_status !== "connected") throw new ApiError(409, "Conclua o registro do número antes de enviar mídia.");
    const { data: secret } = await db.from("whatsapp_secrets").select("encrypted_access_token").eq("account_id", account.id).maybeSingle();
    if (!secret) throw new ApiError(503, "Credencial da Meta não encontrada.");
    const file = form.get("file");
    if (!(file instanceof File) || file.size < 1 || file.size > 16 * 1024 * 1024) throw new ApiError(400, "Arquivo inválido ou acima do limite de 16 MB.");
    if (!ALLOWED.has(file.type)) throw new ApiError(415, "Formato de mídia não permitido.");
    const data = new FormData();
    data.set("messaging_product", "whatsapp");
    data.set("type", file.type);
    data.set("file", file, file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120));
    const response = await fetch(`https://graph.facebook.com/${graphVersion()}/${account.phone_number_id}/media`, {
      method: "POST", headers: { Authorization: `Bearer ${decryptToken(secret.encrypted_access_token, account.id)}` }, body: data, cache: "no-store",
    });
    const result = record(await response.json().catch(() => ({})));
    if (!response.ok || typeof result.id !== "string") throw new ApiError(502, "A Meta não aceitou o arquivo.");
    return NextResponse.json({ id: result.id, mime_type: file.type, filename: file.name.slice(0, 240) }, { status: 201 });
  } catch (error) { return apiError(error); }
}

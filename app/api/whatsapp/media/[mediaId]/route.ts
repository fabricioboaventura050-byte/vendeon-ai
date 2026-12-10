import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, decryptToken, graphRequest, organizationAccess, record } from "@/app/lib/whatsapp-server";
export const runtime = "nodejs";
export async function GET(request: NextRequest, context: { params: Promise<{ mediaId: string }> }) {
  try {
    const { mediaId } = await context.params;
    const org = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, org);
    const { data: message } = await db.from("whatsapp_messages").select("account_id,media_mime_type,media_filename")
      .eq("organization_id", org).eq("media_id", mediaId).not("media_id", "is", null).limit(1).maybeSingle();
    if (!message) throw new ApiError(404, "Mídia não encontrada.");
    const { data: secret } = await db.from("whatsapp_secrets").select("encrypted_access_token").eq("account_id", message.account_id).maybeSingle();
    if (!secret) throw new ApiError(503, "Credencial da Meta indisponível.");
    const token = decryptToken(secret.encrypted_access_token, String(message.account_id));
    const meta = record(await graphRequest(mediaId, token));
    if (typeof meta.url !== "string") throw new ApiError(502, "A Meta não retornou a mídia.");
    const mediaUrl = new URL(meta.url);
    if (mediaUrl.protocol !== "https:" || !/(^|\.)fbcdn\.net$|(^|\.)fbsbx\.com$/.test(mediaUrl.hostname)) throw new ApiError(502, "Host de mídia da Meta não permitido.");
    const response = await fetch(mediaUrl, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", redirect: "error" });
    if (!response.ok || !response.body) throw new ApiError(502, "Não foi possível baixar a mídia da Meta.");
    const size = Number(response.headers.get("content-length") ?? 0);
    if (size > 100 * 1024 * 1024) throw new ApiError(413, "Mídia acima de 100 MB.");
    return new NextResponse(response.body, { headers: {
      "Content-Type": message.media_mime_type ?? response.headers.get("content-type") ?? "application/octet-stream",
      "Content-Disposition": `inline; filename="${String(message.media_filename ?? "whatsapp-media").replace(/[^\w.-]/g, "_")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) { return apiError(error); }
}

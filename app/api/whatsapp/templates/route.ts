import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, decryptToken, graphRequest, organizationAccess } from "@/app/lib/whatsapp-server";
export async function GET(request: NextRequest) {
  try {
    const organizationId = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, organizationId);
    const accountId = request.nextUrl.searchParams.get("account_id") ?? "";
    const { data: account } = await db.from("whatsapp_accounts").select("id,business_account_id")
      .eq("id", accountId).eq("organization_id", organizationId).maybeSingle();
    if (!account) throw new ApiError(404, "Número conectado não encontrado.");
    const { data: secret } = await db.from("whatsapp_secrets").select("encrypted_access_token").eq("account_id", account.id).maybeSingle();
    if (!secret) throw new ApiError(503, "Credencial da Meta indisponível.");
    const token = decryptToken(secret.encrypted_access_token, account.id);
    const result = await graphRequest(`${account.business_account_id}/message_templates?fields=id,name,language,category,status,components&limit=100`, token);
    const templates = Array.isArray(result.data) ? result.data : [];
    for (const item of templates) {
      if (typeof item !== "object" || item === null) continue;
      const t = item as Record<string, unknown>;
      await db.from("whatsapp_templates").upsert({
        organization_id: organizationId, account_id: account.id, meta_template_id: t.id ?? null,
        name: t.name, language: t.language, category: t.category, status: t.status,
        components: t.components ?? [], synced_at: new Date().toISOString(),
      }, { onConflict: "account_id,name,language" });
    }
    return NextResponse.json({ templates });
  } catch (error) { return apiError(error); }
}

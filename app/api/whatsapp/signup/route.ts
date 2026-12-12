import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, graphRequest, graphVersion, organizationAccess, record, encryptToken, decryptToken } from "@/app/lib/whatsapp-server";

export const runtime = "nodejs";
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export async function POST(request: NextRequest) {
  try {
    const body = record(await request.json().catch(() => null));
    const organizationId = typeof body.organization_id === "string" ? body.organization_id : "";
    const access = await organizationAccess(request, organizationId, ["owner", "admin"]);
    if (body.action === "register") {
      const accountId = typeof body.account_id === "string" ? body.account_id : "";
      const pin = typeof body.pin === "string" ? body.pin : "";
      if (!/^[0-9a-f-]{36}$/i.test(accountId) || !/^\d{6}$/.test(pin))
        throw new ApiError(400, "Informe um PIN de verificação em duas etapas com 6 dígitos.");
      const { data: account } = await access.db.from("whatsapp_accounts")
        .select("id,business_account_id,phone_number_id,connection_status")
        .eq("id", accountId).eq("organization_id", organizationId).maybeSingle();
      if (!account) throw new ApiError(404, "Número conectado não encontrado.");
      const { data: secret } = await access.db.from("whatsapp_secrets")
        .select("encrypted_access_token").eq("account_id", account.id).maybeSingle();
      if (!secret) throw new ApiError(503, "Credencial da Meta não encontrada.");
      const token = decryptToken(secret.encrypted_access_token, account.id);
      await graphRequest(`${account.business_account_id}/subscribed_apps`, token, { method: "POST" });
      await graphRequest(`${account.phone_number_id}/register`, token, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", pin }),
      });
      const { error } = await access.db.from("whatsapp_accounts").update({
        connection_status: "connected", last_health_check_at: new Date().toISOString(),
        last_error_code: null, last_error_at: null, updated_at: new Date().toISOString(),
      }).eq("id", account.id).eq("organization_id", organizationId);
      if (error) throw new ApiError(503, "Número registrado, mas não foi possível atualizar o estado da conexão.");
      return NextResponse.json({ registered: true });
    }
    if (body.action === "begin") {
      const state = randomBytes(32).toString("base64url");
      const { error } = await access.db.from("whatsapp_signup_states").insert({
        organization_id: organizationId,
        state_hash: digest(state),
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        created_by: access.user.id,
      });
      if (error) throw new ApiError(503, "Não foi possível iniciar o cadastro.");
      return NextResponse.json({ state, expires_in: 600 });
    }
    if (body.action !== "complete") throw new ApiError(400, "Ação inválida.");
    const state = typeof body.state === "string" ? body.state : "";
    const code = typeof body.code === "string" ? body.code : "";
    const phoneId = typeof body.phone_number_id === "string" ? body.phone_number_id : "";
    const wabaId = typeof body.business_account_id === "string" ? body.business_account_id : "";
    if (!state || !code || !/^\d{5,30}$/.test(phoneId) || !/^\d{5,30}$/.test(wabaId)) throw new ApiError(400, "Dados de cadastro incompletos.");
    const { data: stateRow, error: stateError } = await access.db.from("whatsapp_signup_states")
      .select("id").eq("organization_id", organizationId).eq("state_hash", digest(state))
      .is("consumed_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (stateError || !stateRow) throw new ApiError(403, "Estado de cadastro expirado ou inválido.");
    const consumed = await access.db.from("whatsapp_signup_states").update({ consumed_at: new Date().toISOString() })
      .eq("id", stateRow.id).is("consumed_at", null).select("id").maybeSingle();
    if (consumed.error || !consumed.data) throw new ApiError(403, "Estado de cadastro já utilizado.");

    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    if (!appId || !appSecret) throw new ApiError(503, "Embedded Signup ainda não configurado.");
    if (body.is_coexistence !== true) throw new ApiError(400, "Somente a conexão oficial por coexistência está habilitada.");
    const url = new URL(`https://graph.facebook.com/${graphVersion()}/oauth/access_token`);
    url.search = new URLSearchParams({ client_id: appId, client_secret: appSecret, code }).toString();
    const tokenResponse = await fetch(url, { cache: "no-store" });
    const tokenResult = record(await tokenResponse.json().catch(() => null));
    if (!tokenResponse.ok) throw new ApiError(502, "A Meta não autorizou a conclusão do cadastro.");
    if (typeof tokenResult.access_token !== "string") throw new ApiError(502, "A Meta não retornou uma credencial válida.");
    const token = tokenResult.access_token;
    const details = record(await graphRequest(`${phoneId}?fields=id,display_phone_number,verified_name,whatsapp_business_account,is_on_biz_app,platform_type`, token));
    const returnedWaba = record(details.whatsapp_business_account).id;
    if (details.id !== phoneId || returnedWaba !== wabaId) throw new ApiError(403, "O número não pertence à conta comercial informada.");
    if (details.is_on_biz_app !== true || details.platform_type !== "CLOUD_API")
      throw new ApiError(409, "A Meta não confirmou que este número está conectado simultaneamente ao WhatsApp Business App e à Cloud API.");
    // Coexistence numbers are already registered by Meta. Subscribe before persistence and never call /register.
    try { await graphRequest(`${wabaId}/subscribed_apps`, token, { method: "POST" }); }
    catch { throw new ApiError(502, "A Meta não confirmou a assinatura de webhooks do número."); }
    const accountFields = {
      organization_id: organizationId, business_account_id: wabaId, phone_number_id: phoneId,
      display_phone_number: details.display_phone_number ?? null, verified_name: details.verified_name ?? null,
      api_version: graphVersion(), connection_status: "connected", last_health_check_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { data: existingAccount } = await access.db.from("whatsapp_accounts")
      .select("id,organization_id").eq("phone_number_id", phoneId).maybeSingle();
    if (existingAccount && existingAccount.organization_id !== organizationId)
      throw new ApiError(409, "Esse número já está conectado a outra empresa.");
    let account: Record<string, unknown> | null = null;
    if (existingAccount) {
      const result = await access.db.from("whatsapp_accounts").update(accountFields).eq("id", existingAccount.id)
        .eq("organization_id", organizationId).select("id,organization_id,phone_number_id,display_phone_number,verified_name,connection_status").single();
      if (result.error) throw new ApiError(503, "Não foi possível atualizar o número conectado.");
      account = result.data;
    } else {
      const result = await access.db.from("whatsapp_accounts").insert(accountFields)
        .select("id,organization_id,phone_number_id,display_phone_number,verified_name,connection_status").single();
      if (!result.error) account = result.data;
      else {
        const race = await access.db.from("whatsapp_accounts").select("id,organization_id")
          .eq("phone_number_id", phoneId).maybeSingle();
        if (!race.data || race.data.organization_id !== organizationId) throw new ApiError(409, "Esse número já está conectado a outra empresa.");
        const retry = await access.db.from("whatsapp_accounts").update(accountFields).eq("id", race.data.id)
          .eq("organization_id", organizationId).select("id,organization_id,phone_number_id,display_phone_number,verified_name,connection_status").single();
        if (retry.error) throw new ApiError(503, "Não foi possível concluir a conexão do número.");
        account = retry.data;
      }
    }
    if (!account || typeof account.id !== "string") throw new ApiError(503, "Conta WhatsApp não pôde ser salva.");
    const secret = await access.db.from("whatsapp_secrets").upsert({
      account_id: account.id, encrypted_access_token: encryptToken(token, String(account.id)),
      token_expires_at: typeof tokenResult.expires_in === "number" ? new Date(Date.now() + tokenResult.expires_in * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    });
    if (secret.error) throw new ApiError(503, "A conexão foi criada, mas a credencial não pôde ser armazenada.");
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) { return apiError(error); }
}

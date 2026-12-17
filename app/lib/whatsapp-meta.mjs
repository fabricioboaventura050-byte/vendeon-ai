import { createHmac, timingSafeEqual } from "node:crypto";

export function resolveGraphVersion(version = "v27.0") {
  if (!/^v\d+\.\d+$/.test(version)) throw new Error("Invalid Meta Graph API version");
  return version;
}
export function verifyMetaSignature(rawBody, signature, appSecret) {
  if (typeof rawBody !== "string" || typeof signature !== "string" || !/^sha256=[a-fA-F0-9]{64}$/.test(signature) || !appSecret) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  const supplied = Buffer.from(signature.slice(7), "hex");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
export function normalizeStatus(current, next) {
  const rank = { accepted: 0, sent: 1, delivered: 2, read: 3, failed: 3, received: 3 };
  if (!(next in rank) || !(current in rank)) return false;
  if (current === "read" || current === "failed" || current === "received") return current === next;
  return rank[next] >= rank[current];
}
export function buildMessagePayload({ to, type, text, media, template }) {
  const payload = { messaging_product: "whatsapp", recipient_type: "individual", to, type };
  if (type === "text") payload.text = { body: text, preview_url: false };
  else if (type === "image" || type === "video" || type === "document") payload[type] = media;
  else if (type === "audio") payload.audio = media;
  else if (type === "template") payload.template = template;
  else throw new Error("Unsupported WhatsApp message type");
  return payload;
}
export async function requestGraph(path, token, { version = "v27.0", init = {}, fetchImpl = fetch } = {}) {
  const graphVersion = resolveGraphVersion(version);
  if (!/^\d+(?:\/(?:messages|subscribed_apps|phone_numbers|message_templates))?(?:\?fields=[a-z_]+(?:,[a-z_]+)*(?:&limit=100)?)?$/.test(path)) throw new Error("Invalid Graph API path");
  const response = await fetchImpl(`https://graph.facebook.com/${graphVersion}/${path.replace(/^\//, "")}`, {
    ...init, redirect: "error", headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) }, cache: "no-store",
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = "Meta Cloud API request failed";
    const error = new Error(message);
    error.status = response.status === 429 ? 503 : 502;
    throw error;
  }
  return body;
}
export function extractWebhookChanges(payload) {
  if (payload?.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) return [];
  const result = [];
  for (const entry of payload.entry) for (const change of entry?.changes ?? []) {
    if (change?.field === "messages" && typeof change?.value?.metadata?.phone_number_id === "string")
      result.push({ phoneNumberId: change.value.metadata.phone_number_id, value: change.value });
  }
  return result;
}

export function parseEmbeddedSignupMessage(origin, rawData) {
  let host;
  try { const url = new URL(origin); if (url.protocol !== "https:" || url.port) return null; host = url.hostname; } catch { return null; }
  if (host !== "facebook.com" && !host.endsWith(".facebook.com")) return null;
  let message = rawData;
  if (typeof message === "string") {
    try { message = JSON.parse(message); } catch { return null; }
  }
  if (!message || typeof message !== "object" || message.type !== "WA_EMBEDDED_SIGNUP") return null;
  const data = message.data && typeof message.data === "object" ? message.data : {};
  const ids = data.messaging_account_ids;
  const event = typeof message.event === "string" ? message.event : "";
  const isCoexistence = event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" &&
    data.is_on_biz_app === true && Array.isArray(ids) && ids.length === 1 &&
    typeof ids[0] === "string" && /^\d+$/.test(ids[0]) && !("waba_id" in data);
  return {
    event,
    phoneNumberId: typeof data.phone_number_id === "string" ? data.phone_number_id : null,
    businessAccountId: typeof data.waba_id === "string" ? data.waba_id : isCoexistence ? ids[0] : null,
    isCoexistence,
    businessId: typeof data.business_id === "string" ? data.business_id : null,
  };
}

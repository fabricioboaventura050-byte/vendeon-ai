import { recordMonitoringEvent } from "../monitoring/telemetry.mjs";

export function extractBearerToken(authorization) {
  if (typeof authorization !== "string") return null;
  const match = /^Bearer[ \t]+([^\s,]+)$/i.exec(authorization.trim());
  return match?.[1] || null;
}

// Supabase getUser validates the bearer with the Auth server on every request,
// so expired and revoked sessions fail closed instead of trusting local JWT data.
export async function verifyBearerSession(authorization, authClient, requestId) {
  const token = extractBearerToken(authorization);
  if (!token) {
    recordMonitoringEvent({ event: "auth.session_rejected", requestId, status: 401, code: "BEARER_MISSING" });
    return { ok: false, status: 401, reason: "invalid" };
  }
  if (!authClient?.auth || typeof authClient.auth.getUser !== "function") {
    recordMonitoringEvent({ event: "system.failure", requestId, status: 503, code: "AUTH_CLIENT_UNAVAILABLE" });
    return { ok: false, status: 503, reason: "unavailable" };
  }
  try {
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data?.user?.id) {
      recordMonitoringEvent({ event: "auth.session_rejected", requestId, status: 401, code: "SESSION_INVALID" });
      return { ok: false, status: 401, reason: "invalid" };
    }
    return { ok: true, user: data.user, token };
  } catch {
    recordMonitoringEvent({ event: "system.failure", requestId, status: 503, code: "AUTH_VALIDATION_UNAVAILABLE" });
    return { ok: false, status: 503, reason: "unavailable" };
  }
}

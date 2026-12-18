import { createHash } from "node:crypto";
import { recordMonitoringEvent, recordUsageThresholdAlert } from "../monitoring/telemetry.mjs";

const ALLOWED_SCOPES = new Set(["messages_read", "billing_manager", "intelligence_simulation"]);

export function hashRateLimitSubject(subject) {
  if (typeof subject !== "string" || subject.length < 1 || subject.length > 512) return null;
  return createHash("sha256").update(subject, "utf8").digest("hex");
}

export async function consumeDistributedRateLimit(client, { subject, scope, limit, windowSeconds }) {
  const keyHash = hashRateLimitSubject(subject);
  if (!keyHash || !ALLOWED_SCOPES.has(scope) || !Number.isInteger(limit) || !Number.isInteger(windowSeconds)) {
    return { status: "unavailable" };
  }
  if (!client || typeof client.rpc !== "function") {
    recordMonitoringEvent({ event: "request.rate_limit_unavailable", status: 503, code: "RPC_CLIENT_MISSING" });
    return { status: "unavailable" };
  }
  try {
    const { data, error } = await client.rpc("consume_vendeon_api_rate_limit", {
      p_key_hash: keyHash,
      p_scope: scope,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    const result = Array.isArray(data) ? data[0] : data;
    if (error || typeof result?.allowed !== "boolean") {
      recordMonitoringEvent({ event: "request.rate_limit_unavailable", status: 503, code: "RPC_FAILED" });
      return { status: "unavailable" };
    }
    const remaining = result.remaining;
    const retryAfterSeconds = result.retry_after_seconds;
    if (!Number.isInteger(remaining) || remaining < 0 || !Number.isInteger(retryAfterSeconds) || retryAfterSeconds < 0) {
      recordMonitoringEvent({ event: "request.rate_limit_unavailable", status: 503, code: "RPC_INVALID_RESPONSE" });
      return { status: "unavailable" };
    }
    if (!result.allowed) {
      recordMonitoringEvent({ event: "request.rate_limited", status: 429, code: scope.toUpperCase() });
      return { status: "limited", remaining, retryAfterSeconds: Math.max(1, retryAfterSeconds) };
    }
    if (remaining === limit - Math.ceil(limit * 0.8)) recordUsageThresholdAlert({ used: limit - remaining, limit });
    return { status: "allowed", remaining, retryAfterSeconds: 0 };
  } catch {
    recordMonitoringEvent({ event: "request.rate_limit_unavailable", status: 503, code: "RPC_EXCEPTION" });
    return { status: "unavailable" };
  }
}

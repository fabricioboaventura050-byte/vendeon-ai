import { randomUUID } from "node:crypto";

const EVENT_SEVERITY = Object.freeze({
  "auth.session_rejected": "warn",
  "request.rate_limited": "warn",
  "request.rate_limit_unavailable": "error",
  "provider.failure": "error",
  "system.failure": "error",
  "system.recovered": "info",
  "usage.threshold": "warn",
  "health.check": "info",
});

export function createMonitoringRequestId() {
  return randomUUID();
}

export function recordMonitoringEvent(input, sink = console) {
  if (!input || !Object.hasOwn(EVENT_SEVERITY, input.event)) return false;
  const event = {
    service: "vendeon-ai",
    type: "monitoring_event",
    event: input.event,
    severity: EVENT_SEVERITY[input.event],
    timestamp: new Date().toISOString(),
    request_id: createMonitoringRequestId(),
  };
  if (Number.isInteger(input.status) && input.status >= 100 && input.status <= 599) event.status = input.status;
  if (Number.isFinite(input.durationMs) && input.durationMs >= 0) event.duration_ms = Math.min(600_000, Math.round(input.durationMs));
  if (typeof input.code === "string" && /^[A-Z0-9_]{1,48}$/.test(input.code)) event.code = input.code;
  if (Number.isInteger(input.usagePercent) && input.usagePercent >= 0 && input.usagePercent <= 100) event.usage_percent = input.usagePercent;
  const output = JSON.stringify(event);
  if (event.severity === "error") sink.error(output);
  else if (event.severity === "warn") sink.warn(output);
  else sink.info(output);
  return true;
}

export function recordUsageThresholdAlert({ used, limit, thresholdPercent = 80 }, sink = console) {
  if (!Number.isFinite(used) || used < 0 || !Number.isFinite(limit) || limit <= 0 ||
    !Number.isInteger(thresholdPercent) || thresholdPercent < 1 || thresholdPercent > 100) return false;
  const usagePercent = Math.min(100, Math.floor((used / limit) * 100));
  if (usagePercent < thresholdPercent) return false;
  return recordMonitoringEvent({
    event: "usage.threshold",
    code: `USAGE_THRESHOLD_${thresholdPercent}`,
    usagePercent,
  }, sink);
}

export const MEDIA_TYPES = new Set(["text", "image", "audio", "video", "document", "template"]);
export function isWithinServiceWindow(lastInboundAt, now = Date.now()) {
  if (!lastInboundAt) return false;
  const time = Date.parse(lastInboundAt);
  return Number.isFinite(time) && time <= now && now - time < 24 * 60 * 60 * 1000;
}
export function maySendTemplate({ approved, consent, revoked }) { return approved === true && consent === true && revoked !== true; }
export function isValidMetaStatusTransition(current, next) {
  const rank = { accepted: 0, sent: 1, delivered: 2, read: 3, failed: 3, received: 3 };
  if (!(next in rank) || !(current in rank)) return false;
  if (current === "read" || current === "failed" || current === "received") return current === next;
  return rank[next] >= rank[current];
}
export function isWithinBusinessHours(schedule, timeZone, date = new Date()) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  } catch { return false; }
  const get = type => parts.find(p => p.type === type)?.value;
  const dayIndex = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[get("weekday")];
  const now = `${get("hour")}:${get("minute")}`;
  const intervals = schedule?.[dayIndex];
  return Array.isArray(intervals) && intervals.some(i => i && now >= i.open && now < i.close);
}

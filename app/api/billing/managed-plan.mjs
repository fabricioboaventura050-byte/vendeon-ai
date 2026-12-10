export const BILLING_PLAN_CODES = Object.freeze(["Inicial", "Profissional", "Empresarial"]);

export function managedPlanFromRow(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  if (!BILLING_PLAN_CODES.includes(row.id) || row.active !== true) return null;
  if (typeof row.name !== "string" || !row.name.trim()) return null;
  const amount = Number(row.monthly_price);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { code: row.id, name: row.name.trim(), label: `VENDEON AI ${row.name.trim()}`, amount };
}

export const BILLING_PLAN_CODES: readonly ["Inicial", "Profissional", "Empresarial"];
export function managedPlanFromRow(
  row: unknown,
): { code: "Inicial" | "Profissional" | "Empresarial"; name: string; label: string; amount: number } | null;

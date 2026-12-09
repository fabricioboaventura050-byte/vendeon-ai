import { NextResponse } from "next/server";
import { isDenied, requirePlatformAdmin } from "../_auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await requirePlatformAdmin(request);
  if (isDenied(access)) return access;
  const { db } = access;

  const read = async (table: string, columns = "*") => {
    const { data, error } = await db.from(table).select(columns).limit(5000);
    return error ? { data: [], available: false, reason: "Tabela administrativa ainda não instalada" } : { data: data ?? [], available: true };
  };
  const names = ["organizations", "customers", "simulated_subscriptions", "billing_contracts", "billing_payments", "admin_plans", "admin_expenses", "admin_ai_usage", "admin_whatsapp_status", "admin_affiliates", "admin_commissions", "admin_support_tickets", "admin_notifications", "admin_platform_settings", "admin_audit_logs", "admin_users"];
  const entries = await Promise.all(names.map(async (name) => [name, await read(name)] as const));
  const datasets = Object.fromEntries(entries);
  const rows = (table: string) => datasets[table]?.data ?? [];
  const subscriptions = [
    ...rows("billing_contracts").map((item: any) => ({ ...item, billing_mode: "Asaas sandbox" })),
    ...rows("simulated_subscriptions").map((item: any) => ({ ...item, billing_mode: "Simulação", amount: item.monthly_price })),
  ];
  const payments = rows("billing_payments");
  const paid = payments.filter((item: any) => ["paid", "received", "confirmed", "RECEIVED", "CONFIRMED"].includes(String(item.status)));
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const revenue = (from: Date) => paid.filter((item: any) => new Date(item.paid_at ?? item.created_at) >= from)
    .reduce((sum: number, item: any) => sum + Number(item.amount ?? 0), 0);
  const expenses = rows("admin_expenses");
  const totalExpenses = (from: Date) => expenses.filter((item: any) => new Date(item.expense_date) >= from)
    .reduce((sum: number, item: any) => sum + Number(item.amount ?? 0), 0);
  const canceled = subscriptions.filter((item: any) => /cancel|canceled/i.test(String(item.status ?? ""))).length;
  const connected = rows("admin_whatsapp_status");
  const aiUsage = rows("admin_ai_usage");
  const aiCost = aiUsage.reduce((sum: number, item: any) => sum + Number(item.cost ?? 0), 0);

  return NextResponse.json({
    generatedAt: now.toISOString(),
    metrics: {
      companies: rows("organizations").length,
      customers: rows("customers").length,
      subscriptions: subscriptions.length,
      activeSubscriptions: subscriptions.filter((item: any) => /active|simulated/i.test(String(item.status ?? ""))).length,
      revenueMonth: revenue(monthStart), revenueYear: revenue(yearStart),
      expensesMonth: totalExpenses(monthStart), expensesYear: totalExpenses(yearStart),
      profitMonth: revenue(monthStart) - totalExpenses(monthStart),
      cancellations: canceled,
      growth: rows("organizations").filter((item: any) => new Date(item.created_at) >= monthStart).length,
      aiCost, aiRequests: aiUsage.reduce((sum: number, item: any) => sum + Number(item.request_count ?? 1), 0),
      whatsappConnected: connected.filter((item: any) => item.status === "connected").length,
      whatsappTotal: connected.length,
      openTickets: rows("admin_support_tickets").filter((item: any) => !["resolved", "closed"].includes(item.status)).length,
    },
    datasets: { ...datasets, subscriptions: { data: subscriptions, available: true } },
    sources: { revenue: paid.length ? "Pagamentos confirmados" : "Sem pagamentos confirmados", simulatedBilling: rows("simulated_subscriptions").length > 0 },
  }, { headers: { "cache-control": "no-store" } });
}

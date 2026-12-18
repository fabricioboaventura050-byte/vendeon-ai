import { NextResponse } from "next/server";
import { isDenied, requirePlatformAdmin } from "../_auth";

export const dynamic = "force-dynamic";
type DataRow = Record<string, unknown>;
type Dataset = { data: DataRow[]; available: boolean; reason?: string };
const selectColumns: Record<string, string> = {
  organizations: "id,name,created_at",
  customers: "id,organization_id,name,email,phone,created_at",
  simulated_subscriptions: "organization_id,plan,status,monthly_price,created_at,updated_at",
  billing_contracts: "id,organization_id,plan,status,amount,created_at,updated_at",
  billing_payments: "id,organization_id,status,amount,paid_at,created_at",
  admin_plans: "id,name,monthly_price,active,description,created_at,updated_at",
  admin_expenses: "id,description,category,amount,expense_date,created_at",
  intelligence_usage_events: "id,organization_id,mode,provider,model,input_tokens,output_tokens,estimated_cost_usd,blocked,created_at",
  whatsapp_accounts: "id,organization_id,phone_number_id,display_phone_number,verified_name,api_version,connection_status,last_health_check_at,last_error_code,last_error_at",
  whatsapp_usage_events: "id,organization_id,account_id,category,qty,cost_minor,currency,occurred_at",
  admin_affiliates: "id,name,email,commission_percent,status,created_at",
  admin_commissions: "id,affiliate_id,organization_id,payment_id,payment_amount,commission_percent,amount,status,period_start,created_at",
  admin_affiliate_organizations: "organization_id,affiliate_id,assigned_by,assigned_at",
  admin_support_tickets: "id,organization_id,email,subject,message,status,admin_reply,created_at,updated_at",
  admin_notifications: "id,title,message,audience,created_by,created_at",
  admin_notification_outbox: "id,organization_id,channel,title,message,delivery_status,created_by,created_at",
  admin_notification_reads: "notification_id,admin_user_id,read_at",
  admin_users: "id,email,role,status,created_at",
  admin_platform_settings: "key,value,updated_at",
  admin_audit_logs: "id,actor_id,action,details,created_at",
  admin_company_controls: "organization_id,status,reason,changed_by,changed_at",
};

export async function GET(request: Request) {
  const access = await requirePlatformAdmin(request);
  if (isDenied(access)) return access;
  const { db, userId } = access;
  const read = async (table: string) => {
    const orderBy: Record<string, string> = {
      admin_company_controls: "changed_at", admin_platform_settings: "updated_at",
      admin_affiliate_organizations: "assigned_at", whatsapp_usage_events: "occurred_at",
      admin_notification_reads: "read_at",
    };
    let query = db.from(table).select(selectColumns[table], { count: "exact" });
    if (table === "admin_notification_reads") query = query.eq("admin_user_id", userId);
    const { data, error, count } = await query.order(orderBy[table] ?? "created_at", { ascending: false }).limit(5000);
    if (error || !data || count !== data.length) {
      return { data: [] as DataRow[], available: false, reason: error ? "Falha na consulta" : "Leitura incompleta" };
    }
    return { data: data as unknown as DataRow[], available: true };
  };
  const names = Object.keys(selectColumns);
  const entries = await Promise.all(names.map(async (name) => [name, await read(name)] as const));
  const datasets = Object.fromEntries(entries) as Record<string, Dataset>;
  const rows = (name: string) => datasets[name]?.data ?? [];
  const organizations = rows("organizations");
  const controls = new Map(rows("admin_company_controls").map((row) => [row.organization_id, row]));
  datasets.organizations.data = organizations.map((row) => ({ ...row, admin_status: datasets.admin_company_controls.available ? (controls.get(row.id)?.status ?? "active") : "Indisponível", status_reason: controls.get(row.id)?.reason ?? "" }));
  const subscriptions: DataRow[] = [
    ...rows("billing_contracts").map((item) => ({ ...item, billing_mode: "Asaas Sandbox" })),
    ...rows("simulated_subscriptions").map((item) => ({ ...item, amount: item.monthly_price, billing_mode: "Simulação" })),
  ];
  datasets.subscriptions = { data: subscriptions, available: datasets.billing_contracts.available && datasets.simulated_subscriptions.available };
  const payments = rows("billing_payments");
  const paidStatuses = new Set(["paid", "received", "confirmed", "RECEIVED", "CONFIRMED"]);
  const paid = payments.filter((item) => paidStatuses.has(String(item.status)));
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const sumSince = (records: DataRow[], dateField: string, from: Date, valueField: string) => records
    .filter((item) => item[dateField] && Number.isFinite(Date.parse(String(item[dateField]))) && Date.parse(String(item[dateField])) >= from.getTime())
    .reduce((sum, item) => sum + (Number.isFinite(Number(item[valueField])) ? Number(item[valueField]) : 0), 0);
  const revenueMonth = datasets.billing_payments.available ? sumSince(paid, "paid_at", monthStart, "amount") : null;
  const revenueYear = datasets.billing_payments.available ? sumSince(paid, "paid_at", yearStart, "amount") : null;
  const expenses = rows("admin_expenses");
  const expensesMonth = datasets.admin_expenses.available ? sumSince(expenses, "expense_date", monthStart, "amount") : null;
  const expensesYear = datasets.admin_expenses.available ? sumSince(expenses, "expense_date", yearStart, "amount") : null;
  const canceled = subscriptions.filter((item) => /^(canceled|cancelled)$/i.test(String(item.status ?? ""))).length;
  const ai = rows("intelligence_usage_events");
  const wa = rows("whatsapp_accounts");
  const waUsage = rows("whatsapp_usage_events");
  const readIds = new Set<unknown>(rows("admin_notification_reads").filter((row) => row.admin_user_id === userId).map((row) => row.notification_id));
  datasets.admin_notifications.data = rows("admin_notifications").map((row) => ({ ...row, read: datasets.admin_notification_reads.available ? readIds.has(row.id) : null }));
  const readsAvailable = datasets.admin_notification_reads.available;
  delete datasets.admin_notification_reads;
  return NextResponse.json({
    generatedAt: now.toISOString(),
    metrics: {
      companies: datasets.organizations.available ? organizations.length : null,
      customers: datasets.customers.available ? rows("customers").length : null,
      subscriptions: datasets.subscriptions.available ? subscriptions.length : null,
      activeSubscriptions: datasets.subscriptions.available ? subscriptions.filter((item) => /^(active|simulated)$/i.test(String(item.status ?? ""))).length : null,
      revenueMonth, revenueYear, expensesMonth, expensesYear,
      profitMonth: revenueMonth === null || expensesMonth === null ? null : revenueMonth - expensesMonth,
      profitYear: revenueYear === null || expensesYear === null ? null : revenueYear - expensesYear,
      cancellations: datasets.subscriptions.available ? canceled : null,
      growth: datasets.organizations.available ? organizations.filter((item) => Date.parse(String(item.created_at)) >= monthStart.getTime()).length : null,
      aiRequests: datasets.intelligence_usage_events.available ? ai.length : null,
      aiSimulations: datasets.intelligence_usage_events.available ? ai.filter((item) => item.mode === "simulation").length : null,
      aiProviderRequests: datasets.intelligence_usage_events.available ? ai.filter((item) => item.mode === "provider").length : null,
      aiEstimatedCostUsd: datasets.intelligence_usage_events.available ? ai.reduce((sum, item) => sum + Number(item.estimated_cost_usd ?? 0), 0) : null,
      whatsappConnected: datasets.whatsapp_accounts.available ? wa.filter((item) => item.connection_status === "connected").length : null,
      whatsappTotal: datasets.whatsapp_accounts.available ? wa.length : null,
      whatsappRecordedCost: datasets.whatsapp_usage_events.available ? waUsage.filter((item) => item.cost_minor != null).reduce((sum, item) => sum + Number(item.cost_minor), 0) : null,
      openTickets: datasets.admin_support_tickets.available ? rows("admin_support_tickets").filter((item) => !["resolved", "closed"].includes(String(item.status ?? ""))).length : null,
      unreadNotifications: datasets.admin_notifications.available && readsAvailable ? datasets.admin_notifications.data.filter((row) => !Boolean(row.read)).length : null,
    },
    datasets,
    sources: {
      revenue: paid.length ? "Pagamentos confirmados (Sandbox/testes)" : datasets.billing_payments.available ? "Nenhum pagamento confirmado" : "Fonte indisponível",
      simulatedBilling: rows("simulated_subscriptions").length > 0,
      aiCost: "Estimativa registrada em USD pela telemetria do VENDEON INTELLIGENCE; não equivale a fatura do provedor.",
      whatsappCost: "Somente custos registrados pela integração; custo Meta pode não estar disponível.",
      externalNotifications: false,
    },
  }, { headers: { "cache-control": "no-store" } });
}

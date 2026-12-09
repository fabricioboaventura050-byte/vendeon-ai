import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const migration = await readFile(new URL("../migrations/20261205_test_asaas_billing.sql", import.meta.url), "utf8");

// Deliberately in-memory: these scenarios do not call Asaas, Supabase, or any payment endpoint.
function apply(contract, event, seen = new Set(), payments = new Map()) {
  if (seen.has(event.id)) return { contract, duplicate: true, payments };
  seen.add(event.id);
  const p = event.payment ?? {};
  if (p.id) payments.set(p.id, { id: p.id, status: p.status ?? event.event, value: p.value ?? contract.amount });

  switch (event.event) {
    case "PAYMENT_RECEIVED":
      return { contract: { ...contract, status: "active", graceUntil: null, periodEnd: p.dueDate ?? contract.periodEnd }, duplicate: false, payments };
    case "PAYMENT_OVERDUE":
      if (contract.status !== "canceled") return { contract: { ...contract, status: "past_due", graceUntil: "7 days" }, duplicate: false, payments };
      return { contract, duplicate: false, payments };
    case "PAYMENT_REFUNDED":
    case "PAYMENT_PARTIALLY_REFUNDED":
    case "PAYMENT_CHARGEBACK_REQUESTED":
    case "PAYMENT_CHARGEBACK_DISPUTE":
      return { contract: { ...contract, status: "suspended" }, duplicate: false, payments };
    case "SUBSCRIPTION_INACTIVATED":
    case "SUBSCRIPTION_DELETED":
    case "CHECKOUT_CANCELED":
      return { contract: { ...contract, status: "canceled" }, duplicate: false, payments };
    case "CHECKOUT_EXPIRED":
      return { contract: { ...contract, status: "expired" }, duplicate: false, payments };
    case "CHECKOUT_CREATED":
      return { contract: ["processing", "unknown"].includes(contract.status) ? { ...contract, status: "checkout_pending" } : contract, duplicate: false, payments };
    case "CHECKOUT_PAID":
      return { contract: ["processing", "unknown", "checkout_pending"].includes(contract.status) ? { ...contract, status: "pending_payment" } : contract, duplicate: false, payments };
    case "SUBSCRIPTION_CREATED":
    case "SUBSCRIPTION_UPDATED":
    case "PAYMENT_CONFIRMED":
    case "PAYMENT_CREATED":
      return { contract: ["processing", "unknown", "checkout_pending"].includes(contract.status) ? { ...contract, status: "pending_payment" } : contract, duplicate: false, payments };
    default:
      return { contract, duplicate: false, payments };
  }
}

const base = (status = "pending_payment") => ({ status, amount: 59.9, periodEnd: null, graceUntil: null });
const evt = (id, event, payment = {}) => ({ id, event, payment });
const sqlHas = (pattern) => new RegExp(pattern, "i").test(migration);

test("simulated Pix confirmation activates only after a received event", () => {
  const created = apply(base(), evt("pix-created", "PAYMENT_CREATED", { id: "pay_pix_1", status: "PENDING" }));
  assert.equal(created.contract.status, "pending_payment");
  const received = apply(created.contract, evt("pix-paid", "PAYMENT_RECEIVED", { id: "pay_pix_1", status: "RECEIVED", dueDate: "2026-12-10" }));
  assert.equal(received.contract.status, "active");
  assert.equal(received.contract.periodEnd, "2026-12-10");
  assert.ok(sqlHas(String.raw\`v_event_type='PAYMENT_RECEIVED'[\\s\\S]{0,240}set status='active'\`));
});

test("simulated boleto stays pending until its paid event and retains its unique payment id", () => {
  const pending = apply(base(), evt("boleto-created", "PAYMENT_CREATED", { id: "pay_boleto_1", status: "PENDING" }));
  assert.equal(pending.contract.status, "pending_payment");
  assert.equal(pending.payments.get("pay_boleto_1").status, "PENDING");
  const paid = apply(pending.contract, evt("boleto-paid", "PAYMENT_RECEIVED", { id: "pay_boleto_1", status: "RECEIVED" }), new Set(["boleto-created"]), pending.payments);
  assert.equal(paid.contract.status, "active");
  assert.match(migration, /asaas_payment_id text not null unique/i);
});

test("simulated hosted recurring checkout requires payment confirmation", () => {
  let state = apply(base("processing"), evt("checkout-new", "CHECKOUT_CREATED"));
  assert.equal(state.contract.status, "checkout_pending");
  state = apply(state.contract, evt("checkout-approved", "CHECKOUT_PAID"));
  assert.equal(state.contract.status, "pending_payment");
  state = apply(state.contract, evt("first-installment", "PAYMENT_RECEIVED", { id: "pay_card_1", status: "RECEIVED" }));
  assert.equal(state.contract.status, "active");
  assert.ok(sqlHas(String.raw\`v_event_type='CHECKOUT_PAID'[\\s\\S]{0,260}set status='pending_payment'\`));
});

test("simulated renewal records the next charge as a separate provider payment", () => {
  const payments = new Map([["pay_cycle_1", { id: "pay_cycle_1", status: "RECEIVED", value: 59.9 }]]);
  const next = apply(base("active"), evt("renewal-cycle-2", "PAYMENT_CREATED", { id: "pay_cycle_2", status: "PENDING" }), new Set(), payments);
  assert.equal(next.contract.status, "active");
  assert.deepEqual([...next.payments.keys()].sort(), ["pay_cycle_1", "pay_cycle_2"]);
  assert.ok(sqlHas(String.raw\`on conflict\\(asaas_payment_id\\) do update\`));
});

test("simulated cancellation is terminal against a later overdue event", () => {
  let state = apply(base("active"), evt("cancel-subscription", "SUBSCRIPTION_DELETED"));
  assert.equal(state.contract.status, "canceled");
  state = apply(state.contract, evt("late-overdue", "PAYMENT_OVERDUE", { id: "pay_late_1" }));
  assert.equal(state.contract.status, "canceled");
  assert.ok(sqlHas(String.raw\`status='past_due'[\\s\\S]{0,160}where id=v_contract.id and status<>'canceled'\`));
});

test("simulated delinquency sets the bounded grace period", () => {
  const state = apply(base("active"), evt("payment-overdue", "PAYMENT_OVERDUE", { id: "pay_overdue_1", status: "OVERDUE" }));
  assert.equal(state.contract.status, "past_due");
  assert.equal(state.contract.graceUntil, "7 days");
  assert.match(migration, /grace_until=now\\(\\)\\+interval '7 days'/i);
});

test("simulated refund and chargeback events suspend access", () => {
  for (const event of ["PAYMENT_REFUNDED", "PAYMENT_PARTIALLY_REFUNDED", "PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_CHARGEBACK_DISPUTE"]) {
    assert.equal(apply(base("active"), evt("refund-" + event, event, { id: "pay-" + event })).contract.status, "suspended", event);
  }
  assert.match(migration, /PAYMENT_REFUNDED','PAYMENT_PARTIALLY_REFUNDED','PAYMENT_CHARGEBACK_REQUESTED','PAYMENT_CHARGEBACK_DISPUTE/);
});

test("same webhook event is applied once and database uniqueness protects concurrent retries", () => {
  const seen = new Set();
  const first = apply(base(), evt("same-event", "PAYMENT_RECEIVED", { id: "pay_once" }), seen);
  const second = apply(first.contract, evt("same-event", "PAYMENT_RECEIVED", { id: "pay_once" }), seen, first.payments);
  assert.equal(first.duplicate, false);
  assert.equal(second.duplicate, true);
  assert.match(migration, /provider_event_id text not null unique/i);
  assert.match(migration, /on conflict\\(provider_event_id\\) do nothing/i);
});

test("same client request and concurrent open subscriptions are constrained per organization", () => {
  assert.match(migration, /unique \\(organization_id, request_id\\)/i);
  assert.match(migration, /create unique index if not exists billing_one_open_contract_per_org/i);
  assert.ok(sqlHas(String.raw\`where status in \\('processing','checkout_pending','pending_payment','active','past_due','suspended','cancel_requested','unknown'\\)\`));
});

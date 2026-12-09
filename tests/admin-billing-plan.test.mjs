import test from "node:test";
import assert from "node:assert/strict";
import { managedPlanFromRow } from "../app/api/billing/managed-plan.mjs";

test("checkout contract uses active owner-managed plan price", () => {
  assert.deepEqual(managedPlanFromRow({ id: "Profissional", name: "Profissional", monthly_price: "149.90", active: true }), {
    code: "Profissional", name: "Profissional", label: "VENDEON AI Profissional", amount: 149.9,
  });
});

test("checkout contract refuses inactive, unknown, or invalid managed plans", () => {
  assert.equal(managedPlanFromRow({ id: "Inicial", name: "Inicial", monthly_price: 59.9, active: false }), null);
  assert.equal(managedPlanFromRow({ id: "Custom", name: "Custom", monthly_price: 1, active: true }), null);
  assert.equal(managedPlanFromRow({ id: "Empresarial", name: "Empresarial", monthly_price: 0, active: true }), null);
  assert.equal(managedPlanFromRow({ id: "Inicial", name: "", monthly_price: 59.9, active: true }), null);
});

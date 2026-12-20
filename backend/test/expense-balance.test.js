import test from "node:test";
import assert from "node:assert/strict";
import { calculateExpenseBalance } from "../src/expense-balance.js";

test("هزینه پرداخت‌نشده را محاسبه می‌کند", () => {
  const r = calculateExpenseBalance({ totalAmount: 1000n });
  assert.equal(r.remaining, 1000n);
  assert.equal(r.status, "UNPAID");
});

test("پرداخت چندمرحله‌ای و مانده را محاسبه می‌کند", () => {
  const r = calculateExpenseBalance({
    totalAmount: 1000n,
    payments: [{ amount: 300n }, { amount: 200n }]
  });
  assert.equal(r.paid, 500n);
  assert.equal(r.remaining, 500n);
  assert.equal(r.status, "PARTIAL");
});

test("تسویه کامل را تشخیص می‌دهد", () => {
  const r = calculateExpenseBalance({
    totalAmount: 1000n, payments: [{ amount: 1000n }]
  });
  assert.equal(r.remaining, 0n);
  assert.equal(r.status, "PAID");
});

test("پرداخت بیش از مبلغ هزینه را رد می‌کند", () => {
  assert.throws(() => calculateExpenseBalance({
    totalAmount: 1000n, payments: [{ amount: 1001n }]
  }));
});

test("مبالغ منفی و صفر را رد می‌کند", () => {
  assert.throws(() => calculateExpenseBalance({ totalAmount: 0n }));
  assert.throws(() => calculateExpenseBalance({
    totalAmount: 1000n, payments: [{ amount: -1n }]
  }));
});

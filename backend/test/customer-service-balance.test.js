import test from "node:test";
import assert from "node:assert/strict";
import { calculateCustomerServiceBalance } from "../src/customer-service-balance.js";

test("مانده خدمات از مبلغ قابل دریافت و پرداخت تأییدشده محاسبه می‌شود", () => {
  const result = calculateCustomerServiceBalance([{
    id: "s1", caseNumber: "S-1", title: "تعمیر",
    parts: [{ quantity: 2, customerUnitPrice: 100n, totalCost: 120n }],
    costs: [{ amount: 50n, customerCharge: true }],
    payments: [
      { type: "SERVICE_PAYMENT", status: "CONFIRMED", amount: 100n },
      { type: "SERVICE_PAYMENT", status: "PENDING", amount: 20n }
    ]
  }]);
  assert.equal(result.customerTotal, "250");
  assert.equal(result.paidTotal, "100");
  assert.equal(result.balance, "150");
});

test("خدمات ضمانتی مبلغ قابل دریافت ندارند", () => {
  const result = calculateCustomerServiceBalance([{
    warrantyCovered: true,
    parts: [{ quantity: 1, customerUnitPrice: 500n, totalCost: 300n }],
    costs: [{ amount: 100n, customerCharge: true }],
    payments: []
  }]);
  assert.equal(result.customerTotal, "0");
  assert.equal(result.balance, "0");
});

test("هزینه‌ای که فروشگاه تقبل می‌کند از مشتری دریافت نمی‌شود", () => {
  const result = calculateCustomerServiceBalance([{
    parts: [],
    costs: [{ amount: 300n, customerCharge: false }],
    payments: []
  }]);
  assert.equal(result.customerTotal, "0");
  assert.equal(result.balance, "0");
});

test("مانده خدمات از مانده سفارش‌ها مستقل باقی می‌ماند", () => {
  const result = calculateCustomerServiceBalance([
    { parts: [{ quantity: 1, customerUnitPrice: 900n }], payments: [] },
    { parts: [{ quantity: 1, customerUnitPrice: 600n }], payments: [] }
  ]);
  assert.equal(result.caseCount, 2);
  assert.equal(result.customerTotal, "1500");
  assert.equal(result.balance, "1500");
});

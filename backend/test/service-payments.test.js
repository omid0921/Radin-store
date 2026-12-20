import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateServiceFinancials,
  validateServicePaymentAmount
} from "../src/service-payments.js";

const sample = {
  parts: [{ totalCost: 70000n, customerUnitPrice: 100000n, quantity: 2 }],
  costs: [
    { amount: 30000n, customerCharge: true },
    { amount: 15000n, customerCharge: false }
  ],
  payments: [
    { type: "SERVICE_PAYMENT", status: "CONFIRMED", amount: 50000n },
    { type: "SERVICE_PAYMENT", status: "PENDING", amount: 20000n },
    { type: "ORDER_PAYMENT", status: "CONFIRMED", amount: 90000n }
  ]
};

test("محاسبه هزینه قطعات، اجرت و مانده خدمات", () => {
  const r = calculateServiceFinancials(sample);
  assert.equal(r.partsCost, 70000n);
  assert.equal(r.partsCharge, 200000n);
  assert.equal(r.extraCharge, 30000n);
  assert.equal(r.nonBillableCosts, 15000n);
  assert.equal(r.customerTotal, 230000n);
  assert.equal(r.paidTotal, 50000n);
  assert.equal(r.balance, 180000n);
});

test("ضمانت مبلغ قابل دریافت را صفر می‌کند", () => {
  const r = calculateServiceFinancials({ ...sample, warrantyCovered: true });
  assert.equal(r.customerTotal, 0n);
  assert.equal(r.balance, 0n);
  assert.equal(r.waivedCustomerCharge, 230000n);
});

test("پرداخت معتبر تا سقف مانده پذیرفته می‌شود", () => {
  assert.equal(validateServicePaymentAmount("180000", 180000n), 180000n);
});

test("پرداخت بیشتر از مانده رد می‌شود", () => {
  assert.throws(() => validateServicePaymentAmount("180001", 180000n), e => e.status === 409);
});

test("مبلغ صفر و قالب نامعتبر رد می‌شود", () => {
  for (const value of ["0", "-1", "1.5", "abc", ""]) {
    assert.throws(() => validateServicePaymentAmount(value, 180000n), e => e.status === 400);
  }
});

test("مانده صفر یا منفی، دریافت جدید نمی‌پذیرد", () => {
  assert.throws(() => validateServicePaymentAmount("1", 0n), e => e.status === 409);
});

test("برگشت جزئی قطعه، مبلغ قابل دریافت و بهای موجودی را اصلاح می‌کند", () => {
  const r = calculateServiceFinancials({
    parts:[{
      quantity:3, returnedQuantity:1,
      customerUnitPrice:100000n,totalCost:90000n,returnedCost:30000n
    }],
    costs:[],payments:[]
  });
  assert.equal(r.partsCharge,200000n);
  assert.equal(r.partsCost,60000n);
  assert.equal(r.customerTotal,200000n);
  assert.equal(r.balance,200000n);
});

test("تعداد یا بهای برگشتی بیشتر از مقدار مصرف‌شده رد می‌شود", () => {
  assert.throws(() => calculateServiceFinancials({
    parts:[{quantity:2,returnedQuantity:3,customerUnitPrice:10,totalCost:20}],
  }));
  assert.throws(() => calculateServiceFinancials({
    parts:[{quantity:2,returnedQuantity:1,customerUnitPrice:10,totalCost:20,returnedCost:21}],
  }));
});

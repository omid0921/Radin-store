import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateReferralProfit,
  calculateReferralCredit
} from "../src/club-referral-rewards.js";

test("سود پس از بازپرداخت و بازگشت کالای سالم محاسبه می‌شود", () => {
  const result = calculateReferralProfit([
    { quantity: 2, lineTotal: 2000n, unitCostSnapshot: 300n, totalCostSnapshot: 600n }
  ], [{
    decision: "REFUND",
    refundAmount: 500n,
    items: [{
      quantity: 1, disposition: "RESTOCK",
      restockedCostSnapshot: 300n, restockedCostEstimated: false
    }]
  }]);
  assert.equal(result.profit, 1200n);
  assert.equal(result.completeCost, true);
});

test("مرجوعی کالای قرنطینه بهای کالا را بازیابی نمی‌کند", () => {
  const result = calculateReferralProfit([
    { quantity: 1, lineTotal: 1000n, unitCostSnapshot: 600n, totalCostSnapshot: 600n }
  ], [{
    decision: "REFUND",
    refundAmount: 1000n,
    items: [{
      quantity: 1, disposition: "QUARANTINE",
      orderItem: { unitCostSnapshot: 600n }
    }]
  }]);
  assert.equal(result.profit, 0n);
});

test("اعتبار مرجوعی مشتری از سود فروش کسر می‌شود", () => {
  const result = calculateReferralProfit([
    { quantity: 1, lineTotal: 1000n, unitCostSnapshot: 400n, totalCostSnapshot: 400n }
  ], [{
    decision: "STORE_CREDIT",
    storeCreditAmount: 200n,
    items: []
  }]);
  assert.equal(result.profit, 400n);
});

test("بهای نامشخص مانع صدور اعتبار حدسی می‌شود", () => {
  const result = calculateReferralProfit([
    { quantity: 1, lineTotal: 1000n, unitCostSnapshot: null, totalCostSnapshot: null }
  ]);
  assert.equal(result.completeCost, false);
  assert.equal(result.profit, 0n);
});

test("محاسبه پنج درصد سود با دقت عدد صحیح", () => {
  assert.equal(calculateReferralCredit(10001n, 500), 500n);
  assert.equal(calculateReferralCredit(0n, 500), 0n);
});

test("نرخ نامعتبر پذیرفته نمی‌شود", () => {
  assert.throws(() => calculateReferralCredit(1000n, 12000));
});


test("بهای واحد به‌تنهایی برای صدور اعتبار بر مبنای سود واقعی کافی نیست", () => {
  const result = calculateReferralProfit([
    { quantity: 2, lineTotal: 2000n, unitCostSnapshot: 300n, totalCostSnapshot: null }
  ]);
  assert.equal(result.completeCost, false);
  assert.equal(result.profit, 0n);
});

test("بهای تخمینی کالای مرجوعی مانع صدور اعتبار قطعی می‌شود", () => {
  const result = calculateReferralProfit([
    { quantity: 1, lineTotal: 1000n, totalCostSnapshot: 400n }
  ], [{
    decision: "REFUND", refundAmount: 200n,
    items: [{
      quantity: 1, disposition: "RESTOCK",
      restockedCostSnapshot: 400n, restockedCostEstimated: true
    }]
  }]);
  assert.equal(result.completeCost, false);
  assert.equal(result.profit, 0n);
});

test("بهای دقیق ثبت‌شده مرجوعی بر بهای واحد گرد‌شده اولویت دارد", () => {
  const result = calculateReferralProfit([
    { quantity: 3, lineTotal: 150n, unitCostSnapshot: 33n, totalCostSnapshot: 100n }
  ], [{
    decision: "REFUND", refundAmount: 50n,
    items: [{
      quantity: 1, disposition: "RESTOCK",
      restockedCostSnapshot: 34n, restockedCostEstimated: false
    }]
  }]);
  assert.equal(result.completeCost, true);
  assert.equal(result.profit, 34n);
});

test("مرجوعی قدیمی بدون snapshot بهای برگشتی، سود قطعی معرفی تولید نمی‌کند", () => {
  const result = calculateReferralProfit([
    { quantity: 1, lineTotal: 1000n, totalCostSnapshot: 400n }
  ], [{
    decision: "REFUND", refundAmount: 200n,
    items: [{ quantity: 1, disposition: "RESTOCK" }]
  }]);
  assert.equal(result.completeCost, false);
  assert.equal(result.profit, 0n);
});

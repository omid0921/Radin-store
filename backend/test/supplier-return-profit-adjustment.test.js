import test from "node:test";
import assert from "node:assert/strict";
import { calculateSupplierReturnCostAdjustment } from "../src/supplier-return-profit-adjustment.js";

test("اختلاف بهای محموله برگشتی و مبلغ بستانکاری را به هزینه اضافه می‌کند", () => {
  const result = calculateSupplierReturnCostAdjustment([
    { items: [
      { lineTotal: 1000n, returnedLandedCost: 1150n },
      { lineTotal: 500n, returnedLandedCost: 500n }
    ] }
  ]);
  assert.equal(result, 150n);
});

test("اگر بهای برگشتی کمتر از مبلغ بستانکاری باشد، هزینه را کاهش می‌دهد", () => {
  const result = calculateSupplierReturnCostAdjustment([
    { items: [{ lineTotal: 1000n, returnedLandedCost: 850n }] }
  ]);
  assert.equal(result, -150n);
});

test("برای سوابق قدیمی بدون بهای برگشتی، اختلاف صفر در نظر می‌گیرد", () => {
  assert.equal(
    calculateSupplierReturnCostAdjustment([
      { items: [{ lineTotal: 700n, returnedLandedCost: null }] }
    ]),
    0n
  );
});

test("مبالغ بزرگ را دقیق محاسبه می‌کند", () => {
  const amount = 900719925474099312345n;
  assert.equal(
    calculateSupplierReturnCostAdjustment([
      { items: [{ lineTotal: amount, returnedLandedCost: amount + 1n }] }
    ]),
    1n
  );
});

test("مبلغ منفی یا نامعتبر را رد می‌کند", () => {
  assert.throws(() => calculateSupplierReturnCostAdjustment([
    { items: [{ lineTotal: -1n, returnedLandedCost: 0n }] }
  ]));
  assert.throws(() => calculateSupplierReturnCostAdjustment([
    { items: [{ lineTotal: "bad", returnedLandedCost: 0n }] }
  ]));
});

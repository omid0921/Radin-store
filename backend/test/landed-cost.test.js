import test from "node:test";
import assert from "node:assert/strict";
import {
  allocateSupplierLandedCosts,
  calculateLandedCostRange
} from "../src/landed-cost.js";

test("تخصیص تخفیف و حمل دقیقاً با جمع فاکتور برابر است", () => {
  const rows = allocateSupplierLandedCosts([
    { quantity: 2, unitCost: 100n, lineTotal: 200n },
    { quantity: 1, unitCost: 300n, lineTotal: 300n }
  ], 50n, 25n);

  assert.equal(rows.reduce((s, x) => s + x.discountShare, 0n), 50n);
  assert.equal(rows.reduce((s, x) => s + x.shippingShare, 0n), 25n);
  assert.equal(rows.reduce((s, x) => s + x.landedTotalCost, 0n), 475n);
});

test("تقسیم باقی‌مانده ریالی قطعی و قابل تکرار است", () => {
  const rows = allocateSupplierLandedCosts([
    { quantity: 1, unitCost: 1n, lineTotal: 1n },
    { quantity: 1, unitCost: 1n, lineTotal: 1n },
    { quantity: 1, unitCost: 1n, lineTotal: 1n }
  ], 0n, 2n);

  assert.deepEqual(rows.map(x => x.shippingShare), [1n, 1n, 0n]);
});

test("هزینه واحدهای محموله باقیمانده را دقیق مصرف می‌کند", () => {
  const lot = {
    quantity: 3,
    unitCost: 10n,
    landedTotalCost: 32n
  };

  const a = calculateLandedCostRange(lot, 0, 2);
  const b = calculateLandedCostRange(lot, 2, 1);
  assert.equal(a, 22n);
  assert.equal(b, 10n);
  assert.equal(a + b, 32n);
});

test("برای محموله‌های قدیمی از قیمت خام استفاده می‌شود", () => {
  assert.equal(
    calculateLandedCostRange({ quantity: 5, unitCost: 120n }, 1, 2),
    240n
  );
});

test("تخفیف بیشتر از مبلغ کالا رد می‌شود", () => {
  assert.throws(() => allocateSupplierLandedCosts([
    { quantity: 1, unitCost: 100n, lineTotal: 100n }
  ], 101n, 0n));
});

test("جمع نادرست ردیف و تعداد نامعتبر رد می‌شود", () => {
  assert.throws(() => allocateSupplierLandedCosts([
    { quantity: 2, unitCost: 100n, lineTotal: 150n }
  ], 0n, 0n));
  assert.throws(() => allocateSupplierLandedCosts([
    { quantity: 0, unitCost: 100n, lineTotal: 0n }
  ], 0n, 0n));
});

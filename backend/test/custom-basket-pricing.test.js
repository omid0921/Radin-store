import test from "node:test";
import assert from "node:assert/strict";
import { calculateCustomBasketProfitDiscount, estimateCustomBasketFifoCost } from "../src/custom-basket-pricing.js";

test("سهم ۱۷٫۵ درصد از سود واقعی محاسبه می‌شود، نه از قیمت فروش", () => {
  const result = calculateCustomBasketProfitDiscount({ unitPrice: 150000n, quantity: 1, totalCost: 100000n, profitShareBps: 1750 });
  assert.equal(result.grossProfit, 50000n);
  assert.equal(result.discountAmount, 8750n);
  assert.equal(result.lineTotal, 141250n);
});

test("در صورت زیان یا نبود سود، تخفیف سبد صفر است", () => {
  const result = calculateCustomBasketProfitDiscount({ unitPrice: 90000n, quantity: 1, totalCost: 100000n, profitShareBps: 1750 });
  assert.equal(result.discountAmount, 0n);
  assert.equal(result.lineTotal, 90000n);
});

test("بهای FIFO از بهای باقی‌مانده محموله‌ها محاسبه می‌شود", () => {
  const result = estimateCustomBasketFifoCost([
    { remainingQuantity: 2, unitCost: 100n, remainingLandedCost: 210n },
    { remainingQuantity: 3, unitCost: 120n, remainingLandedCost: 360n }
  ], 3, 0n);
  assert.equal(result, 330n);
});

test("برای موجودی قدیمی فاقد محموله، بهای خرید ثبت‌شده استفاده می‌شود", () => {
  assert.equal(estimateCustomBasketFifoCost([], 2, 700n), 1400n);
  assert.equal(estimateCustomBasketFifoCost([], 2, 0n), null);
});

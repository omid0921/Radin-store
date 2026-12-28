import test from "node:test";
import assert from "node:assert/strict";
import { applyLoyaltyDiscount } from "../src/loyalty.js";

test("محاسبه قیمت با نرخ صفر بدون تغییر باقی می‌ماند", () => {
  assert.equal(applyLoyaltyDiscount(10001n, 0).toString(), "10001");
});

test("محاسبه تعدیل درصدی با دقت عدد صحیح انجام می‌شود", () => {
  assert.equal(applyLoyaltyDiscount(10001n, 500).toString(), "9501");
});

test("نرخ نامعتبر پذیرفته نمی‌شود", () => {
  assert.throws(() => applyLoyaltyDiscount(1000n, 10001));
});

import test from "node:test";
import assert from "node:assert/strict";
import { calculateLoyaltyCredit } from "../src/club-loyalty-rewards.js";

test("اعتبار وفاداری خرده‌فروشی ۲۰ درصد سود واقعی فاکتور است", () => {
  const result = calculateLoyaltyCredit(10001n, false);
  assert.equal(result.rateBps, 2000);
  assert.equal(result.amount, 2000n);
});

test("اعتبار وفاداری عمده‌فروشی ۱۰ درصد سود واقعی فاکتور است", () => {
  const result = calculateLoyaltyCredit(10001n, true);
  assert.equal(result.rateBps, 1000);
  assert.equal(result.amount, 1000n);
});

test("سود صفر یا منفی اعتبار وفاداری تولید نمی‌کند", () => {
  assert.equal(calculateLoyaltyCredit(0n, false).amount, 0n);
  assert.equal(calculateLoyaltyCredit(-100n, true).amount, 0n);
});

import test from "node:test";
import assert from "node:assert/strict";
import { takeRemainingLandedCost } from "../src/landed-cost.js";

test("مصرف بخشی از محموله، بهای باقی‌مانده را دقیق نگه می‌دارد", () => {
  const result = takeRemainingLandedCost(1001n, 3, 1);
  assert.deepEqual(result, {
    portionCost: 333n,
    remainingCost: 668n,
    remainingQuantity: 2
  });
});

test("مصرف آخرین بخش، تمام مانده بها را تخصیص می‌دهد", () => {
  const result = takeRemainingLandedCost(668n, 2, 2);
  assert.equal(result.portionCost, 668n);
  assert.equal(result.remainingCost, 0n);
  assert.equal(result.remainingQuantity, 0);
});

test("تعداد بیشتر از موجودی پذیرفته نمی‌شود", () => {
  assert.throws(() => takeRemainingLandedCost(100n, 2, 3));
});

test("بهای منفی پذیرفته نمی‌شود", () => {
  assert.throws(() => takeRemainingLandedCost(-1n, 2, 1));
});

test("مانده بهای صفر نیز معتبر است", () => {
  const result = takeRemainingLandedCost(0n, 4, 2);
  assert.equal(result.portionCost, 0n);
  assert.equal(result.remainingQuantity, 2);
});

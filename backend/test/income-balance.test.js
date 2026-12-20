import test from "node:test";
import assert from "node:assert/strict";
import { calculateIncomeBalance, calculatePostedIncomeTotal } from "../src/income-balance.js";

test("محاسبه دریافت کامل درآمد", () => {
  const b = calculateIncomeBalance({ totalAmount: 1000n, status: "POSTED", receipts: [{ amount: 1000n }] });
  assert.equal(b.remaining, 0n);
  assert.equal(b.status, "RECEIVED");
});
test("محاسبه دریافت جزئی و مانده", () => {
  const b = calculateIncomeBalance({ totalAmount: 1000n, status: "POSTED", receipts: [{ amount: 300n }] });
  assert.equal(b.received, 300n);
  assert.equal(b.remaining, 700n);
  assert.equal(b.status, "PARTIAL");
});
test("پیش‌نویس هنوز درآمد قطعی نیست", () => {
  assert.equal(calculateIncomeBalance({ totalAmount: 100n, status: "DRAFT" }).status, "DRAFT");
});
test("جلوگیری از دریافت بیش از مبلغ سند", () => {
  assert.throws(() => calculateIncomeBalance({ totalAmount: 100n, receipts: [{ amount: 101n }] }));
});
test("جمع فقط درآمدهای تأییدشده", () => {
  assert.equal(calculatePostedIncomeTotal([
    { status: "POSTED", totalAmount: 200n },
    { status: "DRAFT", totalAmount: 500n }
  ]), 200n);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  excludeExpensePaymentEntries,
  calculatePostedExpenseTotal
} from "../src/expense-profit-totals.js";

test("فقط هزینه‌های تأییدشده وارد سود و زیان می‌شوند", () => {
  assert.equal(calculatePostedExpenseTotal([
    {status:"POSTED", totalAmount:100n},
    {status:"DRAFT", totalAmount:200n},
    {status:"VOIDED", totalAmount:300n}
  ]), 100n);
});

test("پرداخت هزینه دوباره هزینه محسوب نمی‌شود", () => {
  const result = excludeExpensePaymentEntries([
    {entryType:"EXPENSE", sourceType:"OPERATING_EXPENSE_PAYMENT"},
    {entryType:"EXPENSE", sourceType:"MANUAL"},
    {entryType:"OTHER_INCOME", sourceType:"MANUAL"}
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].sourceType, "MANUAL");
});

test("هزینه‌های تأییدشده با دقت BigInt جمع می‌شوند", () => {
  assert.equal(calculatePostedExpenseTotal([
    {status:"POSTED", totalAmount:"9007199254740993"},
    {status:"POSTED", totalAmount:"7"}
  ]), 9007199254741000n);
});

test("هزینه با مبلغ نامعتبر رد می‌شود", () => {
  assert.throws(() => calculatePostedExpenseTotal([
    {status:"POSTED", totalAmount:"نامعتبر"}
  ]));
});

test("هزینه تأییدشده صفر یا منفی پذیرفته نمی‌شود", () => {
  assert.throws(() => calculatePostedExpenseTotal([
    {status:"POSTED", totalAmount:0}
  ]));
  assert.throws(() => calculatePostedExpenseTotal([
    {status:"POSTED", totalAmount:-10}
  ]));
});

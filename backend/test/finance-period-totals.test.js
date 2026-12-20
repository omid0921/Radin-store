import test from "node:test";
import assert from "node:assert/strict";
import { calculateFinancePeriodTotals } from "../src/finance-period-totals.js";

test("هزینه و درآمد متفرقه را جدا محاسبه می‌کند", () => {
  const result = calculateFinancePeriodTotals([
    { entryType: "EXPENSE", amount: 1200n },
    { entryType: "OTHER_INCOME", amount: 500n },
    { entryType: "EXPENSE", amount: 300n }
  ]);
  assert.equal(result.operatingExpenses, 1500n);
  assert.equal(result.otherIncome, 500n);
});

test("دقت مبالغ بزرگ را حفظ می‌کند", () => {
  const result = calculateFinancePeriodTotals([
    { entryType: "EXPENSE", amount: 90071992547409930n }
  ]);
  assert.equal(result.operatingExpenses, 90071992547409930n);
});

test("مبلغ منفی را رد می‌کند", () => {
  assert.throws(() => calculateFinancePeriodTotals([
    { entryType: "EXPENSE", amount: -1n }
  ]));
});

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


test("هزینه‌های چک و بازیافت آن‌ها را در سود و زیان خالص می‌کند", () => {
  const result = calculateFinancePeriodTotals([
    { entryType: "CHEQUE_EXPENSE", direction: "OUT", amount: 2400n },
    { entryType: "CHEQUE_EXPENSE_RECOVERY", direction: "IN", amount: 700n },
    { entryType: "EXPENSE", direction: "IN", amount: 100n },
    { entryType: "OTHER_INCOME", direction: "IN", amount: 500n }
  ]);
  assert.equal(result.operatingExpenses, 1600n);
  assert.equal(result.otherIncome, 500n);
});

test("بازپرداخت درآمد متفرقه از درآمد دوره کسر می‌شود", () => {
  const result = calculateFinancePeriodTotals([
    { entryType: "OTHER_INCOME", direction: "IN", amount: 900n },
    { entryType: "OTHER_INCOME", direction: "OUT", amount: 150n }
  ]);
  assert.equal(result.otherIncome, 750n);
});

test("جهت تراکنش نامعتبر را رد می‌کند", () => {
  assert.throws(() => calculateFinancePeriodTotals([
    { entryType: "CHEQUE_EXPENSE", direction: "SIDEWAYS", amount: 100n }
  ]));
});

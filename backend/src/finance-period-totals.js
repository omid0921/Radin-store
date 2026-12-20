export function calculateFinancePeriodTotals(entries = []) {
  let operatingExpenses = 0n;
  let otherIncome = 0n;

  for (const entry of entries) {
    const amount = BigInt(entry.amount ?? 0);
    if (amount < 0n) throw new Error("مبلغ تراکنش مالی نامعتبر است.");
    if (entry.entryType === "EXPENSE") operatingExpenses += amount;
    else if (entry.entryType === "OTHER_INCOME") otherIncome += amount;
  }

  return { operatingExpenses, otherIncome };
}

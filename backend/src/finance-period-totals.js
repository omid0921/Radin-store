export function calculateFinancePeriodTotals(entries = []) {
  let operatingExpenses = 0n;
  let otherIncome = 0n;

  for (const entry of entries) {
    const amount = BigInt(entry.amount ?? 0);
    if (amount < 0n) throw new Error("مبلغ تراکنش مالی نامعتبر است.");

    const expenseTypes = ["EXPENSE", "CHEQUE_EXPENSE", "CHEQUE_EXPENSE_RECOVERY"];
    const direction = entry.direction || (
      entry.entryType === "OTHER_INCOME" || entry.entryType === "CHEQUE_EXPENSE_RECOVERY"
        ? "IN" : "OUT"
    );
    if (direction !== "IN" && direction !== "OUT") {
      throw new Error("جهت تراکنش مالی نامعتبر است.");
    }

    if (expenseTypes.includes(entry.entryType)) {
      operatingExpenses += direction === "IN" ? -amount : amount;
    } else if (entry.entryType === "OTHER_INCOME") {
      otherIncome += direction === "OUT" ? -amount : amount;
    }
  }

  return { operatingExpenses, otherIncome };
}

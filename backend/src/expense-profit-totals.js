export function excludeExpensePaymentEntries(entries = []) {
  return entries.filter(
    entry => !(entry.entryType === "EXPENSE" &&
      entry.sourceType === "OPERATING_EXPENSE_PAYMENT")
  );
}

export function calculatePostedExpenseTotal(records = []) {
  if (!Array.isArray(records)) throw new Error("فهرست هزینه‌ها نامعتبر است.");
  let total = 0n;

  for (const expense of records) {
    if (expense.status !== "POSTED") continue;
    let amount;
    try { amount = BigInt(expense.totalAmount); }
    catch { throw new Error("مبلغ هزینه نامعتبر است."); }
    if (amount <= 0n) throw new Error("مبلغ هزینه باید مثبت باشد.");
    total += amount;
  }

  return total;
}

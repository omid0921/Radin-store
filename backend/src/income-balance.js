export function calculateIncomeBalance(income) {
  const total = BigInt(income.totalAmount);
  if (total <= 0n) throw new Error("مبلغ درآمد باید مثبت باشد.");
  let received = 0n;
  for (const receipt of income.receipts || []) {
    const amount = BigInt(receipt.amount);
    if (amount <= 0n) throw new Error("مبلغ دریافت نامعتبر است.");
    received += amount;
  }
  if (received > total) throw new Error("دریافتی از مبلغ درآمد بیشتر است.");
  const remaining = total - received;
  const due = income.dueAt ? new Date(income.dueAt) : null;
  if (due && Number.isNaN(due.getTime())) throw new Error("تاریخ سررسید نامعتبر است.");
  const status = income.status !== "POSTED" ? "DRAFT"
    : remaining === 0n ? "RECEIVED"
    : received > 0n ? "PARTIAL"
    : due && due < new Date() ? "OVERDUE" : "UNRECEIVED";
  return { total, received, remaining, status };
}

export function calculatePostedIncomeTotal(records = []) {
  return records.filter(x => x.status === "POSTED")
    .reduce((sum, x) => sum + BigInt(x.totalAmount), 0n);
}

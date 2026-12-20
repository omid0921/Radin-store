export function calculateExpenseBalance(expense) {
  const total = BigInt(expense.totalAmount);
  if (total <= 0n) throw new Error("مبلغ هزینه باید بیشتر از صفر باشد.");

  let paid = 0n;
  for (const payment of expense.payments || []) {
    const amount = BigInt(payment.amount);
    if (amount <= 0n) throw new Error("مبلغ پرداخت نامعتبر است.");
    paid += amount;
  }

  if (paid > total) throw new Error("مجموع پرداخت‌ها از مبلغ هزینه بیشتر است.");

  const remaining = total - paid;
  const now = new Date();
  const due = expense.dueAt ? new Date(expense.dueAt) : null;
  if (due && Number.isNaN(due.getTime())) throw new Error("سررسید نامعتبر است.");

  return {
    total,
    paid,
    remaining,
    status: remaining === 0n ? "PAID" :
      paid > 0n ? "PARTIAL" :
      due && due < now ? "OVERDUE" : "UNPAID"
  };
}

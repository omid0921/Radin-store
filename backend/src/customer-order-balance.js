function sum(values, field) {
  return values.reduce((total, item) => {
    let value;
    try { value = BigInt(item[field] ?? 0); }
    catch { throw new Error("مبلغ نامعتبر است: " + field); }
    if (value < 0n) throw new Error("مبلغ منفی مجاز نیست: " + field);
    return total + value;
  }, 0n);
}

export function calculateCustomerOrderBalance({
  orders = [], payments = [], returns = [], creditEntries = []
} = {}) {
  const delivered = orders.filter(x => x.status === "DELIVERED");
  const deliveredIds = new Set(delivered.map(x => x.id));
  const sales = sum(delivered, "totalAmount");

  const receipts = payments.filter(x =>
    x.status === "CONFIRMED" &&
    deliveredIds.has(x.orderId) &&
    ["DOWN_PAYMENT", "ORDER_PAYMENT"].includes(x.type) &&
    !x.chequeExpenseId
  );
  const received = sum(receipts, "amount");

  const completedReturns = returns.filter(x =>
    x.status === "COMPLETED" && deliveredIds.has(x.orderId)
  );
  const returned = completedReturns.reduce((total, item) => {
    let amount = 0n;
    if (item.decision === "REFUND") amount = BigInt(item.refundAmount ?? 0);
    if (item.decision === "STORE_CREDIT") amount = BigInt(item.storeCreditAmount ?? 0);
    if (amount < 0n) throw new Error("مبلغ مرجوعی نامعتبر است.");
    return total + amount;
  }, 0n);

  const pendingRefunds = sum(
    payments.filter(x => x.type === "REFUND" && x.status === "PENDING"),
    "amount"
  );

  const credit = creditEntries.reduce((total, item) => {
    const amount = BigInt(item.amount ?? 0);
    if (amount < 0n) throw new Error("مبلغ اعتبار نامعتبر است.");
    if (item.entryType === "CREDIT") return total + amount;
    if (item.entryType === "DEBIT") return total - amount;
    return total;
  }, 0n);

  const appliedStoreCredit = creditEntries.reduce((total, item) => {
    if (
      item.entryType === "DEBIT" &&
      item.sourceType === "ORDER_CREDIT_RESERVATION" &&
      deliveredIds.has(item.sourceId)
    ) {
      return total + BigInt(item.amount ?? 0);
    }
    return total;
  }, 0n);

  const balance = sales - received - appliedStoreCredit;

  return {
    deliveredSales: sales.toString(),
    completedReturns: returned.toString(),
    confirmedOrderReceipts: received.toString(),
    appliedStoreCredit: appliedStoreCredit.toString(),
    netSales: (sales - returned).toString(),
    outstandingReceivable: (balance > 0n ? balance : 0n).toString(),
    customerOverpayment: (balance < 0n ? -balance : 0n).toString(),
    pendingRefunds: pendingRefunds.toString(),
    storeCreditBalance: (credit > 0n ? credit : 0n).toString()
  };
}

export function calculateServiceFinancials({
  parts = [],
  costs = [],
  payments = [],
  warrantyCovered = false
}) {
  const partsCost = parts.reduce((sum, p) => {
    const total = BigInt(p.totalCost || 0);
    const returned = BigInt(p.returnedCost || 0);
    if (returned < 0n || returned > total)
      throw new Error("بهای قطعات برگشتی نامعتبر است.");
    return sum + total - returned;
  }, 0n);
  const partsCharge = parts.reduce((sum, p) => {
    const quantity = Number(p.quantity || 0);
    const returned = Number(p.returnedQuantity || 0);
    if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(returned) ||
        quantity < 0 || returned < 0 || returned > quantity)
      throw new Error("تعداد قطعات برگشتی نامعتبر است.");
    return sum + BigInt(p.customerUnitPrice || 0) * BigInt(quantity-returned);
  }, 0n);
  const extraCharge = costs
    .filter(c => c.customerCharge)
    .reduce((s, c) => s + BigInt(c.amount || 0), 0n);
  const nonBillableCosts = costs
    .filter(c => !c.customerCharge)
    .reduce((s, c) => s + BigInt(c.amount || 0), 0n);
  const paidTotal = payments
    .filter(p => p.status === "CONFIRMED" && p.type === "SERVICE_PAYMENT")
    .reduce((s, p) => s + BigInt(p.amount || 0), 0n);

  const customerTotal = warrantyCovered ? 0n : partsCharge + extraCharge;
  const balance = customerTotal > paidTotal ? customerTotal - paidTotal : 0n;

  return {
    partsCost, partsCharge, extraCharge, nonBillableCosts,
    paidTotal, customerTotal, balance,
    waivedCustomerCharge: warrantyCovered ? partsCharge + extraCharge : 0n
  };
}

export function validateServicePaymentAmount(amountInput, balance) {
  if (typeof amountInput !== "string" || !/^[1-9]\d{0,17}$/.test(amountInput)) {
    throw Object.assign(new Error("مبلغ پرداخت معتبر نیست."), { status: 400 });
  }
  const amount = BigInt(amountInput);
  if (balance <= 0n || amount > balance) {
    throw Object.assign(new Error("مبلغ واردشده بیشتر از مانده قابل دریافت پرونده است."), { status: 409 });
  }
  return amount;
}

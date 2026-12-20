
export async function lockCustomerStoreCredit(tx, customerId) {
  if (!customerId) return false;
  if (typeof tx.$queryRaw !== "function") {
    throw new Error("قفل امن اعتبار مشتری در تراکنش در دسترس نیست.");
  }
  await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id" = ${customerId} FOR UPDATE`;
  return true;
}
export function calculateStoreCreditApplication({
  entries = [],
  orderTotal,
  useStoreCredit = false
}) {
  const total = BigInt(orderTotal);
  if (total < 0n) throw new Error("مبلغ سفارش نامعتبر است.");

  const net = entries.reduce((sum, item) => {
    const amount = BigInt(item.amount);
    if (amount < 0n) throw new Error("مبلغ اعتبار نامعتبر است.");
    return sum + (item.entryType === "CREDIT" ? amount : -amount);
  }, 0n);

  const availableCredit = net > 0n ? net : 0n;
  const applied = useStoreCredit
    ? (availableCredit < total ? availableCredit : total)
    : 0n;

  return {
    availableCredit,
    storeCreditApplied: applied,
    payableTotal: total - applied
  };
}

export async function releaseReservedStoreCredit(tx, order, reason) {
  const amount = BigInt(order.storeCreditApplied || 0n);
  if (!order.customerId || amount <= 0n) return false;

  const result = await tx.customerCreditEntry.createMany({
    data: [{
      customerId: order.customerId,
      entryType: "CREDIT",
      amount,
      description: `آزادسازی اعتبار سفارش ${order.orderNumber}: ${reason}`,
      sourceType: "ORDER_CREDIT_RELEASE",
      sourceId: order.id
    }],
    skipDuplicates: true
  });

  return result.count === 1;
}

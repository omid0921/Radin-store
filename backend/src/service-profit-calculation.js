function amount(value, field) {
  let result;
  try { result = BigInt(value ?? 0); }
  catch { throw new Error("مبلغ نامعتبر است: " + field); }
  if (result < 0n) throw new Error("مبلغ منفی مجاز نیست: " + field);
  return result;
}

export function calculateServiceProfit(services = []) {
  let revenue = 0n;
  let directCost = 0n;

  for (const service of services) {
    for (const part of service.parts || []) {
      const qty = Number(part.quantity);
      const returnedQty = Number(part.returnedQuantity || 0);
      if (!Number.isSafeInteger(qty) || !Number.isSafeInteger(returnedQty) ||
          qty < 0 || returnedQty < 0 || returnedQty > qty)
        throw new Error("تعداد قطعه خدمات یا برگشتی نامعتبر است.");
      const totalCost = amount(part.totalCost, "بهای تمام‌شده قطعه");
      const returnedCost = amount(part.returnedCost || 0, "بهای قطعه برگشتی");
      if (returnedCost > totalCost)
        throw new Error("بهای قطعه برگشتی از بهای مصرف بیشتر است.");
      revenue += amount(part.customerUnitPrice, "قیمت قطعه") * BigInt(qty-returnedQty);
      directCost += totalCost-returnedCost;
    }

    for (const cost of service.costs || []) {
      const value = amount(cost.amount, "هزینه خدمات");
      if (cost.customerCharge) revenue += value;
      else directCost += value;
    }
  }

  return { revenue, directCost, profit: revenue - directCost };
}

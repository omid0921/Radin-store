function money(value, field) {
  try {
    if (value === null || value === undefined) return null;
    const result = BigInt(value);
    if (result < 0n) throw new Error("مبلغ منفی مجاز نیست: " + field);
    return result;
  } catch (error) {
    if (error.message?.includes("مبلغ منفی")) throw error;
    throw new Error("مقدار مالی نامعتبر است: " + field);
  }
}

function quantity(value, field) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) {
    throw new Error("تعداد نامعتبر است: " + field);
  }
  return n;
}

function proportionalCost(totalCost, totalQuantity, portionQuantity) {
  if (!Number.isSafeInteger(totalQuantity) || totalQuantity < 1 ||
      !Number.isSafeInteger(portionQuantity) || portionQuantity < 1 ||
      portionQuantity > totalQuantity) {
    throw new Error("تعداد تخصیص بهای تمام‌شده نامعتبر است.");
  }
  return portionQuantity === totalQuantity
    ? totalCost
    : totalCost * BigInt(portionQuantity) / BigInt(totalQuantity);
}

export function calculateReturnedCostSnapshot({
  totalCost, originalQuantity, previousReturnedQuantity, returnQuantity
}) {
  const total = money(totalCost, "بهای کل کالای مرجوعی");
  if (total === null) return null;
  if (!Number.isSafeInteger(originalQuantity) || originalQuantity < 1 ||
      !Number.isSafeInteger(previousReturnedQuantity) || previousReturnedQuantity < 0 ||
      !Number.isSafeInteger(returnQuantity) || returnQuantity < 1 ||
      previousReturnedQuantity + returnQuantity > originalQuantity) {
    throw new Error("تعداد تجمعی کالای مرجوعی معتبر نیست.");
  }
  const cumulativeCost = quantity => quantity >= originalQuantity
    ? total
    : total * BigInt(quantity) / BigInt(originalQuantity);
  return cumulativeCost(previousReturnedQuantity + returnQuantity) -
    cumulativeCost(previousReturnedQuantity);
}

export function calculateSalesProfit({ orderItems = [], completedReturns = [] } = {}) {
  let grossSales = 0n;
  let returnedRevenue = 0n;
  let soldCost = 0n;
  let recoveredCost = 0n;
  let knownCostQuantity = 0;
  let unknownCostQuantity = 0;

  const sold = new Map();

  for (const item of orderItems) {
    const id = item.id;
    if (!id || sold.has(id)) throw new Error("شناسه ردیف فروش نامعتبر یا تکراری است.");

    const qty = quantity(item.quantity, "فروش");
    const lineTotal = money(item.lineTotal, "مبلغ فروش");
    if (lineTotal === null) throw new Error("مبلغ فروش ثبت نشده است.");

    grossSales += lineTotal;
    const unitCost = money(item.unitCostSnapshot, "بهای واحد");
    const totalCost = money(item.totalCostSnapshot, "بهای کل");
    const cost = totalCost ?? (unitCost === null ? null : unitCost * BigInt(qty));

    if (cost !== null) {
      soldCost += cost;
      knownCostQuantity += qty;
    } else {
      unknownCostQuantity += qty;
    }

    sold.set(id, {
      remainingReturnQuantity: qty,
      remainingCost: cost,
      costKnown: cost !== null
    });
  }

  for (const ret of completedReturns) {
    if (ret.decision === "REFUND") {
      returnedRevenue += money(ret.refundAmount ?? 0, "بازپرداخت");
    } else if (ret.decision === "STORE_CREDIT") {
      returnedRevenue += money(ret.storeCreditAmount ?? 0, "اعتبار مشتری");
    }

    for (const item of ret.items || []) {
      const orderItemId = item.orderItemId || item.orderItem?.id;
      const record = sold.get(orderItemId);
      if (!record) throw new Error("ردیف فروش مرجوعی در اطلاعات فروش پیدا نشد.");

      const qty = quantity(item.quantity, "مرجوعی");
      if (qty > record.remainingReturnQuantity) {
        throw new Error("تعداد کالای مرجوعی از تعداد فروخته‌شده بیشتر است.");
      }
      record.remainingReturnQuantity -= qty;

      if (item.disposition !== "RESTOCK") continue;

      if (record.costKnown) {
        const recovery = qty === record.remainingReturnQuantity + qty
          ? record.remainingCost
          : record.remainingCost * BigInt(qty) /
            BigInt(record.remainingReturnQuantity + qty);
        recoveredCost += recovery;
        soldCost -= recovery;
        record.remainingCost -= recovery;
        knownCostQuantity -= qty;
      } else {
        unknownCostQuantity -= qty;
      }
    }
  }

  if (unknownCostQuantity < 0 || knownCostQuantity < 0 || soldCost < 0n) {
    throw new Error("اطلاعات بهای تمام‌شده یا مرجوعی ناسازگار است.");
  }
  if (returnedRevenue > grossSales) {
    throw new Error("مجموع بازپرداخت و اعتبار مرجوعی از فروش بیشتر است.");
  }

  const netSales = grossSales - returnedRevenue;
  const costCoverage = unknownCostQuantity === 0 ? "COMPLETE" : "INCOMPLETE";

  return {
    grossSales,
    returnedRevenue,
    netSales,
    soldCostBeforeReturns: soldCost + recoveredCost,
    recoveredCost,
    costOfGoodsSold: soldCost,
    grossProfit: costCoverage === "COMPLETE" ? netSales - soldCost : null,
    knownCostGrossProfit: netSales - soldCost,
    knownCostQuantity,
    unknownCostQuantity,
    costCoverage
  };
}

// محاسبه سود یک دوره مستقل؛ بهای مرجوعی جدید از snapshot ثبت‌شده خوانده می‌شود.
export function calculatePeriodProfit({ orderItems = [], completedReturns = [] } = {}) {
  let grossSales = 0n;
  let returnedRevenue = 0n;
  let soldCost = 0n;
  let recoveredCost = 0n;
  let unknownCostQuantity = 0;
  let estimatedCostQuantity = 0;
  let unknownReturnedCostQuantity = 0;
  let estimatedReturnedCostQuantity = 0;

  for (const item of orderItems) {
    const qty = quantity(item.quantity, "فروش دوره");
    const revenue = money(item.lineTotal, "فروش دوره");
    if (!item.id || revenue === null) {
      throw new Error("اطلاعات ردیف فروش دوره ناقص است.");
    }

    grossSales += revenue;
    const unitCost = money(item.unitCostSnapshot, "بهای واحد فروش");
    const totalCost = money(item.totalCostSnapshot, "بهای کل فروش");

    if (totalCost !== null) {
      soldCost += totalCost;
    } else if (unitCost !== null) {
      soldCost += unitCost * BigInt(qty);
      estimatedCostQuantity += qty;
    } else {
      unknownCostQuantity += qty;
    }
  }

  for (const ret of completedReturns) {
    if (ret.decision === "REFUND") {
      returnedRevenue += money(ret.refundAmount ?? 0, "بازپرداخت مرجوعی");
    } else if (ret.decision === "STORE_CREDIT") {
      returnedRevenue += money(ret.storeCreditAmount ?? 0, "اعتبار مرجوعی");
    }

    for (const item of ret.items || []) {
      if (item.disposition !== "RESTOCK") continue;

      const qty = quantity(item.quantity, "تعداد کالای برگشتی");
      if (item.restockedCostSnapshot !== null && item.restockedCostSnapshot !== undefined) {
        const snapshot = money(item.restockedCostSnapshot, "بهای ثبت‌شده مرجوعی");
        recoveredCost += snapshot;
        if (item.restockedCostEstimated) estimatedReturnedCostQuantity += qty;
        continue;
      }

      // Legacy return rows have no frozen returned-cost allocation.
      const source = item.orderItem;
      if (!source) {
        unknownReturnedCostQuantity += qty;
        continue;
      }

      const sourceQty = Number(source.quantity);
      const totalCost = money(source.totalCostSnapshot, "بهای کل کالای برگشتی");
      const unitCost = money(source.unitCostSnapshot, "بهای واحد کالای برگشتی");
      if (totalCost !== null && Number.isSafeInteger(sourceQty) && sourceQty >= qty) {
        recoveredCost += proportionalCost(totalCost, sourceQty, qty);
        estimatedReturnedCostQuantity += qty;
      } else if (unitCost !== null) {
        recoveredCost += unitCost * BigInt(qty);
        estimatedReturnedCostQuantity += qty;
      } else {
        unknownReturnedCostQuantity += qty;
      }
    }
  }

  if (returnedRevenue > grossSales) {
    throw new Error("مجموع بازپرداخت و اعتبار مرجوعی از فروش بیشتر است.");
  }

  const netSales = grossSales - returnedRevenue;
  const costOfGoodsSold = soldCost - recoveredCost;
  const costCoverage =
    unknownCostQuantity === 0 &&
    estimatedCostQuantity === 0 &&
    unknownReturnedCostQuantity === 0 &&
    estimatedReturnedCostQuantity === 0
      ? "COMPLETE" : "INCOMPLETE";

  return {
    grossSales,
    returnedRevenue,
    netSales,
    soldCost,
    recoveredCost,
    costOfGoodsSold,
    grossProfit: costCoverage === "COMPLETE" ? netSales - costOfGoodsSold : null,
    unknownCostQuantity,
    estimatedCostQuantity,
    unknownReturnedCostQuantity,
    estimatedReturnedCostQuantity,
    costCoverage
  };
}

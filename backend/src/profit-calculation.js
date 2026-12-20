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
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new Error("تعداد نامعتبر است: " + field);
  }
  return n;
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

    const record = {
      quantity: qty,
      remainingRestock: qty,
      unitCost
    };

    if (unitCost !== null) {
      soldCost += totalCost !== null ? totalCost : unitCost * BigInt(qty);
      knownCostQuantity += qty;
    } else {
      if (totalCost !== null) throw new Error("بهای کل بدون بهای واحد معتبر نیست.");
      unknownCostQuantity += qty;
    }

    sold.set(id, record);
  }

  for (const ret of completedReturns) {
    if (ret.decision === "REFUND") {
      returnedRevenue += money(ret.refundAmount || 0, "بازپرداخت");
    } else if (ret.decision === "STORE_CREDIT") {
      returnedRevenue += money(ret.storeCreditAmount || 0, "اعتبار مشتری");
    }

    for (const item of ret.items || []) {
      if (item.disposition !== "RESTOCK") continue;

      const orderItemId = item.orderItemId || item.orderItem?.id;
      const record = sold.get(orderItemId);
      if (!record) throw new Error("ردیف فروش مرجوعی در اطلاعات فروش پیدا نشد.");

      const qty = quantity(item.quantity, "مرجوعی");
      if (qty > record.remainingRestock) {
        throw new Error("تعداد کالای سالم برگشتی از تعداد فروش بیشتر است.");
      }

      record.remainingRestock -= qty;

      if (record.unitCost !== null) {
        const recovery = record.unitCost * BigInt(qty);
        recoveredCost += recovery;
        soldCost -= recovery;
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


// محاسبه سود یک دوره مستقل؛ فروش و مرجوعی بر اساس تاریخ وقوع خودشان
export function calculatePeriodProfit({ orderItems = [], completedReturns = [] } = {}) {
  let grossSales = 0n;
  let returnedRevenue = 0n;
  let soldCost = 0n;
  let recoveredCost = 0n;
  let unknownCostQuantity = 0;
  let unknownReturnedCostQuantity = 0;

  for (const item of orderItems) {
    const qty = quantity(item.quantity, "فروش دوره");
    const revenue = money(item.lineTotal, "فروش دوره");
    if (!item.id || revenue === null) {
      throw new Error("اطلاعات ردیف فروش دوره ناقص است.");
    }

    grossSales += revenue;
    const unitCost = money(item.unitCostSnapshot, "بهای واحد فروش");
    const totalCost = money(item.totalCostSnapshot, "بهای کل فروش");

    if (unitCost === null) {
      if (totalCost !== null) throw new Error("بهای کل بدون بهای واحد معتبر نیست.");
      unknownCostQuantity += qty;
    } else {
      const expected = unitCost * BigInt(qty);
      if (totalCost !== null && totalCost !== expected) {
        throw new Error("بهای کل با تعداد و بهای واحد فروش هماهنگ نیست.");
      }
      soldCost += totalCost ?? expected;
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
      const source = item.orderItem;
      if (!source) throw new Error("بهای خرید قلم مرجوعی در اطلاعات گزارش موجود نیست.");

      const unitCost = money(source.unitCostSnapshot, "بهای خرید کالای برگشتی");
      const totalCost = money(source.totalCostSnapshot, "بهای کل کالای برگشتی");

      if (unitCost === null) {
        if (totalCost !== null) throw new Error("بهای کل مرجوعی بدون بهای واحد معتبر نیست.");
        unknownReturnedCostQuantity += qty;
      } else {
        const expected = unitCost * BigInt(qty);
        if (totalCost !== null && totalCost !== BigInt(source.quantity) * unitCost) {
          throw new Error("بهای ثبت‌شده قلم مرجوعی ناسازگار است.");
        }
        recoveredCost += expected;
      }
    }
  }

  const netSales = grossSales - returnedRevenue;
  const costOfGoodsSold = soldCost - recoveredCost;
  const costCoverage =
    unknownCostQuantity === 0 && unknownReturnedCostQuantity === 0
      ? "COMPLETE"
      : "INCOMPLETE";

  return {
    grossSales,
    returnedRevenue,
    netSales,
    soldCost,
    recoveredCost,
    costOfGoodsSold,
    grossProfit: costCoverage === "COMPLETE" ? netSales - costOfGoodsSold : null,
    unknownCostQuantity,
    unknownReturnedCostQuantity,
    costCoverage
  };
}

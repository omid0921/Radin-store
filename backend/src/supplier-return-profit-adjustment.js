export function calculateSupplierReturnCostAdjustment(returns = []) {
  let adjustment = 0n;
  for (const row of returns) {
    for (const item of row.items || []) {
      let payable;
      let returnedCost;
      try {
        payable = BigInt(item.lineTotal ?? 0);
        returnedCost = item.returnedLandedCost == null
          ? payable
          : BigInt(item.returnedLandedCost);
      } catch {
        throw new Error("مبلغ برگشت خرید برای محاسبه سود و زیان معتبر نیست.");
      }
      if (payable < 0n || returnedCost < 0n) {
        throw new Error("مبلغ برگشت خرید نمی‌تواند منفی باشد.");
      }
      adjustment += returnedCost - payable;
    }
  }
  return adjustment;
}

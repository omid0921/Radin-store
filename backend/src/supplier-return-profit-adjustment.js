export function calculateSupplierReturnCostAdjustmentDetails(returns = []) {
  let adjustment = 0n;
  let estimatedAdjustment = 0n;
  let estimatedItemCount = 0;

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

      const isEstimated = item.returnedLandedCost == null || item.returnedCostEstimated === true;
      const difference = returnedCost - payable;
      adjustment += difference;
      if (isEstimated) {
        estimatedAdjustment += difference;
        estimatedItemCount += 1;
      }
    }
  }

  return { adjustment, estimatedAdjustment, estimatedItemCount };
}

export function calculateSupplierReturnCostAdjustment(returns = []) {
  return calculateSupplierReturnCostAdjustmentDetails(returns).adjustment;
}

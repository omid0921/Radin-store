// Keep exact FIFO lot cost separate from fallback estimates based on a variant's current purchase price.
export function buildOrderCostSnapshot({ quantity, lotCost = null, fallbackUnitCost = null } = {}) {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new Error("تعداد برای ثبت بهای تمام‌شده معتبر نیست.");
  }

  if (lotCost !== null && lotCost !== undefined) {
    let exact;
    try { exact = BigInt(lotCost); }
    catch { throw new Error("بهای محموله معتبر نیست."); }
    if (exact < 0n) throw new Error("بهای محموله نمی‌تواند منفی باشد.");
    return {
      unitCostSnapshot: exact / BigInt(quantity),
      totalCostSnapshot: exact
    };
  }

  if (fallbackUnitCost !== null && fallbackUnitCost !== undefined) {
    let estimate;
    try { estimate = BigInt(fallbackUnitCost); }
    catch { throw new Error("بهای تخمینی کالا معتبر نیست."); }
    if (estimate < 0n) throw new Error("بهای تخمینی کالا نمی‌تواند منفی باشد.");
    if (estimate > 0n) {
      return {
        unitCostSnapshot: estimate,
        totalCostSnapshot: null
      };
    }
  }

  return { unitCostSnapshot: null, totalCostSnapshot: null };
}

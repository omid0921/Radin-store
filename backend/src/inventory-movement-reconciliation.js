function safeQuantity(value, field) {
  const number = Number(value ?? 0);
  if (!Number.isSafeInteger(number) || number < 0) {
    throw new Error("تعداد گردش انبار نامعتبر است: " + field);
  }
  return number;
}

// ADJUSTMENT.quantity is an absolute counted stock balance, not a delta.
// It resets the movement baseline; only later IN/OUT rows affect that baseline.
export function calculateInventoryMovementReconciliation(variants = [], movementRows = []) {
  if (!Array.isArray(variants) || !Array.isArray(movementRows)) {
    throw new Error("اطلاعات تطبیق گردش انبار معتبر نیست.");
  }

  const orderedRows = movementRows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const aTime = a.row.createdAt == null ? null : new Date(a.row.createdAt).getTime();
      const bTime = b.row.createdAt == null ? null : new Date(b.row.createdAt).getTime();
      if (aTime !== null && bTime !== null && Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) {
        return aTime - bTime;
      }
      if (aTime !== null && bTime === null) return -1;
      if (aTime === null && bTime !== null) return 1;
      const aId = String(a.row.id || "");
      const bId = String(b.row.id || "");
      return aId && bId && aId !== bId ? aId.localeCompare(bId) : a.index - b.index;
    })
    .map(entry => entry.row);

  const movements = new Map();
  for (const row of orderedRows) {
    const variantId = String(row.variantId || "");
    if (!variantId) throw new Error("شناسه تنوع کالا در گردش انبار ثبت نشده است.");
    const quantity = safeQuantity(row.quantity, "گردش");
    const type = String(row.type || "").toUpperCase();
    if (!["IN", "OUT", "ADJUSTMENT"].includes(type)) {
      throw new Error("نوع گردش انبار نامعتبر است.");
    }

    const current = movements.get(variantId) || {
      baseline: 0,
      incoming: 0,
      outgoing: 0,
      adjustmentCount: 0,
      lastAdjustmentAt: null
    };

    if (type === "ADJUSTMENT") {
      current.baseline = quantity;
      current.incoming = 0;
      current.outgoing = 0;
      current.adjustmentCount += 1;
      current.lastAdjustmentAt = row.createdAt ?? null;
    } else if (type === "IN") {
      current.incoming += quantity;
    } else {
      current.outgoing += quantity;
    }

    movements.set(variantId, current);
  }

  let unreconciledQuantity = 0;
  let excessQuantity = 0;
  const rows = variants.map(variant => {
    const variantId = String(variant.variantId || "");
    if (!variantId) throw new Error("شناسه تنوع کالا معتبر نیست.");
    const stockQuantity = safeQuantity(variant.stockQuantity, "موجودی");
    const movement = movements.get(variantId) || {
      baseline: 0, incoming: 0, outgoing: 0,
      adjustmentCount: 0, lastAdjustmentAt: null
    };
    const movementNetQuantity =
      movement.baseline + movement.incoming - movement.outgoing;
    const difference = stockQuantity - movementNetQuantity;
    if (difference > 0) unreconciledQuantity += difference;
    if (difference < 0) excessQuantity += Math.abs(difference);
    return {
      variantId,
      stockQuantity,
      baselineQuantity: movement.baseline,
      adjustmentCount: movement.adjustmentCount,
      lastAdjustmentAt: movement.lastAdjustmentAt,
      incomingQuantity: movement.incoming,
      outgoingQuantity: movement.outgoing,
      movementNetQuantity,
      unreconciledQuantity: difference
    };
  });

  return {
    summary: { unreconciledQuantity, excessQuantity },
    rows
  };
}

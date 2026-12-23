function safeQuantity(value, field) {
  const number = Number(value ?? 0);
  if (!Number.isSafeInteger(number) || number < 0) {
    throw new Error("تعداد گردش انبار نامعتبر است: " + field);
  }
  return number;
}

export function calculateInventoryMovementReconciliation(variants = [], movementGroups = []) {
  if (!Array.isArray(variants) || !Array.isArray(movementGroups)) {
    throw new Error("اطلاعات تطبیق گردش انبار معتبر نیست.");
  }

  const movements = new Map();
  for (const group of movementGroups) {
    const variantId = String(group.variantId || "");
    if (!variantId) throw new Error("شناسه تنوع کالا در گردش انبار ثبت نشده است.");
    const quantity = safeQuantity(group._sum?.quantity, "گردش");
    const type = String(group.type || "").toUpperCase();
    if (type !== "IN" && type !== "OUT") {
      throw new Error("نوع گردش انبار نامعتبر است.");
    }
    const current = movements.get(variantId) || { incoming: 0, outgoing: 0 };
    current[type === "IN" ? "incoming" : "outgoing"] += quantity;
    movements.set(variantId, current);
  }

  let unreconciledQuantity = 0;
  let excessQuantity = 0;
  const rows = variants.map(variant => {
    const variantId = String(variant.variantId || "");
    if (!variantId) throw new Error("شناسه تنوع کالا معتبر نیست.");
    const stockQuantity = safeQuantity(variant.stockQuantity, "موجودی");
    const movement = movements.get(variantId) || { incoming: 0, outgoing: 0 };
    const movementNetQuantity = movement.incoming - movement.outgoing;
    const difference = stockQuantity - movementNetQuantity;
    if (difference > 0) unreconciledQuantity += difference;
    if (difference < 0) excessQuantity += Math.abs(difference);
    return {
      variantId,
      stockQuantity,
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

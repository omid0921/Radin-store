function money(value, name) {
  let n;
  try { n = BigInt(value ?? 0); }
  catch { throw new Error("مبلغ نامعتبر است: " + name); }
  if (n < 0n) throw new Error("مبلغ منفی مجاز نیست: " + name);
  return n;
}

function allocate(amount, weights) {
  const total = weights.reduce((a, b) => a + b, 0n);
  if (amount === 0n) return weights.map(() => 0n);
  if (total <= 0n) throw new Error("مبنای تخصیص هزینه معتبر نیست.");

  const rows = weights.map((weight, index) => ({
    index,
    share: amount * weight / total,
    remainder: amount * weight % total
  }));

  let left = amount - rows.reduce((a, x) => a + x.share, 0n);
  rows.sort((a, b) =>
    a.remainder === b.remainder
      ? a.index - b.index
      : a.remainder > b.remainder ? -1 : 1
  );

  for (let i = 0; left > 0n; i++, left--) rows[i].share++;
  rows.sort((a, b) => a.index - b.index);
  return rows.map(x => x.share);
}

export function allocateSupplierLandedCosts(items, discount, shipping) {
  if (!Array.isArray(items) || !items.length)
    throw new Error("ردیف‌های فاکتور معتبر نیستند.");

  discount = money(discount, "تخفیف");
  shipping = money(shipping, "هزینه حمل");

  const rows = items.map((item, index) => {
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0)
      throw new Error("تعداد ردیف نامعتبر است.");

    const unitCost = money(item.unitCost, "قیمت خرید");
    const lineTotal = money(item.lineTotal, "جمع ردیف");
    if (lineTotal !== unitCost * BigInt(quantity))
      throw new Error("جمع ردیف با تعداد و قیمت واحد مطابقت ندارد.");

    return { index, quantity, lineTotal };
  });

  const subtotal = rows.reduce((a, x) => a + x.lineTotal, 0n);
  if (discount > subtotal)
    throw new Error("تخفیف نمی‌تواند از جمع کالاها بیشتر باشد.");

  const weights = rows.map(x => x.lineTotal);
  const discounts = allocate(discount, weights);
  const shippings = allocate(shipping, weights);

  return rows.map((row, i) => {
    const landedTotalCost = row.lineTotal - discounts[i] + shippings[i];
    return {
      index: row.index,
      discountShare: discounts[i],
      shippingShare: shippings[i],
      landedTotalCost,
      landedUnitCost: landedTotalCost / BigInt(row.quantity),
      landedRemainder: landedTotalCost % BigInt(row.quantity)
    };
  });
}

// هزینه دقیق بازه‌ای از واحدهای یک محموله؛
 // باقی‌مانده به واحدهای ابتدایی محموله تعلق می‌گیرد.
export function calculateLandedCostRange(lot, offset, quantity) {
  const totalQty = Number(lot.quantity);
  if (!Number.isSafeInteger(totalQty) || totalQty <= 0 ||
      !Number.isSafeInteger(offset) || offset < 0 ||
      !Number.isSafeInteger(quantity) || quantity <= 0 ||
      offset + quantity > totalQty) {
    throw new Error("بازه مصرف محموله نامعتبر است.");
  }

  if (lot.landedTotalCost == null) {
    return money(lot.unitCost, "بهای محموله") * BigInt(quantity);
  }

  const total = money(lot.landedTotalCost, "بهای واقعی محموله");
  const base = total / BigInt(totalQty);
  const extra = total % BigInt(totalQty);
  const start = BigInt(offset);
  const end = BigInt(offset + quantity);
  const extraUnits = (end < extra ? end : extra) -
                     (start < extra ? start : extra);

  return base * BigInt(quantity) + extraUnits;
}


// بهای واقعی بخشی از موجودی باقی‌مانده یک محموله را محاسبه می‌کند.
export function takeRemainingLandedCost(remainingCost, remainingQuantity, takeQuantity) {
  let cost;
  try { cost = BigInt(remainingCost); }
  catch { throw new Error("بهای باقی‌مانده محموله نامعتبر است."); }

  if (!Number.isSafeInteger(remainingQuantity) || remainingQuantity <= 0 ||
      !Number.isSafeInteger(takeQuantity) || takeQuantity <= 0 ||
      takeQuantity > remainingQuantity || cost < 0n) {
    throw new Error("تعداد یا بهای باقی‌مانده محموله نامعتبر است.");
  }

  const portionCost = takeQuantity === remainingQuantity
    ? cost
    : (cost * BigInt(takeQuantity)) / BigInt(remainingQuantity);

  return {
    portionCost,
    remainingCost: cost - portionCost,
    remainingQuantity: remainingQuantity - takeQuantity
  };
}

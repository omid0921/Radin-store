export function calculateComboAvailability(items = []) {
  if (!Array.isArray(items) || items.length < 2) throw new Error("سبد ترکیبی باید حداقل دو قلم متفاوت داشته باشد.");
  let available = Infinity;
  for (const item of items) {
    const required = Number(item.quantity || 0);
    const stock = Number(item.variant?.stockQuantity ?? item.stockQuantity ?? 0);
    const reserved = Number(item.variant?.reservedQuantity ?? item.reservedQuantity ?? 0);
    if (!Number.isInteger(required) || required < 1) throw new Error("تعداد اجزای سبد معتبر نیست.");
    available = Math.min(available, Math.floor(Math.max(0, stock - reserved) / required));
  }
  return Number.isFinite(available) ? available : 0;
}

export function calculateComboPrice({ subtotal, discountType = "PERCENT", discountValue = 0 }) {
  const base = BigInt(subtotal);
  const value = BigInt(discountValue);
  if (base < 0n || value < 0n) throw new Error("مبلغ سبد یا تخفیف نمی‌تواند منفی باشد.");
  let discount = 0n;
  if (discountType === "PERCENT") {
    if (value > 90n) throw new Error("تخفیف درصدی سبد نمی‌تواند بیشتر از ۹۰ درصد باشد.");
    discount = base * value / 100n;
  } else if (discountType === "AMOUNT") {
    discount = value > base ? base : value;
  } else throw new Error("نوع تخفیف سبد معتبر نیست.");
  return { subtotal: base, discount, total: base - discount };
}

export function distributeComboTotal(total, componentTotals) {
  const target = BigInt(total);
  const rows = componentTotals.map(x => ({ id: x.id, amount: BigInt(x.amount) }));
  const base = rows.reduce((sum, x) => sum + x.amount, 0n);
  if (target < 0n || rows.some(x => x.amount < 0n) || target > base) throw new Error("توزیع مبلغ سبد معتبر نیست.");
  if (base === 0n) return rows.map(x => ({ id: x.id, amount: 0n }));
  let used = 0n;
  return rows.map((row, index) => {
    const amount = index === rows.length - 1 ? target - used : target * row.amount / base;
    used += amount;
    return { id: row.id, amount };
  });
}

export function validateComboWindow({ isActive, startsAt, endsAt }, now = new Date()) {
  if (!isActive) return false;
  if (startsAt && new Date(startsAt) > now) return false;
  if (endsAt && new Date(endsAt) <= now) return false;
  return true;
}

export function calculateComboLineAllocations({ components = [], discountType = "PERCENT", discountValue = 0 }) {
  if (!Array.isArray(components) || components.length < 2) throw new Error("اجزای سبد معتبر نیستند.");
  const rows = components.map(x => {
    const quantity = Number(x.quantity);
    const unitPrice = BigInt(x.unitPrice);
    if (!Number.isInteger(quantity) || quantity < 1 || unitPrice < 1n) throw new Error("قیمت یا تعداد جزء سبد معتبر نیست.");
    return { id: x.id, quantity, unitPrice, amount: unitPrice * BigInt(quantity) };
  });
  const subtotal = rows.reduce((sum, x) => sum + x.amount, 0n);
  const requested = calculateComboPrice({ subtotal, discountType, discountValue });
  let remainingDiscount = requested.discount;
  const priced = rows.map((row, index) => {
    const allocated = index === rows.length - 1
      ? remainingDiscount
      : requested.discount * row.amount / subtotal;
    const perUnitDiscount = allocated / BigInt(row.quantity);
    const actualDiscount = perUnitDiscount * BigInt(row.quantity);
    remainingDiscount -= actualDiscount;
    const unitPrice = row.unitPrice - perUnitDiscount;
    if (unitPrice < 1n) throw new Error("تخفیف سبد بیش از حد مجاز است.");
    return { id: row.id, quantity: row.quantity, unitPrice, lineTotal: unitPrice * BigInt(row.quantity) };
  });
  const total = priced.reduce((sum, x) => sum + x.lineTotal, 0n);
  return { subtotal, discount: subtotal - total, total, components: priced };
}

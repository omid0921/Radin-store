function validQuantity(value, label) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new Error(`${label} باید عدد صحیح و غیرمنفی باشد.`);
  }
  return n;
}

export function calculateCountDifference(snapshot, counted) {
  const base = validQuantity(snapshot, "موجودی مبنا");
  const actual = validQuantity(counted, "موجودی شمارش‌شده");
  return actual - base;
}

export function calculateAdjustedStock(current, snapshot, counted, reserved = 0) {
  const stock = validQuantity(current, "موجودی فعلی");
  const held = validQuantity(reserved, "موجودی رزروشده");
  const difference = calculateCountDifference(snapshot, counted);
  const target = stock + difference;

  if (!Number.isSafeInteger(target) || target < 0) {
    throw new Error("نتیجه تعدیل موجودی نامعتبر است.");
  }
  if (target < held) {
    throw new Error("موجودی شمارش‌شده از مقدار رزروشده کمتر می‌شود.");
  }
  return { difference, target };
}

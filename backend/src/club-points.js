const positiveInt = (value, label = "امتیاز") => {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new Error(`${label} باید عدد صحیح مثبت باشد.`);
  }
  return n;
};

export function summarizeClubPoints(entries = []) {
  let earned = 0;
  let spent = 0;
  let reserved = 0;

  for (const entry of entries) {
    if (entry.status !== "POSTED") continue;
    const amount = positiveInt(entry.amount);
    if (entry.type === "CREDIT") earned += amount;
    else if (entry.type === "DEBIT") spent += amount;
    else if (entry.type === "RESERVE") reserved += amount;
    else if (entry.type === "RELEASE") reserved -= amount;
  }

  if (reserved < 0) throw new Error("وضعیت رزرو امتیازها نامعتبر است.");
  const available = earned - spent - reserved;
  if (available < 0) throw new Error("موجودی امتیاز نمی‌تواند منفی شود.");

  return { earned, spent, reserved, available };
}

export function validateClubReward({ pointsCost, stockQuantity, costAmount = 0 }) {
  const points = positiveInt(pointsCost, "امتیاز جایزه");
  const stock = Number(stockQuantity);
  const cost = Number(costAmount);

  if (!Number.isSafeInteger(stock) || stock < 0) {
    throw new Error("موجودی جایزه نامعتبر است.");
  }
  if (!Number.isSafeInteger(cost) || cost < 0) {
    throw new Error("بهای تمام‌شده جایزه نامعتبر است.");
  }
  return { pointsCost: points, stockQuantity: stock, costAmount: BigInt(cost) };
}

export function canRequestClubReward({ entries = [], balance: precomputedBalance, pointsCost, stockQuantity, isActive }) {
  if (!isActive) return { ok: false, reason: "جایزه در حال حاضر فعال نیست." };
  if (Number(stockQuantity) <= 0) return { ok: false, reason: "موجودی این جایزه تمام شده است." };

  const balance = precomputedBalance || summarizeClubPoints(entries);
  const cost = positiveInt(pointsCost, "امتیاز جایزه");

  if (balance.available < cost) {
    return {
      ok: false,
      reason: "امتیاز کافی نیست.",
      available: balance.available,
      needed: cost
    };
  }
  return { ok: true, available: balance.available, remaining: balance.available - cost };
}

export function summarizeClubPointGroups(groups = []) {
  const totals = { earned: 0, spent: 0, reserved: 0 };
  for (const group of groups) {
    if (group.status !== "POSTED") continue;
    const value = Number(group._sum?.amount ?? 0);
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error("مجموع امتیازها نامعتبر است.");
    }
    if (group.type === "CREDIT") totals.earned += value;
    else if (group.type === "DEBIT") totals.spent += value;
    else if (group.type === "RESERVE") totals.reserved += value;
    else if (group.type === "RELEASE") totals.reserved -= value;
  }
  if (![totals.earned, totals.spent, totals.reserved].every(Number.isSafeInteger) ||
      totals.reserved < 0) {
    throw new Error("وضعیت رزرو امتیازها نامعتبر است.");
  }
  const available = totals.earned - totals.spent - totals.reserved;
  if (!Number.isSafeInteger(available) || available < 0) {
    throw new Error("موجودی امتیاز نمی‌تواند منفی شود.");
  }
  return { ...totals, available };
}

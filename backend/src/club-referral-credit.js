function amount(value) {
  const n = BigInt(value ?? 0);
  if (n < 0n) throw new Error("مبلغ اعتبار نمی‌تواند منفی باشد.");
  return n;
}

export function addMonthsClamped(date, months) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime()) ||
      !Number.isInteger(months) || months < 0) {
    throw new Error("تاریخ یا تعداد ماه معتبر نیست.");
  }
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(
    result.getUTCFullYear(), result.getUTCMonth() + 1, 0
  )).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export function calculateReferralCreditBalance({ entries = [], usages = [] }) {
  let earned = 0n;
  let reversed = 0n;
  let reserved = 0n;
  let spent = 0n;
  let returned = 0n;

  for (const entry of entries) {
    const value = amount(entry.amount);
    if (entry.type === "EARNED") earned += value;
    else if (entry.type === "REVERSAL") reversed += value;
  }

  for (const usage of usages) {
    const held = amount(usage.reservedAmount);
    const used = amount(usage.spentAmount);
    const restored = amount(usage.returnedAmount);

    if (restored > used) throw new Error("اعتبار برگشتی از اعتبار مصرف‌شده بیشتر است.");

    if (usage.status === "RESERVED") reserved += held;
    if (usage.status === "SPENT") {
      spent += used - restored;
      returned += restored;
    }
  }

  const gross = earned - reversed;
  const available = gross - reserved - spent;

  return {
    earned, reversed, reserved, spent, returned,
    available: available > 0n ? available : 0n,
    deficit: available < 0n ? -available : 0n
  };
}

export function calculateReferralCreditRefund({
  spentAmount, alreadyReturned = 0n,
  cumulativeRefundAmount, originalOrderTotal
}) {
  const spent = amount(spentAmount);
  const previous = amount(alreadyReturned);
  const refund = amount(cumulativeRefundAmount);
  const total = amount(originalOrderTotal);

  if (total <= 0n || previous > spent) {
    throw new Error("اطلاعات بازپرداخت اعتبار معتبر نیست.");
  }

  const eligibleRefund = refund > total ? total : refund;
  const target = spent * eligibleRefund / total;
  const delta = target - previous;

  return {
    totalReturned: target,
    amountToRestore: delta > 0n ? delta : 0n
  };
}

export function calculateReferralCreditReservation(balance, orderTotal, enabled) {
  const available = amount(balance);
  const total = amount(orderTotal);
  if (!enabled) return 0n;
  return available < total ? available : total;
}


export async function releaseReservedReferralCredit(tx, order, reason = "آزادسازی اعتبار معرفی") {
  if (!order?.id) return false;
  const changed = await tx.clubReferralCreditUsage.updateMany({
    where: { orderId: order.id, status: "RESERVED" },
    data: { status: "RELEASED" }
  });
  return changed.count === 1;
}

export async function spendReservedReferralCredit(tx, order) {
  if (!order?.id) return false;
  const usage = await tx.clubReferralCreditUsage.findUnique({ where: { orderId: order.id } });
  if (!usage || usage.status !== "RESERVED") return false;
  const changed = await tx.clubReferralCreditUsage.updateMany({
    where: { id: usage.id, status: "RESERVED" },
    data: { status: "SPENT", spentAmount: usage.reservedAmount }
  });
  if (changed.count !== 1) {
    const latest = await tx.clubReferralCreditUsage.findUnique({ where: { id: usage.id } });
    if (latest?.status === "SPENT") return false;
    throw new Error("تثبیت مصرف اعتبار معرفی سفارش انجام نشد.");
  }
  return true;
}

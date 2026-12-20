export function calculateReferralProfit(orderItems = [], completedReturns = []) {
  let revenue = 0n;
  let cost = 0n;
  let returnedRevenue = 0n;
  let recoveredCost = 0n;
  let completeCost = true;

  for (const item of orderItems) {
    const qty = BigInt(item.quantity || 0);
    const line = BigInt(item.lineTotal || 0);
    if (qty < 0n || line < 0n) throw new Error("اطلاعات فروش نامعتبر است.");
    revenue += line;

    if (item.unitCostSnapshot == null) {
      completeCost = false;
      continue;
    }

    const unit = BigInt(item.unitCostSnapshot);
    const total = item.totalCostSnapshot == null
      ? unit * qty : BigInt(item.totalCostSnapshot);

    if (unit < 0n || total !== unit * qty) {
      throw new Error("بهای تمام‌شده سفارش ناسازگار است.");
    }
    cost += total;
  }

  for (const ret of completedReturns) {
    if (ret.decision === "REFUND") {
      returnedRevenue += BigInt(ret.refundAmount || 0);
    } else if (ret.decision === "STORE_CREDIT") {
      returnedRevenue += BigInt(ret.storeCreditAmount || 0);
    }

    for (const item of ret.items || []) {
      if (item.disposition !== "RESTOCK") continue;

      const source = item.orderItem;
      if (!source || source.unitCostSnapshot == null) {
        completeCost = false;
        continue;
      }

      recoveredCost +=
        BigInt(source.unitCostSnapshot) * BigInt(item.quantity || 0);
    }
  }

  if (!completeCost) return { completeCost: false, profit: 0n };

  if (returnedRevenue > revenue || recoveredCost > cost) {
    throw new Error("اطلاعات مرجوعی با فروش اصلی سازگار نیست.");
  }

  const profit = revenue - returnedRevenue - cost + recoveredCost;
  return { completeCost: true, profit: profit > 0n ? profit : 0n };
}

export function calculateReferralCredit(profit, rateBps = 500) {
  const amount = BigInt(profit);
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000) {
    throw new Error("نرخ اعتبار معرفی معتبر نیست.");
  }
  return amount > 0n ? amount * BigInt(rateBps) / 10000n : 0n;
}

import { addMonthsClamped } from "./club-referral-credit.js";

function addMonths(date, months) {
  return addMonthsClamped(date, months);
}

export async function syncReferralOrderReward(tx, {
  orderId, actorId, eventType, eventId
}) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      customerId: true,
      status: true,
      deliveredAt: true,
      items: {
        select: {
          id: true,
          quantity: true,
          lineTotal: true,
          unitCostSnapshot: true,
          totalCostSnapshot: true
        }
      }
    }
  });

  // فروش حضوری ناشناس یا سفارش تحویل‌نشده مشمول معرفی نیست.
  if (!order || !order.customerId || order.status !== "DELIVERED") return null;

  const referral = await tx.clubReferral.findUnique({
    where: { inviteeId: order.customerId }
  });
  if (!referral || referral.status === "REJECTED") return null;

  const existing = await tx.clubReferralOrderReward.findUnique({
    where: { orderId: order.id }
  });

  const settings = await tx.clubReferralSettings.upsert({
    where: { id: "GLOBAL" },
    create: { id: "GLOBAL", rateBps: 500, validityMonths: 12 },
    update: {}
  });

  // غیرفعال‌کردن طرح مانع اصلاح اعتبار سفارش‌های قبلی پس از مرجوعی نمی‌شود.
  if (!settings.enabled && !existing) return null;

  let qualifiedAt = referral.qualifiedAt;
  let expiresAt = referral.expiresAt;
  let rateBps = referral.rewardRateBps;

  if (!qualifiedAt) {
    if (!order.deliveredAt) return null;
    qualifiedAt = order.deliveredAt;
    expiresAt = addMonths(qualifiedAt, settings.validityMonths);
    rateBps = settings.rateBps;

    await tx.clubReferral.update({
      where: { id: referral.id },
      data: {
        status: "QUALIFIED",
        qualifyingOrderId: order.id,
        qualifiedAt,
        expiresAt,
        rewardRateBps: rateBps
      }
    });
  } else if (!expiresAt || rateBps == null) {
    expiresAt = expiresAt || addMonths(qualifiedAt, settings.validityMonths);
    rateBps = rateBps ?? settings.rateBps;

    await tx.clubReferral.update({
      where: { id: referral.id },
      data: { expiresAt, rewardRateBps: rateBps }
    });
  }

  // سفارش جدید پس از پایان دوره مشمول نیست؛ اصلاح سفارش قبلی همچنان مجاز است.
  if (!existing && order.deliveredAt > expiresAt) return null;

  const returns = await tx.customerReturn.findMany({
    where: { orderId: order.id, status: "COMPLETED" },
    select: {
      decision: true,
      refundAmount: true,
      storeCreditAmount: true,
      items: {
        select: {
          quantity: true,
          disposition: true,
          orderItem: { select: { unitCostSnapshot: true } }
        }
      }
    }
  });

  const calculated = calculateReferralProfit(order.items, returns);
  const target = calculated.completeCost
    ? calculateReferralCredit(calculated.profit, rateBps)
    : 0n;

  const previous = existing?.creditedAmount ?? 0n;
  const delta = target - previous;

  const reward = existing
    ? await tx.clubReferralOrderReward.update({
        where: { id: existing.id },
        data: {
          profitBase: calculated.profit,
          creditedAmount: target
        }
      })
    : await tx.clubReferralOrderReward.create({
        data: {
          referralId: referral.id,
          orderId: order.id,
          profitBase: calculated.profit,
          rateBps,
          creditedAmount: target
        }
      });

  if (delta !== 0n) {
    const amount = delta > 0n ? delta : -delta;
    const sourceId = `${eventType || "ORDER"}:${eventId || order.id}`;

    await tx.clubReferralCreditEntry.create({
      data: {
        customerId: referral.inviterId,
        referralId: referral.id,
        rewardId: reward.id,
        type: delta > 0n ? "EARNED" : "REVERSAL",
        amount,
        sourceType: "CLUB_REFERRAL_ADJUSTMENT",
        sourceId,
        description: delta > 0n
          ? "اعتبار حاصل از معرفی دوستان"
          : "اصلاح اعتبار معرفی به علت مرجوعی"
      }
    });

    const { ensureChartOfAccounts } = await import("./chart-of-accounts.js");
    const { createJournalEntry } = await import("./journal-ledger.js");
    await ensureChartOfAccounts(tx);

    await createJournalEntry(tx, {
      sourceType: "CLUB_REFERRAL_ADJUSTMENT",
      sourceId,
      occurredAt: new Date(),
      description: delta > 0n
        ? "ثبت هزینه و بدهی اعتبار معرفی دوستان"
        : "برگشت اعتبار معرفی دوستان",
      recordedById: actorId,
      lines: delta > 0n ? [
        { accountCode: "6040", debit: amount, credit: 0n },
        { accountCode: "2060", debit: 0n, credit: amount }
      ] : [
        { accountCode: "2060", debit: amount, credit: 0n },
        { accountCode: "6040", debit: 0n, credit: amount }
      ]
    });
  }

  const positiveRewards = await tx.clubReferralOrderReward.count({
    where: { referralId: referral.id, creditedAmount: { gt: 0n } }
  });

  await tx.clubReferral.update({
    where: { id: referral.id },
    data: {
      status: positiveRewards ? "REWARDED" : "QUALIFIED",
      ...(positiveRewards && !referral.rewardedAt
        ? { rewardedAt: new Date() } : {})
    }
  });

  return { reward, delta };
}

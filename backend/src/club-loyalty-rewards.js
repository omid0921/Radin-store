import { calculateReferralProfit, calculateReferralCredit } from "./club-referral-rewards.js";
import { lockCustomerStoreCredit } from "./store-credit.js";
import { ensureChartOfAccounts } from "./chart-of-accounts.js";
import { createJournalEntry } from "./journal-ledger.js";

export function calculateLoyaltyCredit(profit, isWholesaleOrder = false) {
  const rateBps = isWholesaleOrder ? 1000 : 2000;
  return {
    rateBps,
    amount: calculateReferralCredit(profit, rateBps)
  };
}

export async function syncClubLoyaltyReward(tx, {
  orderId, actorId, eventType = "ORDER", eventId, occurredAt
}) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true, orderNumber: true, customerId: true, status: true,
      isWholesaleOrder: true, deliveredAt: true,
      items: {
        select: {
          id: true, quantity: true, lineTotal: true,
          unitCostSnapshot: true, totalCostSnapshot: true
        }
      }
    }
  });
  if (!order || !order.customerId || order.status !== "DELIVERED") return null;
  if (!["ORDER", "RETURN"].includes(eventType)) {
    throw new Error("رویداد اعتبار وفاداری معتبر نیست.");
  }

  const sourceType = eventType === "ORDER"
    ? "CLUB_LOYALTY_EARNED" : "CLUB_LOYALTY_ADJUSTMENT";
  const sourceId = eventType === "ORDER"
    ? order.id : `${order.id}:${String(eventId || "")}`;
  if (eventType === "RETURN" && !eventId) {
    throw new Error("شناسه مرجوعی برای اصلاح اعتبار وفاداری الزامی است.");
  }

  const existingEvent = await tx.customerCreditEntry.findFirst({
    where: { sourceType, sourceId },
    select: { id: true }
  });
  if (existingEvent) return { repeated: true, entryId: existingEvent.id };

  await lockCustomerStoreCredit(tx, order.customerId);

  const returns = await tx.customerReturn.findMany({
    where: { orderId: order.id, status: "COMPLETED" },
    select: {
      decision: true, refundAmount: true, storeCreditAmount: true,
      items: {
        select: {
          quantity: true, disposition: true,
          restockedCostSnapshot: true, restockedCostEstimated: true
        }
      }
    }
  });
  const calculated = calculateReferralProfit(order.items, returns);
  const loyalty = calculated.completeCost
    ? calculateLoyaltyCredit(calculated.profit, order.isWholesaleOrder)
    : { rateBps: order.isWholesaleOrder ? 1000 : 2000, amount: 0n };

  const priorEntries = await tx.customerCreditEntry.findMany({
    where: {
      customerId: order.customerId,
      OR: [
        { sourceType: "CLUB_LOYALTY_EARNED", sourceId: order.id },
        { sourceType: "CLUB_LOYALTY_ADJUSTMENT", sourceId: { startsWith: order.id + ":" } }
      ]
    },
    select: { entryType: true, amount: true }
  });
  const previous = priorEntries.reduce((sum, entry) =>
    sum + (entry.entryType === "CREDIT" ? BigInt(entry.amount) : -BigInt(entry.amount)), 0n);
  const delta = loyalty.amount - previous;
  if (delta === 0n) return { repeated: false, delta: 0n, amount: loyalty.amount };

  const amount = delta > 0n ? delta : -delta;
  const entryType = delta > 0n ? "CREDIT" : "DEBIT";
  const isInitial = eventType === "ORDER";
  const ratePercent = loyalty.rateBps / 100;
  const profitNote = `سود واجد شرایط: ${calculated.profit.toString()} تومان · نرخ ${ratePercent}٪`;
  const description = (delta > 0n
    ? isInitial
      ? `اعتبار وفاداری فاکتور ${order.orderNumber}`
      : `افزایش اعتبار وفاداری فاکتور ${order.orderNumber} بابت مرجوعی`
    : `اصلاح کاهشی اعتبار وفاداری فاکتور ${order.orderNumber} بابت مرجوعی`) + " | " + profitNote;

  await tx.customerCreditEntry.create({
    data: {
      customerId: order.customerId,
      entryType,
      amount,
      description,
      sourceType,
      sourceId
    }
  });

  await ensureChartOfAccounts(tx);
  await createJournalEntry(tx, {
    sourceType,
    sourceId,
    occurredAt: occurredAt || (eventType === "ORDER" ? order.deliveredAt : new Date()),
    description: delta > 0n
      ? "ثبت اعتبار وفاداری مشتری"
      : "اصلاح اعتبار وفاداری مشتری بابت مرجوعی",
    recordedById: actorId,
    lines: delta > 0n ? [
      { accountCode: "6040", debit: amount, credit: 0n },
      { accountCode: "2060", debit: 0n, credit: amount }
    ] : [
      { accountCode: "2060", debit: amount, credit: 0n },
      { accountCode: "6040", debit: 0n, credit: amount }
    ]
  });

  return { repeated: false, delta, amount: loyalty.amount, rateBps: loyalty.rateBps };
}

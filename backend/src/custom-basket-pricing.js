"use strict";

import { takeRemainingLandedCost } from "./landed-cost.js";

export function calculateCustomBasketProfitDiscount({ unitPrice, quantity, totalCost, profitShareBps }) {
  const price = BigInt(unitPrice);
  const cost = BigInt(totalCost);
  const qty = Number(quantity);
  const bps = Number(profitShareBps);
  if (price < 0n || cost < 0n || !Number.isSafeInteger(qty) || qty < 1 ||
      !Number.isInteger(bps) || bps < 0 || bps > 10000) {
    throw new Error("اطلاعات محاسبه سبد انتخابی معتبر نیست.");
  }
  const salesTotal = price * BigInt(qty);
  const grossProfit = salesTotal - cost;
  const discountAmount = grossProfit > 0n
    ? (grossProfit * BigInt(bps)) / 10000n
    : 0n;
  return { salesTotal, grossProfit, discountAmount, lineTotal: salesTotal - discountAmount };
}

export function estimateCustomBasketFifoCost(lots, quantity, fallbackUnitCost = null) {
  let remaining = Number(quantity);
  if (!Number.isSafeInteger(remaining) || remaining < 1) throw new Error("تعداد سبد انتخابی معتبر نیست.");
  let totalCost = 0n;
  for (const lot of lots || []) {
    if (remaining <= 0) break;
    const lotQuantity = Number(lot.remainingQuantity || 0);
    if (!Number.isSafeInteger(lotQuantity) || lotQuantity <= 0) continue;
    const take = Math.min(remaining, lotQuantity);
    const remainingCost = lot.remainingLandedCost == null
      ? BigInt(lot.unitCost || 0) * BigInt(lotQuantity)
      : BigInt(lot.remainingLandedCost);
    totalCost += takeRemainingLandedCost(remainingCost, lotQuantity, take).portionCost;
    remaining -= take;
  }
  if (remaining > 0) {
    if (fallbackUnitCost == null || BigInt(fallbackUnitCost) <= 0n) return null;
    totalCost += BigInt(fallbackUnitCost) * BigInt(remaining);
  }
  return totalCost;
}

export function calculateCustomBasketLinePricing({
  unitPrice,
  quantity,
  lots,
  fallbackUnitCost = null,
  profitShareBps
}) {
  const salesTotal = BigInt(unitPrice) * BigInt(quantity);
  const totalCost = estimateCustomBasketFifoCost(lots, quantity, fallbackUnitCost);
  const calculation = calculateCustomBasketProfitDiscount({
    unitPrice,
    quantity,
    totalCost: totalCost ?? salesTotal,
    profitShareBps
  });
  const discountAmount = totalCost == null ? 0n : calculation.discountAmount;
  return {
    salesTotal,
    totalCost,
    discountAmount,
    lineTotal: salesTotal - discountAmount,
    costAvailable: totalCost != null
  };
}

export function loyaltyBenefits(count, wholesale = false) {
  const n = Math.max(0, Number(count) || 0);
  const eligible = n >= 5;
  const bps = !eligible ? 0 : n >= 50
    ? (wholesale ? 500 : 1000)
    : (wholesale ? 200 : 500);
  return {
    completedPurchases: n,
    discountBps: bps,
    discountPercent: bps / 100,
    nextMilestone: n < 5 ? 5 : n < 50 ? 50 : null,
    purchasesToNextMilestone: n < 5 ? 5-n : n < 50 ? 50-n : 0
  };
}

export function applyLoyaltyDiscount(amount, discountBps) {
  const value = BigInt(amount);
  const bps = BigInt(discountBps);
  if (value < 0n || bps < 0n || bps > 10000n)
    throw new RangeError("Invalid loyalty discount");
  return value - (value * bps / 10000n);
}

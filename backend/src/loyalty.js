export function applyLoyaltyDiscount(amount, discountBps) {
  const value = BigInt(amount);
  const bps = BigInt(discountBps);
  if (value < 0n || bps < 0n || bps > 10000n)
    throw new RangeError("Invalid loyalty discount");
  return value - (value * bps / 10000n);
}

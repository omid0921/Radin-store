
const TIERS = [
  { min: 1, max: 9, key: "tier1" },
  { min: 10, max: 99, key: "tier2" },
  { min: 100, max: Infinity, key: "tier3" },
];

function asBigInt(value, label = "price") {
  try {
    const result = BigInt(value ?? 0);
    if (result < 0n) throw new Error();
    return result;
  } catch {
    throw new TypeError(`${label} must be a non-negative integer`);
  }
}

function roundRatio(numerator, denominator) {
  if (denominator <= 0n) {
    throw new RangeError("Invalid denominator");
  }
  return (numerator + denominator / 2n) / denominator;
}

function applyPercentDiscount(price, basisPoints) {
  const rate = BigInt(basisPoints ?? 0);
  if (rate < 0n || rate > 10000n) {
    throw new RangeError("Discount must be between 0 and 100 percent");
  }
  return roundRatio(price * (10000n - rate), 10000n);
}

function applyConfiguredDiscount(price, enabled, type, value) {
  if (!enabled) return price;

  const amount = asBigInt(value ?? 0, "discount");

  if (type === "PERCENT") {
    return applyPercentDiscount(price, amount);
  }

  if (type === "AMOUNT") {
    return price > amount ? price - amount : 0n;
  }

  throw new TypeError("Unsupported discount type");
}

function calculateChequePrice(cashPrice, monthlyRateBps = 400, months = 1) {
  const base = asBigInt(cashPrice);
  const rate = BigInt(monthlyRateBps);

  if (!Number.isInteger(months) || months < 1 || months > 3) {
    throw new RangeError("Cheque term must be 1, 2, or 3 months");
  }

  if (rate < 0n || rate > 10000n) {
    throw new RangeError("Invalid monthly cheque rate");
  }

  const numerator = (10000n + rate) ** BigInt(months);
  const denominator = 10000n ** BigInt(months);

  return roundRatio(base * numerator, denominator);
}

function getQuantityTier(quantity) {
  const count = Number(quantity);

  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError("Quantity must be a positive integer");
  }

  return TIERS.find(
    tier => count >= tier.min && count <= tier.max
  ).key;
}

function calculateVariantPrices(variant, settings = {}) {
  const retailBase = asBigInt(variant.retailPrice, "retailPrice");
  const wholesaleBase = asBigInt(variant.wholesalePrice, "wholesalePrice");

  const retail = applyConfiguredDiscount(
    retailBase,
    settings.retailDiscountEnabled,
    settings.retailDiscountType,
    settings.retailDiscountValue
  );

  const wholesaleDiscountedBase = applyConfiguredDiscount(
    wholesaleBase,
    settings.wholesaleDiscountEnabled,
    settings.wholesaleDiscountType,
    settings.wholesaleDiscountValue
  );

  const cash = {
    base: wholesaleDiscountedBase,
    tier1: applyPercentDiscount(
      wholesaleDiscountedBase,
      settings.cashTier1DiscountBps ?? 0
    ),
    tier2: applyPercentDiscount(
      wholesaleDiscountedBase,
      settings.cashTier2DiscountBps ?? 0
    ),
    tier3: applyPercentDiscount(
      wholesaleDiscountedBase,
      settings.cashTier3DiscountBps ?? 0
    ),
  };

  const result = {
    retail,
    wholesaleCash: cash,
    wholesaleCheque: {},
  };

  const monthlyRate = settings.monthlyChequeRateBps ?? 400;

  for (const months of [1, 2, 3]) {
    const term = {};

    for (const key of ["base", "tier1", "tier2", "tier3"]) {
      term[key] = calculateChequePrice(
        cash[key],
        monthlyRate,
        months
      );
    }

    result.wholesaleCheque[months] = term;
  }

  return result;
}

// تبدیل محاسبات به فیلدهای دیتابیس؛ قیمت‌های دستی را بازنویسی نمی‌کند.
function toStoredPriceFields(prices) {
  const fields = {};

  for (const key of ["tier1", "tier2", "tier3"]) {
    fields[`wholesaleCash${key[0].toUpperCase()}${key.slice(1)}Price`] =
      prices.wholesaleCash[key];
  }

  for (const months of [1, 2, 3]) {
    const term = prices.wholesaleCheque[months];
    const prefix = `wholesaleCheque${months}Month`;

    fields[`${prefix}BasePrice`] = term.base;

    for (const key of ["tier1", "tier2", "tier3"]) {
      fields[`${prefix}${key[0].toUpperCase()}${key.slice(1)}Price`] =
        term[key];
    }
  }

  return fields;
}

function resolveUnitPrice(prices, pricingType, quantity, chequeMonths = null) {
  const tier = getQuantityTier(quantity);

  if (pricingType === "RETAIL") {
    return asBigInt(prices.retail);
  }

  if (pricingType === "WHOLESALE_CASH") {
    return asBigInt(prices.wholesaleCash[tier]);
  }

  if (pricingType === "WHOLESALE_CHEQUE") {
    const months = Number(chequeMonths);

    if (![1, 2, 3].includes(months)) {
      throw new RangeError("A valid cheque term is required");
    }

    return asBigInt(prices.wholesaleCheque[months][tier]);
  }

  throw new TypeError("Unsupported pricing type");
}

export {
  TIERS,
  applyConfiguredDiscount,
  applyPercentDiscount,
  calculateChequePrice,
  calculateVariantPrices,
  getQuantityTier,
  resolveUnitPrice,
  toStoredPriceFields,
};

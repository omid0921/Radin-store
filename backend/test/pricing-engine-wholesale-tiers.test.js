import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateVariantPrices,
  resolveUnitPrice
} from "../src/pricing-engine.js";

const settings = {
  monthlyChequeRateBps: 400,
  cashTier1DiscountBps: 400,
  cashTier2DiscountBps: 700,
  cashTier3DiscountBps: 1000
};

test("wholesale quantity tiers apply 4%, 7%, and 10% to the wholesale base", () => {
  const prices = calculateVariantPrices(
    { retailPrice: 1200000n, wholesalePrice: 1000000n },
    settings
  );

  assert.equal(prices.wholesaleCash.tier1, 960000n);
  assert.equal(prices.wholesaleCash.tier2, 930000n);
  assert.equal(prices.wholesaleCash.tier3, 900000n);
});

test("quantity boundaries resolve to the correct wholesale tier", () => {
  const prices = calculateVariantPrices(
    { retailPrice: 1200000n, wholesalePrice: 1000000n },
    settings
  );

  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CASH", 1), 960000n);
  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CASH", 9), 960000n);
  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CASH", 10), 930000n);
  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CASH", 99), 930000n);
  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CASH", 100), 900000n);
});

test("cheque price compounds 4% monthly after the quantity discount", () => {
  const prices = calculateVariantPrices(
    { retailPrice: 1200000n, wholesalePrice: 1000000n },
    settings
  );

  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CHEQUE", 10, 1), 967200n);
  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CHEQUE", 10, 2), 1005888n);
  assert.equal(resolveUnitPrice(prices, "WHOLESALE_CHEQUE", 10, 3), 1046124n);
});

test("cheque prices require a valid 1, 2, or 3 month term", () => {
  const prices = calculateVariantPrices(
    { retailPrice: 1200000n, wholesalePrice: 1000000n },
    settings
  );

  assert.throws(
    () => resolveUnitPrice(prices, "WHOLESALE_CHEQUE", 10, null),
    /valid cheque term/i
  );
});

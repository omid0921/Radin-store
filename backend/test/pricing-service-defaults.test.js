import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, getPricingSettings, savePricingSettings } from "../src/pricing-service.js";
import { calculateCustomBasketProfitDiscount } from "../src/custom-basket-pricing.js";

test("pricing defaults preserve approved wholesale tiers and enable customer-built baskets", () => {
  assert.equal(DEFAULT_SETTINGS.monthlyChequeRateBps, 400);
  assert.equal(DEFAULT_SETTINGS.cashTier1DiscountBps, 400);
  assert.equal(DEFAULT_SETTINGS.cashTier2DiscountBps, 700);
  assert.equal(DEFAULT_SETTINGS.cashTier3DiscountBps, 1000);
  assert.equal(DEFAULT_SETTINGS.customBasketEnabled, true);
  assert.equal(DEFAULT_SETTINGS.customBasketProfitShareBps, 1700);
});

test("persisted pricing settings inherit missing defaults without overwriting saved values", async () => {
  const saved = {
    id: "global",
    monthlyChequeRateBps: 500,
    cashTier1DiscountBps: 250,
    customBasketEnabled: false
  };
  const db = {
    pricingSettings: {
      findUnique: async () => saved
    }
  };

  const result = await getPricingSettings(db);
  assert.equal(result.monthlyChequeRateBps, 500);
  assert.equal(result.cashTier1DiscountBps, 250);
  assert.equal(result.cashTier2DiscountBps, 700);
  assert.equal(result.cashTier3DiscountBps, 1000);
  assert.equal(result.customBasketEnabled, false);
});


test("custom basket pricing settings persist, reload, and change the real-profit discount", async () => {
  let stored = null;
  const db = {
    pricingSettings: {
      upsert: async ({ create, update }) => {
        stored = stored ? { ...stored, ...update } : { ...create, ...update };
        return stored;
      },
      findUnique: async () => stored
    }
  };

  await savePricingSettings(db, {
    customBasketEnabled: true,
    customBasketProfitShareBps: 2350
  });

  const reloaded = await getPricingSettings(db);
  assert.equal(reloaded.customBasketEnabled, true);
  assert.equal(reloaded.customBasketProfitShareBps, 2350);

  const calculation = calculateCustomBasketProfitDiscount({
    unitPrice: 150000n,
    quantity: 1,
    totalCost: 100000n,
    profitShareBps: reloaded.customBasketProfitShareBps
  });
  assert.equal(calculation.discountAmount, 11750n);
  assert.equal(calculation.lineTotal, 138250n);

  await savePricingSettings(db, { customBasketEnabled: false });
  const afterPartialUpdate = await getPricingSettings(db);
  assert.equal(afterPartialUpdate.customBasketEnabled, false);
  assert.equal(afterPartialUpdate.customBasketProfitShareBps, 2350);
});

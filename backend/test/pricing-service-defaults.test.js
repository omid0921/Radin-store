import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, getPricingSettings } from "../src/pricing-service.js";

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

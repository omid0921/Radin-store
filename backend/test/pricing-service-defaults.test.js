import test from "node:test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS, getPricingSettings, savePricingSettings } from "../src/pricing-service.js";
import { calculateCustomBasketLinePricing } from "../src/custom-basket-pricing.js";
import { calculateVariantPrices, resolveUnitPrice } from "../src/pricing-engine.js";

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


test("saved custom basket settings drive the shared preview and final-order pricing pipeline", async () => {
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

  const variant = {
    retailPrice: 150000n,
    wholesalePrice: 180000n,
    purchasePrice: 100000n
  };
  const unitPrice = resolveUnitPrice(calculateVariantPrices(variant, reloaded), "RETAIL", 1);
  const pricingInput = {
    unitPrice,
    quantity: 1,
    lots: [],
    fallbackUnitCost: variant.purchasePrice,
    profitShareBps: reloaded.customBasketProfitShareBps
  };
  const preview = calculateCustomBasketLinePricing(pricingInput);
  const finalOrder = calculateCustomBasketLinePricing(pricingInput);

  assert.equal(preview.salesTotal, 150000n);
  assert.equal(preview.discountAmount, 11750n);
  assert.equal(preview.lineTotal, 138250n);
  assert.equal(finalOrder.discountAmount, preview.discountAmount);
  assert.equal(finalOrder.lineTotal, preview.lineTotal);
  assert.equal(preview.costAvailable, true);

  const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
  const previewStart = server.indexOf('app.post("/public/custom-basket-preview"');
  const orderStart = server.indexOf('app.post("/public/orders"');
  assert.ok(previewStart >= 0 && orderStart > previewStart);
  assert.ok(server.slice(previewStart, orderStart).includes("calculateCustomBasketLinePricing"));
  assert.ok(server.slice(orderStart).includes("calculateCustomBasketLinePricing"));

  await savePricingSettings(db, { customBasketEnabled: false });
  const afterPartialUpdate = await getPricingSettings(db);
  assert.equal(afterPartialUpdate.customBasketEnabled, false);
  assert.equal(afterPartialUpdate.customBasketProfitShareBps, 2350);
});

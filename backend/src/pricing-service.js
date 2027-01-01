"use strict";

import {
  calculateVariantPrices,
  toStoredPriceFields
} from "./pricing-engine.js";

export const DEFAULT_SETTINGS = Object.freeze({
  monthlyChequeRateBps: 400,
  cashTier1DiscountBps: 400,
  cashTier2DiscountBps: 700,
  cashTier3DiscountBps: 1000,
  retailDiscountEnabled: false,
  retailDiscountType: "PERCENT",
  retailDiscountValue: 0n,
  wholesaleDiscountEnabled: false,
  wholesaleDiscountType: "PERCENT",
  wholesaleDiscountValue: 0n,
  customBasketEnabled: true,
  customBasketProfitShareBps: 1700
});

export async function savePricingSettings(db, data) {
  return db.pricingSettings.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      ...DEFAULT_SETTINGS,
      ...data
    },
    update: data
  });
}

export async function getPricingSettings(db) {
  const settings = await db.pricingSettings.findUnique({
    where: { id: "global" }
  });

  return { ...DEFAULT_SETTINGS, ...(settings || {}) };
}

export function buildCalculatedPriceFields(variant, settings) {
  const prices = calculateVariantPrices(variant, settings);
  return toStoredPriceFields(prices);
}

export function serializeCalculatedPriceFields(variant) {
  const names = [
    "wholesaleCashTier1Price",
    "wholesaleCashTier2Price",
    "wholesaleCashTier3Price",
    "wholesaleCheque1MonthBasePrice",
    "wholesaleCheque1MonthTier1Price",
    "wholesaleCheque1MonthTier2Price",
    "wholesaleCheque1MonthTier3Price",
    "wholesaleCheque2MonthBasePrice",
    "wholesaleCheque2MonthTier1Price",
    "wholesaleCheque2MonthTier2Price",
    "wholesaleCheque2MonthTier3Price",
    "wholesaleCheque3MonthBasePrice",
    "wholesaleCheque3MonthTier1Price",
    "wholesaleCheque3MonthTier2Price",
    "wholesaleCheque3MonthTier3Price"
  ];

  const fields = {};
  for (const name of names) {
    fields[name] = String(variant[name] ?? 0);
  }
  return fields;
}

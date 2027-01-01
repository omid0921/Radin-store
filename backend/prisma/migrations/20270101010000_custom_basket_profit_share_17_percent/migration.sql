-- New pricing settings default to the approved 17% share of positive real profit.
-- Existing PricingSettings rows are intentionally left unchanged.
ALTER TABLE "PricingSettings"
  ALTER COLUMN "customBasketProfitShareBps" SET DEFAULT 1700;

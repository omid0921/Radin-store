-- Additive-only migration for privacy-conscious traffic analytics and product reactions.
-- Existing customer, product, order, and accounting data is not modified.

CREATE TYPE "AnalyticsEventType" AS ENUM ('PAGE_VIEW', 'PRODUCT_VIEW');
CREATE TYPE "ProductReactionValue" AS ENUM ('LIKE', 'DISLIKE');

CREATE TABLE "ProductReaction" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "value" "ProductReactionValue" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductReaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AnalyticsPageView" (
    "id" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "sessionHash" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "eventType" "AnalyticsEventType" NOT NULL DEFAULT 'PAGE_VIEW',
    "productId" TEXT,
    "countryCode" TEXT,
    "city" TEXT,
    "dayBucket" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AnalyticsPageView_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductReaction_customerId_productId_key"
    ON "ProductReaction"("customerId", "productId");
CREATE INDEX "ProductReaction_productId_value_idx"
    ON "ProductReaction"("productId", "value");
CREATE INDEX "ProductReaction_customerId_updatedAt_idx"
    ON "ProductReaction"("customerId", "updatedAt");

CREATE UNIQUE INDEX "AnalyticsPageView_eventKey_key"
    ON "AnalyticsPageView"("eventKey");
CREATE UNIQUE INDEX "AnalyticsPageView_sessionHash_path_dayBucket_key"
    ON "AnalyticsPageView"("sessionHash", "path", "dayBucket");
CREATE INDEX "AnalyticsPageView_createdAt_idx"
    ON "AnalyticsPageView"("createdAt");
CREATE INDEX "AnalyticsPageView_dayBucket_idx"
    ON "AnalyticsPageView"("dayBucket");
CREATE INDEX "AnalyticsPageView_visitorHash_dayBucket_idx"
    ON "AnalyticsPageView"("visitorHash", "dayBucket");
CREATE INDEX "AnalyticsPageView_countryCode_dayBucket_idx"
    ON "AnalyticsPageView"("countryCode", "dayBucket");
CREATE INDEX "AnalyticsPageView_city_dayBucket_idx"
    ON "AnalyticsPageView"("city", "dayBucket");
CREATE INDEX "AnalyticsPageView_productId_dayBucket_idx"
    ON "AnalyticsPageView"("productId", "dayBucket");

ALTER TABLE "ProductReaction"
    ADD CONSTRAINT "ProductReaction_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductReaction"
    ADD CONSTRAINT "ProductReaction_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AnalyticsPageView"
    ADD CONSTRAINT "AnalyticsPageView_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

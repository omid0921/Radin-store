ALTER TABLE "ComboBasket" ADD COLUMN "collectionKey" TEXT;
ALTER TABLE "ComboBasket" ADD CONSTRAINT "ComboBasket_collectionKey_check" CHECK ("collectionKey" IS NULL OR "collectionKey" IN ('family','power','audio','value','gift','wholesale','workspace','gaming','console'));
CREATE INDEX "ComboBasket_collectionKey_status_sortOrder_idx" ON "ComboBasket"("collectionKey","status","sortOrder");

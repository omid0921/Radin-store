ALTER TABLE "CustomerReturnItem"
ADD COLUMN "restockedCostSnapshot" BIGINT,
ADD COLUMN "restockedCostEstimated" BOOLEAN NOT NULL DEFAULT false;
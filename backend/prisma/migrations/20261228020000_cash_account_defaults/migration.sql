ALTER TABLE "CashAccount"
ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;

WITH ranked_active_accounts AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "type"
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS position
  FROM "CashAccount"
  WHERE "isActive" = true
)
UPDATE "CashAccount" AS account
SET "isDefault" = true
FROM ranked_active_accounts AS ranked
WHERE account."id" = ranked."id"
  AND ranked.position = 1;

CREATE UNIQUE INDEX "CashAccount_one_default_per_type"
ON "CashAccount"("type")
WHERE "isDefault" = true;

ALTER TABLE "CashAccount"
ADD CONSTRAINT "CashAccount_default_must_be_active"
CHECK ("isDefault" = false OR "isActive" = true);

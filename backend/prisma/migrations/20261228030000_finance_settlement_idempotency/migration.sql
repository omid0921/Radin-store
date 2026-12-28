ALTER TABLE "ExpensePayment" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "ExpensePayment_idempotencyKey_key" ON "ExpensePayment"("idempotencyKey");

ALTER TABLE "IncomeReceipt" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "IncomeReceipt_idempotencyKey_key" ON "IncomeReceipt"("idempotencyKey");

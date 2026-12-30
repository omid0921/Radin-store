ALTER TABLE "Order"
  ADD COLUMN "invoiceVerificationTokenHash" TEXT,
  ADD COLUMN "invoiceContentHash" TEXT,
  ADD COLUMN "invoiceSnapshot" JSONB,
  ADD COLUMN "invoiceSignature" TEXT,
  ADD COLUMN "invoiceSignatureVersion" INTEGER,
  ADD COLUMN "invoiceSignedAt" TIMESTAMP(3),
  ADD COLUMN "invoiceSignedById" TEXT;

CREATE UNIQUE INDEX "Order_invoiceVerificationTokenHash_key"
  ON "Order"("invoiceVerificationTokenHash");

CREATE INDEX "Order_invoiceSignedById_idx"
  ON "Order"("invoiceSignedById");

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_invoiceSignedById_fkey"
  FOREIGN KEY ("invoiceSignedById") REFERENCES "Staff"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

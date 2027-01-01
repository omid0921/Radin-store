CREATE TABLE "ClubModerationAudit" (
    "id" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "consentConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "giftConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "giftDescription" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubModerationAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClubModerationAudit_contentId_createdAt_idx"
ON "ClubModerationAudit"("contentId", "createdAt");

CREATE INDEX "ClubModerationAudit_staffId_createdAt_idx"
ON "ClubModerationAudit"("staffId", "createdAt");

ALTER TABLE "ClubModerationAudit"
ADD CONSTRAINT "ClubModerationAudit_contentId_fkey"
FOREIGN KEY ("contentId") REFERENCES "ClubContent"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ClubModerationAudit"
ADD CONSTRAINT "ClubModerationAudit_staffId_fkey"
FOREIGN KEY ("staffId") REFERENCES "Staff"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Category" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

WITH ranked AS (
  SELECT "id",
         ROW_NUMBER() OVER (PARTITION BY "parentId" ORDER BY "name" ASC, "id" ASC) - 1 AS position
  FROM "Category"
)
UPDATE "Category" AS category
SET "sortOrder" = ranked.position
FROM ranked
WHERE category."id" = ranked."id";

WITH ranked AS (
  SELECT "id",
         ROW_NUMBER() OVER (PARTITION BY "categoryId" ORDER BY "createdAt" DESC, "id" ASC) - 1 AS position
  FROM "Product"
)
UPDATE "Product" AS product
SET "sortOrder" = ranked.position
FROM ranked
WHERE product."id" = ranked."id";

CREATE INDEX "Category_parentId_sortOrder_name_idx"
ON "Category"("parentId", "sortOrder", "name");

CREATE INDEX "Product_categoryId_sortOrder_updatedAt_idx"
ON "Product"("categoryId", "sortOrder", "updatedAt");

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("products and categories have persistent, indexed manual ordering", async () => {
  const schema = await read("prisma/schema.prisma");
  const migration = await read("prisma/migrations/20261228010000_admin_manual_sorting/migration.sql");
  assert.match(schema, /model Category \{[\s\S]*?sortOrder\s+Int\s+@default\(0\)/);
  assert.match(schema, /model Product \{[\s\S]*?sortOrder\s+Int\s+@default\(0\)/);
  assert.ok(migration.includes('ALTER TABLE "Category" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0'));
  assert.ok(migration.includes('ALTER TABLE "Product" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0'));
  assert.ok(migration.includes('PARTITION BY "parentId" ORDER BY "name" ASC'));
  assert.ok(migration.includes('PARTITION BY "categoryId" ORDER BY "createdAt" DESC'));
  assert.ok(migration.includes('"Category_parentId_sortOrder_name_idx"'));
  assert.ok(migration.includes('"Product_categoryId_sortOrder_updatedAt_idx"'));
});

test("backend reorders only sibling products or categories inside transactions", async () => {
  const server = await read("src/server.js");
  assert.ok(server.includes('app.post("/admin/products/reorder"'));
  assert.ok(server.includes('app.post("/admin/categories/reorder"'));
  assert.ok(server.includes('where: { categoryId: current.categoryId }'));
  assert.ok(server.includes('where: { parentId: current.parentId }'));
  assert.ok(server.includes('direction: z.enum(["UP", "DOWN"])'));
  assert.ok(server.includes('tx.product.update({ where: { id: item.id }, data: { sortOrder: index } })'));
  assert.ok(server.includes('tx.category.update({ where: { id: item.id }, data: { sortOrder: index } })'));
  assert.ok(server.includes("sortOrder = (lastSibling?.sortOrder ?? -1) + 1"));
});

test("admin exposes manual ordering and refreshes the list after a successful move", async () => {
  const admin = await read("../Customer-pwa/admin/admin/app.js");
  assert.ok(admin.includes("data-product-order"));
  assert.ok(admin.includes("data-category-order"));
  assert.ok(admin.includes('api("/admin/products/reorder"'));
  assert.ok(admin.includes('api("/admin/categories/reorder"'));
  assert.ok(admin.includes("sortOrder??0"));
  assert.ok(admin.includes('const canReorder=!query&&stock==="all"'));
});

test("public catalog and category tree preserve the configured order", async () => {
  const server = await read("src/server.js");
  const customer = await read("../Customer-pwa/app.js");
  assert.ok(server.includes('orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }, { id: "asc" }]'));
  assert.ok(server.includes('orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }]'));
  assert.ok(customer.includes("function getChildren(parentId){"));
  assert.ok(customer.includes("return state.categories.filter"));
});

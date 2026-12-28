import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("supplier return history is paginated without truncating returnable-quantity calculations", () => {
  const start = server.indexOf('app.get("/admin/supplier-returns"');
  const end = server.indexOf('\napp.get("/admin/supplier-returns/:id"', start + 1);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.ok(route.includes('String(req.query.summaryOnly || "") === "true"'));
  assert.ok(route.includes('where: { supplierReturn: { status: "POSTED" } }'));
  assert.ok(route.includes('select: { supplierInvoiceItemId: true, quantity: true }'));
  assert.ok(route.includes("returnedQuantities: Array.from(totals"));
  assert.ok(route.includes("paginationRequested"));
  assert.ok(route.includes("skip: (page - 1) * pageSize, take: pageSize"));
  assert.ok(route.includes("prisma.supplierReturn.count({ where })"));
  assert.ok(route.includes('orderBy: [{ createdAt: "desc" }, { id: "desc" }]'));
});

test("supplier return editor uses complete posted-quantity summary, not the visible history page", () => {
  assert.ok(admin.includes('/admin/supplier-returns?summaryOnly=true'));
  assert.ok(admin.includes("summary.returnedQuantities || []"));
  assert.ok(admin.includes("async function loadSupplierReturns(page = returnListPage)"));
  assert.ok(admin.includes('data-return-page='));
  assert.ok(admin.includes("returnListPage = 1;"));
});

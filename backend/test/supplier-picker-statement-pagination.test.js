import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("supplier return invoice picker can access every posted invoice using a lightweight projection", () => {
  const start = server.indexOf('app.get("/admin/supplier-invoices"');
  const end = server.indexOf('\n// ساخت پیش‌نویس فاکتور خرید', start);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.ok(route.includes('String(req.query.picker || "") === "true"'));
  assert.ok(route.includes('where: { status: "POSTED" }'));
  assert.ok(route.includes("id: true"));
  assert.ok(route.includes("invoiceNumber: true"));
  assert.ok(route.includes("supplier: { select: { name: true } }"));
  assert.ok(!route.slice(0, route.indexOf("const where = {};")).includes("take:"));
  assert.ok(admin.includes('/admin/supplier-invoices?picker=true'));
});

test("supplier statement paginates invoice history but calculates balances across all records", () => {
  const start = server.indexOf('app.get("/admin/suppliers/:id/statement"');
  const end = server.indexOf('\n// ===== END RADIN SUPPLIER PAYMENTS AND BALANCE =====', start);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.ok(route.includes("skip: (page - 1) * pageSize"));
  assert.ok(route.includes("take: pageSize"));
  assert.ok(route.includes("prisma.supplierInvoice.count({ where: invoiceWhere })"));
  assert.ok(route.includes("supplierInvoiceBalance(prisma, supplier.id)"));
  assert.ok(route.includes("totalCount"));
  assert.ok(route.includes("hasPrevious"));
  assert.ok(route.includes("hasNext"));
  assert.ok(admin.includes('page=${supplierStatementPage}&pageSize=${supplierStatementPageSize}'));
  assert.ok(admin.includes('data-supplier-statement-page='));
  assert.ok(admin.includes("supplierStatementPageSize = 50"));
});

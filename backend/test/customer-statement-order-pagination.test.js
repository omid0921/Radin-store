import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("customer statement paginates visible orders but calculates balances from every order", () => {
  const start = server.indexOf('app.get("/admin/customers/:id/statement"');
  const end = server.indexOf('app.get("/admin/cheques"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /ordersPageSize = Math\.min\(100, parsePositiveInteger\(req\.query\.ordersPageSize, 25\)\)/);
  assert.match(route, /skip: \(ordersPage - 1\) \* ordersPageSize/);
  assert.match(route, /take: ordersPageSize/);
  assert.match(route, /prisma\.order\.findMany\(\{\s*where: \{ customerId \},\s*select: \{ id: true, status: true, totalAmount: true \}/);
  assert.match(route, /prisma\.order\.count\(\{ where: \{ customerId \} \}\)/);
  assert.match(route, /orders: allOrders/);
  assert.match(route, /orderPagination:/);
});

test("customer statement UI provides order history page navigation", () => {
  assert.match(admin, /ordersPage=" \+ activeStatementOrderPage/);
  assert.match(admin, /data-statement-order-page=/);
  assert.match(admin, /loadStatement\(activeStatementCustomerId, Number\(orderPageButton\.dataset\.statementOrderPage\)\)/);
});

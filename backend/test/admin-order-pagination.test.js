import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../admin/app.js", import.meta.url), "utf8");

test("admin order history supports bounded pagination without breaking legacy array clients", () => {
  const start = server.indexOf('app.get("/admin/orders"');
  const end = server.indexOf("\napp.", start + 1);
  const route = server.slice(start, end === -1 ? server.length : end);

  assert.notEqual(start, -1);
  assert.match(route, /paginationRequested = req\.query\.page !== undefined \|\| req\.query\.pageSize !== undefined/);
  assert.match(route, /parsePositiveInteger\(req\.query\.page, 1\)/);
  assert.match(route, /Math\.min\(100, parsePositiveInteger\(req\.query\.pageSize, 25\)\)/);
  assert.match(route, /skip: \(page - 1\) \* pageSize, take: pageSize/);
  assert.match(route, /prisma\.order\.count\(\)/);
  assert.match(route, /totalPages: Math\.ceil\(total \/ pageSize\)/);
  assert.match(route, /if \(!paginationRequested\) return res\.json\(items\)/);
  assert.match(route, /orderBy: \[\{ createdAt: "desc" \}, \{ id: "desc" \}\]/);
});

test("admin dashboard uses paginated order history and exposes older/newer navigation", () => {
  assert.match(admin, /\/admin\/orders\?page=1&pageSize=25/);
  assert.match(admin, /orders-prev/);
  assert.match(admin, /orders-next/);
  assert.match(admin, /loadOrdersPage\(orderPagination\.page - 1\)/);
  assert.match(admin, /loadOrdersPage\(orderPagination\.page \+ 1\)/);
  assert.match(admin, /orderPagination\.total/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("customer return order picker filters delivered orders and supports bounded search pagination", () => {
  const start = server.indexOf('app.get("/admin/orders"');
  const end = server.indexOf('app.post("/admin/orders/:id/payments"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.match(route, /req\.query\.picker === "return"/);
  assert.match(route, /status: "DELIVERED"/);
  assert.match(route, /orderNumber: \{ contains: search, mode: "insensitive" \}/);
  assert.match(route, /customerName: \{ contains: search, mode: "insensitive" \}/);
  assert.match(route, /mobile: \{ contains: search \}/);
  assert.match(route, /prisma\.order\.count\(\{ where \}\)/);
  assert.match(route, /orderBy: \[\{ createdAt: "desc" \}, \{ id: "desc" \}\]/);
});

test("customer return form loads orders on demand and offers search and page navigation", () => {
  assert.match(admin, /picker:"return"/);
  assert.match(admin, /loadReturnOrders\(1,""\)/);
  assert.match(admin, /data-return-action="search-orders"/);
  assert.match(admin, /data-return-action="previous-order-page"/);
  assert.match(admin, /data-return-action="next-order-page"/);
  assert.doesNotMatch(admin, /api\("\/admin\/orders"\)/);
});

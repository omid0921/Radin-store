import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../../Customer-pwa/admin/admin/styles.css", import.meta.url), "utf8");

test("admin order history supports bounded pagination and complete status counts", () => {
  const start = server.indexOf('app.get("/admin/orders"');
  const end = server.indexOf("\\napp.", start + 1);
  const route = server.slice(start, end === -1 ? server.length : end);

  assert.notEqual(start, -1);
  assert.ok(route.includes("paginationRequested"));
  assert.ok(route.includes("parsePositiveInteger(req.query.page, 1)"));
  assert.ok(route.includes("!/^\\d+$/.test(value)"), "pagination parser must accept ordinary decimal digits");
  assert.ok(!route.includes("!/^\\\\d+$/.test(value)"), "pagination parser must not match a literal backslash-d");
  assert.ok(route.includes("Math.min(100, parsePositiveInteger(req.query.pageSize, 25))"));
  assert.ok(route.includes("skip: (page - 1) * pageSize, take: pageSize"));
  assert.ok(route.includes("prisma.order.count({ where })"));
  assert.ok(route.includes('prisma.order.groupBy({'));
  assert.ok(route.includes("statusCounts: Object.fromEntries"));
  assert.ok(route.includes("if (!paginationRequested) return res.json(items)"));
  assert.ok(route.includes('orderBy: [{ createdAt: "desc" }, { id: "desc" }]'));
});

test("actual admin dashboard counts all orders, not only the first page", () => {
  assert.ok(admin.includes('/admin/orders?page=1&pageSize=5'));
  assert.ok(admin.includes("orderData?.pagination?.statusCounts?.PENDING_REVIEW"));
  assert.ok(admin.includes("orderData?.pagination?.statusCounts?.PREPARING"));
});

test("actual admin order page supports older and newer pages", () => {
  assert.ok(admin.includes("async function ordersPage(page=1)"));
  assert.ok(admin.includes("/admin/orders?page=${page}&pageSize=25"));
  assert.ok(admin.includes("orders-prev"));
  assert.ok(admin.includes("orders-next"));
  assert.ok(admin.includes("pagination.total"));
  assert.ok(styles.includes(".radin-orders-pagination"));
});

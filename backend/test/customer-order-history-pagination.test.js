import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(
  new URL("../src/customer-routes.js", import.meta.url),
  "utf8"
);
const account = await readFile(
  new URL("../../Customer-pwa/account.js", import.meta.url),
  "utf8"
);
const html = await readFile(
  new URL("../../Customer-pwa/index.html", import.meta.url),
  "utf8"
);

test("customer order history is scoped to the authenticated customer and paginated", () => {
  const start = server.indexOf('router.get("/orders", requireCustomerAuth');
  const end = server.indexOf('router.get("/catalogue"', start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);
  assert.match(route, /where: \{ customerId: req\.customer\.id \}/);
  assert.match(route, /prisma\.order\.count\(/);
  assert.match(route, /skip: \(page - 1\) \* limit/);
  assert.match(route, /take: limit/);
  assert.match(route, /totalPages/);
  assert.match(route, /hasPrevious: page > 1/);
  assert.match(route, /hasNext: page < totalPages/);
  assert.match(route, /\{ createdAt: "desc" \},\s*\{ id: "desc" \}/);
});

test("customer account can navigate older and newer order-history pages accessibly", () => {
  assert.match(html, /id="accountOrders"/);
  assert.match(html, /id="accountOrderList"/);
  assert.match(account, /\/orders\?page=\$\{/);
  assert.match(account, /data-account-order-page/);
  assert.match(account, /صفحه‌بندی سفارش‌ها/);
  assert.match(account, /aria-live', 'polite'/);
  assert.match(account, /سفارش‌های قدیمی‌تر/);
  assert.match(account, /سفارش‌های جدیدتر/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

const [schema, migration, server, customerRoutes, storefront, storefrontHtml, account, admin] = await Promise.all([
  read("../prisma/schema.prisma"),
  read("../prisma/migrations/20261227020000_order_shipping_method_tracking/migration.sql"),
  read("../src/server.js"),
  read("../src/customer-routes.js"),
  read("../../Customer-pwa/app.js"),
  read("../../Customer-pwa/index.html"),
  read("../../Customer-pwa/account.js"),
  read("../../Customer-pwa/admin/admin/app.js")
]);

test("order shipping method and tracking fields are nullable and preserve existing orders", () => {
  assert.match(schema, /shippingMethod\s+String\?/);
  assert.match(schema, /shippingTrackingCode\s+String\?/);
  assert.match(migration, /ADD COLUMN "shippingMethod" TEXT/);
  assert.match(migration, /ADD COLUMN "shippingTrackingCode" TEXT/);
});

test("checkout accepts only the supported carrier list and defaults legacy clients to post", () => {
  assert.match(server, /shippingMethod: z\.enum\(\["SNAPBOX", "POST", "TIPAX", "CHAPAR", "MAHEX", "FREIGHT"\]\)\.default\("POST"\)/);
  assert.match(storefrontHtml, /checkoutShippingMethod/);
  for (const method of ["SNAPBOX", "POST", "TIPAX", "CHAPAR", "MAHEX", "FREIGHT"]) {
    assert.ok(storefrontHtml.includes(`value="${method}"`), `missing checkout carrier ${method}`);
  }
});

test("carrier cost is excluded from Radin order totals and accounting fields", () => {
  assert.match(server, /Carrier charges are collected directly by the carrier from the recipient; Radin never charges or books them/);
  assert.match(server, /shippingActualCost: null/);
  assert.match(server, /shippingMethod: body\.shippingMethod/);
  assert.match(server, /shippingBenefit: false/);
  assert.doesNotMatch(server, /shippingActualCost:\s*BigInt\(body\.shipping/);
});

test("admin tracking endpoint is restricted, validates tracking code, and only updates shipment metadata", () => {
  const start = server.indexOf('app.patch("/admin/orders/:id/shipping"');
  const end = server.indexOf('app.patch("/admin/orders/:id/status"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /requireAuth/);
  assert.match(route, /allowRoles\("OWNER", "ORDER_MANAGER"\)/);
  assert.match(route, /trackingCode: z\.string\(\)\.trim\(\)\.min\(3\)\.max\(120\)/);
  assert.match(route, /data: \{ shippingTrackingCode: body\.trackingCode \}/);
  assert.doesNotMatch(route, /paymentRecord|journalEntry|stockMovement|totalAmount/);
  assert.match(server, /body\.status === "SHIPPED" && !order\.shippingTrackingCode\?\.trim\(\)/);
});

test("customer order history exposes carrier and tracking code without shipping charges", () => {
  assert.match(customerRoutes, /shippingMethod: order\.shippingMethod/);
  assert.match(customerRoutes, /shippingTrackingCode: order\.shippingTrackingCode/);
  assert.match(account, /کد رهگیری مرسوله/);
  assert.match(account, /shippingLabels/);
});

test("checkout persists carrier choice in the idempotency fingerprint and pending recovery", () => {
  assert.match(storefront, /shippingMethod:String\(\$\('#checkoutShippingMethod'\)\?\.value\|\|''\)/);
  assert.match(storefront, /shippingMethod:payload\.shippingMethod/);
  assert.match(storefront, /otherPending\.shippingMethod/);
});

test("admin can enter and save the carrier tracking code", () => {
  assert.match(admin, /data-shipping-form/);
  assert.match(admin, /ذخیره کد رهگیری/);
  assert.match(admin, /\/admin\/orders\/.*\/shipping/);
});

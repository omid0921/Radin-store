import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const [server, routes, schema, migration, storefront, admin] = await Promise.all([
  read("../src/server.js"),
  read("../src/customer-routes.js"),
  read("../prisma/schema.prisma"),
  read("../prisma/migrations/20261230193000_radin_analytics_product_reactions/migration.sql"),
  read("../../Customer-pwa/app.js"),
  read("../../Customer-pwa/admin/admin/app.js")
]);

test("analytics events are collected through the trusted Pages proxy and rate limited", () => {
  const start = server.indexOf('app.post("/public/analytics/event"');
  const end = server.indexOf('app.get("/admin/analytics/overview"', start);
  const route = server.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(server, /isTrustedPagesProxyRequest\(req\.headers, pagesProxySecret\)/);
  assert.match(route, /analyticsEventLimiter/);
  assert.match(server, /max:\s*600/);
  assert.match(route, /eventType !== "PAGE_VIEW" && eventType !== "PRODUCT_VIEW"/);
});

test("analytics stores one-way hashes, never raw IP addresses", () => {
  const start = server.indexOf("const hashAnalyticsId");
  const end = server.indexOf('app.get("/admin/analytics/overview"', start);
  const route = server.slice(start, end);
  assert.match(route, /createHash\("sha256"\)/);
  assert.match(route, /visitorHash/);
  assert.match(route, /sessionHash/);
  assert.match(route, /req\.headers\["cf-ipcountry"\]/);
  assert.match(route, /req\.headers\["cf-ipcity"\]/);
  assert.doesNotMatch(route, /rawIp|clientIp|ipAddress|x-forwarded-for/);
});

test("page views and product views have separate deduplication keys", () => {
  assert.match(schema, /@@unique\(\[sessionHash,\s*eventType,\s*path,\s*dayBucket\]\)/);
  assert.match(migration, /AnalyticsPageView_sessionHash_eventType_path_dayBucket_key/);
  assert.match(migration, /AnalyticsPageView_eventKey_key/);
});

test("admin analytics is owner-only and supports bounded reporting periods", () => {
  const start = server.indexOf('app.get("/admin/analytics/overview"');
  const end = server.indexOf('app.get("/public/product-reactions"', start);
  const route = server.slice(start, end);
  assert.match(route, /requireAuth,\s*allowRoles\("OWNER"\)/);
  assert.match(route, /new Set\(\[1, 7, 30, 90\]\)/);
  for (const key of ["views", "uniqueVisitors", "pages", "countries", "cities", "daily", "productViews", "productReactions"]) {
    assert.match(route, new RegExp(key));
  }
});

test("product reactions are customer-scoped and can be changed", () => {
  assert.match(routes, /router\.get\("\/product-reactions\/mine",\s*requireCustomerAuth/);
  assert.match(routes, /router\.get\("\/products\/:id\/reactions",\s*optionalCustomerAuth/);
  assert.match(routes, /router\.put\("\/products\/:id\/reactions",\s*requireCustomerAuth/);
  assert.match(routes, /prisma\.productReaction\.upsert/);
  assert.match(schema, /@@unique\(\[customerId,\s*productId\]\)/);
});

test("storefront reactions require sign-in and allow switching between like and dislike", () => {
  assert.match(storefront, /data-product-reaction="LIKE"/);
  assert.match(storefront, /data-product-reaction="DISLIKE"/);
  assert.match(storefront, /if\(!token\)/);
  assert.match(storefront, /method:'PUT'/);
  assert.match(storefront, /state\.productMyVotes\[productId\]=result\.myVote/);
});

test("admin analytics exposes 1, 7, 30 and 90 day filters", () => {
  for (const days of ["1", "7", "30", "90"]) {
    assert.match(admin, new RegExp('data-analytics-days="' + days + '"'));
  }
  assert.match(admin, /\/admin\/analytics\/overview\?days=/);
});

test("geo metadata is derived only from Cloudflare edge request properties", async () => {
  const proxy = await read("../../Customer-pwa/functions/api/[[path]].js");
  assert.match(proxy, /request\\.cf\\?\\.country/);
  assert.match(proxy, /request\\.cf\\?\\.city/);
  assert.match(proxy, /headers\\.set\\("cf-ipcountry", country\\)/);
  assert.match(proxy, /headers\\.set\\("cf-ipcity", encodeURIComponent\\(city\\)\\)/);
  assert.match(proxy, /headers\\.delete\\("cf-ipcity"\\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const server = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const auth = await readFile(new URL('../src/auth.js', import.meta.url), 'utf8');

test('login and bootstrap endpoints have request throttling', () => {
  assert.match(server, /app\.post\("\/auth\/login",\s*loginLimiter/);
  assert.match(server, /app\.post\("\/auth\/bootstrap-owner",\s*bootstrapLimiter/);
});

test('owner bootstrap is serialized with a PostgreSQL transaction lock', () => {
  assert.match(server, /pg_advisory_xact_lock\(74192831\)/);
});

test('stock OUT uses a conditional atomic decrement to prevent overselling', () => {
  assert.match(server, /stockQuantity:\s*\{\s*gte:\s*body\.quantity\s*\}/);
  assert.match(server, /stockQuantity:\s*\{\s*decrement:\s*body\.quantity\s*\}/);
});

test('public catalogue selects only retail price and does not expose cost/wholesale prices', () => {
  const start = server.indexOf('app.get("/public/products"');
  const end = server.indexOf('app.get("/admin/products"', start);
  const route = server.slice(start, end);
  assert.match(route, /retailPrice/);
  assert.doesNotMatch(route, /wholesalePrice|purchasePrice/);
});

test('JWT verification is scoped to expected issuer and audience', () => {
  assert.match(auth, /issuer:\s*"radin-store-api"/);
  assert.match(auth, /audience:\s*"radin-admin"/);
});


test('customer order endpoint derives prices from database and does not trust client totals', () => {
  const start = server.indexOf('app.post("/public/orders"');
  const end = server.indexOf('app.get("/admin/orders"', start);
  const route = server.slice(start, end);
  assert.match(route, /v\.retailPrice \* BigInt\(quantity\)/);
  assert.doesNotMatch(route, /body\.total|body\.price|unitPrice:\s*item\./);
  assert.match(route, /stockQuantity:\s*\{\s*gte:\s*line\.quantity\s*\}/);
});

test('order endpoint does not claim payment and creates pending unpaid orders', async () => {
  assert.match(server, /paymentStatus:\s*order\.paymentStatus/);
  const schema = await readFile(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');
  assert.match(schema, /status\s+OrderStatus\s+@default\(PENDING_REVIEW\)/);
  assert.match(schema, /paymentStatus\s+OrderPaymentStatus\s+@default\(UNPAID\)/);
});

test('unpaid orders expire only after six hours', () => {
  assert.match(server, /Date\.now\(\)\s*-\s*6\s*\*\s*60\s*\*\s*60\s*\*\s*1000/);
  assert.match(server, /paymentStatus:\s*"UNPAID"/);
  assert.match(server, /createdAt:\s*\{\s*lte:\s*cutoff\s*\}/);
  assert.match(server, /data:\s*\{\s*status:\s*"EXPIRED"\s*\}/);
});

test('expired orders restore stock and record inventory movement', () => {
  const start = server.indexOf('async function expireUnpaidOrders');
  const end = server.indexOf('/* PRODUCT_IMAGE_UPLOAD_ROUTE */', start);
  const route = server.slice(start, end);
  assert.match(route, /stockQuantity:\s*\{\s*increment:\s*item\.quantity\s*\}/);
  assert.match(route, /type:\s*"IN"/);
  assert.match(route, /آزادسازی موجودی سفارش منقضی‌شده/);
});

test('paid orders cannot be cancelled and terminal orders cannot change status', () => {
  assert.match(server, /body\.status === "CANCELLED" && order\.paymentStatus !== "UNPAID"/);
  assert.match(server, /\["CANCELLED", "DELIVERED", "EXPIRED"\]\.includes\(order\.status\)/);
});

test('cancelled orders restore stock and record inventory movement', () => {
  const start = server.indexOf('app.patch("/admin/orders/:id/status"');
  const end = server.indexOf('app.use((err,', start);
  const route = server.slice(start, end);
  assert.match(route, /body\.status === "CANCELLED"/);
  assert.match(route, /stockQuantity:\s*\{\s*increment:\s*item\.quantity\s*\}/);
  assert.match(route, /type:\s*"IN"/);
  assert.match(route, /بازگشت موجودی سفارش لغوشده/);
});

test('wholesale application endpoint is rate limited and validates applicant data', () => {
  const start = server.indexOf('app.post("/public/wholesale-applications"');
  const end = server.indexOf('app.post("/public/orders"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /wholesaleApplicationLimiter/);
  assert.match(route, /09\[0-9\]\{9\}/);
  assert.match(route, /fullName/);
  assert.match(route, /businessName/);
  assert.match(route, /city/);
  assert.match(route, /\.strict\(\)/);
});

test('wholesale applications cannot be duplicated while pending or approved', () => {
  const start = server.indexOf('app.post("/public/wholesale-applications"');
  const end = server.indexOf('app.post("/public/orders"', start);
  const route = server.slice(start, end);
  assert.match(route, /wholesaleApplication\.findFirst/);
  assert.match(route, /status:\s*\{\s*in:\s*\["PENDING",\s*"APPROVED"\]\s*\}/);
  assert.match(route, /status\(409\)/);
});

test('wholesale application administration is restricted to the owner', () => {
  const start = server.indexOf('app.get("/admin/wholesale-applications"');
  const end = server.indexOf('app.use((err,', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /app\.get\("\/admin\/wholesale-applications",\s*requireAuth,\s*allowRoles\("OWNER"\)/);
  assert.match(route, /app\.patch\("\/admin\/wholesale-applications\/:id",\s*requireAuth,\s*allowRoles\("OWNER"\)/);
});

test('wholesale application review only changes pending applications', () => {
  const start = server.indexOf('app.patch("/admin/wholesale-applications/:id"');
  const end = server.indexOf('app.use((err,', start);
  const route = server.slice(start, end);
  assert.match(route, /status:\s*"PENDING"/);
  assert.match(route, /reviewedAt:\s*new Date\(\)/);
  assert.match(route, /reviewedById:\s*req\.staff\.id/);
  assert.match(route, /changed\.count !== 1/);
  assert.match(route, /status:\s*409/);
});

test('wholesale application schema has review status and reviewer relations', async () => {
  const schema = await readFile(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');
  assert.match(schema, /enum WholesaleApplicationStatus\s*\{\s*PENDING\s+APPROVED\s+REJECTED\s*\}/);
  assert.match(schema, /model WholesaleApplication\s*\{/);
  assert.match(schema, /reviewedBy\s+Staff\?/);
  assert.match(schema, /reviewedById\s+String\?/);
});

test('guest checkout never overwrites an existing customer account name', () => {
  const start = server.indexOf('app.post("/public/orders"');
  const end = server.indexOf('app.get("/admin/orders"', start);
  const route = server.slice(start, end);
  assert.match(route, /create:\s*\{\s*mobile:\s*body\.mobile,\s*fullName:\s*body\.customerName\s*\}/);
  assert.match(route, /update:\s*\{\s*\}/);
  assert.doesNotMatch(route, /update:\s*\{\s*fullName:\s*body\.customerName/);
});

test('orders store recipient and address snapshots independently of customer profile', async () => {
  const schema = await readFile(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');
  const orderStart = schema.indexOf('model Order {');
  const orderEnd = schema.indexOf('model OrderItem {', orderStart);
  const orderModel = schema.slice(orderStart, orderEnd);
  assert.match(orderModel, /customerName\s+String/);
  assert.match(orderModel, /mobile\s+String/);
  assert.match(orderModel, /city\s+String/);
  assert.match(orderModel, /address\s+String/);
  assert.match(orderModel, /postalCode\s+String\?/);
});

test('Iranian mobile normalization accepts valid formats and rejects invalid input', async () => {
  const { normalizeIranMobile } = await import('../src/mobile.js');
  assert.equal(normalizeIranMobile('09123456789'), '09123456789');
  assert.equal(normalizeIranMobile('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(normalizeIranMobile('٠٩١٢٣٤٥٦٧٨٩'), '09123456789');
  assert.equal(normalizeIranMobile('+989123456789'), '09123456789');
  assert.equal(normalizeIranMobile('00989123456789'), '09123456789');
  assert.equal(normalizeIranMobile('0912-345-6789'), '09123456789');
  assert.equal(normalizeIranMobile('0912 345 6789'), '09123456789');
  assert.equal(normalizeIranMobile('12345'), null);
  assert.equal(normalizeIranMobile('0912345678'), null);
  assert.equal(normalizeIranMobile(null), null);
});

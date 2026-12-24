import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const server = await readFile(new URL('../src/server.js', import.meta.url), 'utf8');
const auth = await readFile(new URL('../src/auth.js', import.meta.url), 'utf8');
const customerRoutes = await readFile(new URL('../src/customer-routes.js', import.meta.url), 'utf8');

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
  const end = server.indexOf("\n\nfunction comboBasketInputSchema()", start);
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
  assert.match(route, /calculateVariantPrices\(v,\s*settings\)/);
  assert.match(route, /resolveUnitPrice\(/);
  assert.match(route, /const unitPrice = resolveUnitPrice/);
  assert.doesNotMatch(route, /body\.(?:total|price)\b/);
  assert.match(route, /stockQuantity\s*<\s*quantity/);
  assert.match(route, /stockQuantity:\s*\{\s*gte:\s*line\.quantity\s*\}/);
});

test('order endpoint does not claim payment and creates pending unpaid orders', async () => {
  assert.match(server, /paymentStatus:\s*order\.paymentStatus/);
  const schema = await readFile(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');
  assert.match(schema, /status\s+OrderStatus\s+@default\(PENDING_REVIEW\)/);
  assert.match(schema, /paymentStatus\s+OrderPaymentStatus\s+@default\(UNPAID\)/);
});

test('unpaid standard orders expire only after six hours', () => {
  const start = server.indexOf('async function expireUnpaidOrders');
  const end = server.indexOf('async function sendPendingChequeOrderReminders', start);
  const route = server.slice(start, end);
  assert.match(route, /Date\.now\(\)\s*-\s*6\s*\*\s*60\s*\*\s*60\s*\*\s*1000/);
  assert.match(route, /paymentStatus:\s*"UNPAID"/);
  assert.match(route, /paymentMethod:\s*"STANDARD"/);
  assert.match(route, /createdAt:\s*\{\s*lte:\s*cutoff\s*\}/);
  assert.match(route, /data:\s*\{\s*status:\s*"EXPIRED"\s*\}/);
});


test('cheque orders are excluded from automatic six-hour expiry', () => {
  const start = server.indexOf('async function expireUnpaidOrders');
  const end = server.indexOf('async function sendPendingChequeOrderReminders', start);
  const route = server.slice(start, end);
  assert.match(route, /paymentMethod:\s*"STANDARD"/);
  assert.doesNotMatch(route, /paymentMethod:\s*"CHEQUE"/);
});

test('cheque orders are rejected until credit authorization exists', () => {
  assert.match(server, /body\.paymentMethod === "CHEQUE"/);
  assert.match(server, /اعتبار خرید چکی خرده‌فروشی برای حساب شما فعال نیست/);
});

test('cheque reminders run at 24 and 48 hours without automatic cancellation', () => {
  const start = server.indexOf('async function sendPendingChequeOrderReminders');
  const end = server.indexOf('async function expireUnpaidOrders', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /hours:\s*24/);
  assert.match(route, /hours:\s*48/);
  assert.match(route, /paymentMethod:\s*"CHEQUE"/);
  assert.match(route, /chequeReminderSentAt/);
  assert.match(route, /chequeDecisionReminderSentAt/);
  assert.match(route, /updateMany/);
  assert.match(route, /sendSms/);
  assert.doesNotMatch(route, /status:\s*"CANCELLED"/);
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
  assert.match(route, /prisma\.\$transaction/);
  assert.match(route, /pg_advisory_xact_lock\(hashtext\(\$\{req\.customer\.id\}\), hashtext\(\$\{body\.type\}\)\)/);
  assert.match(route, /OR:\s*\[\s*\{\s*customerId:\s*req\.customer\.id\s*\},\s*\{\s*customerId:\s*null,\s*mobile:\s*req\.customer\.mobile\s*\}\s*\]/s);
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

test('checkout requires verified customer authentication and uses account identity', () => {
  const start = server.indexOf('app.post("/public/orders"');
  const end = server.indexOf('app.get("/admin/orders"', start);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(route, /orderLimiter,\s*requireCustomerAuth/);
  assert.match(route, /customerId:\s*req\.customer\.id/);
  assert.match(route, /customerName:\s*req\.customer\.fullName/);
  assert.match(route, /mobile:\s*req\.customer\.mobile/);
  assert.doesNotMatch(route, /body\.customerName|body\.mobile/);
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


test('customers can only read their own wholesale applications and safe fields', () => {
  const start = customerRoutes.indexOf('router.get("/wholesale-applications"');
  const end = customerRoutes.indexOf('// Logout and revoke current customer session', start);
  const route = customerRoutes.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(route, /requireCustomerAuth/);
  assert.match(route, /where:\s*\{\s*customerId:\s*req\.customer\.id\s*\}/);
  assert.match(route, /type:\s*true/);
  assert.match(route, /status:\s*true/);
  assert.doesNotMatch(route, /adminNote|reviewedBy|mobile:\s*true/);
});

test('server rate limiter cleanup is throttled', () => {
  assert.match(server, /let nextCleanupAt = 0/);
  assert.match(server, /now >= nextCleanupAt/);
  assert.match(server, /nextCleanupAt = now \+ 60 \* 1000/);
  assert.match(server, /bucket\.resetAt <= now/);
});


test('paid external AI chat and audio transcription endpoints are not exposed', () => {
  assert.doesNotMatch(customerRoutes, /NEON_AI_GATEWAY_(?:BASE_URL|TOKEN)/);
  assert.doesNotMatch(customerRoutes, /router\\.post\\(["']\\/club\\/assistant(?:\\/transcribe)?["']/);
  assert.doesNotMatch(customerRoutes, /multer\\.memoryStorage/);
});

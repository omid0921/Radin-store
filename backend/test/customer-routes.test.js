import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routes = await readFile(
  new URL("../src/customer-routes.js", import.meta.url),
  "utf8"
);
const auth = await readFile(
  new URL("../src/customer-auth.js", import.meta.url),
  "utf8"
);
const server = await readFile(
  new URL("../src/server.js", import.meta.url),
  "utf8"
);
const adminUi = await readFile(
  new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url),
  "utf8"
);

test("customer checkout does not run the global unpaid-order expiry sweep inline", () => {
  const start = server.indexOf('app.post("/public/orders"');
  assert.notEqual(start, -1);
  const nextRoute = server.indexOf("\napp.", start + 1);
  const checkoutRoute = server.slice(start, nextRoute === -1 ? server.length : nextRoute);
  assert.doesNotMatch(checkoutRoute, /await expireUnpaidOrders\(\)/);

  const adminStart = server.indexOf('app.get("/admin/orders"');
  assert.notEqual(adminStart, -1);
  const adminEnd = server.indexOf("\napp.", adminStart + 1);
  const adminOrdersRoute = server.slice(adminStart, adminEnd === -1 ? server.length : adminEnd);
  assert.doesNotMatch(adminOrdersRoute, /await expireUnpaidOrders\(\)/);
  assert.match(server, /setInterval\(\(\) => \{[\s\S]*runUnpaidOrderExpirySweep\(\)/);
  assert.match(server, /let unpaidOrderExpiryRunning = false/);
  assert.match(server, /if \(unpaidOrderExpiryRunning\) return 0/);
  assert.match(server, /return await expireUnpaidOrders\(\)/);
});

test("customer router is mounted under /customer", () => {
  assert.match(server, /app\.use\("\/customer",\s*customerRouter\)/);
});

test("customer OTP request and verification routes exist", () => {
  assert.match(routes, /router\.post\("\/request-otp"/);
  assert.match(routes, /router\.post\("\/verify-otp"/);
  assert.match(routes, /OTP_TTL_MS\s*=\s*20\s*\*\s*60\s*\*\s*1000/);
  assert.match(routes, /OTP_MAX_ATTEMPTS\s*=\s*5/);
  assert.match(routes, /OTP_RESEND_MS\s*=\s*60\s*\*\s*1000/);
});

test("OTP request limits persist in PostgreSQL across process restarts", () => {
  const start = routes.indexOf('router.post("/request-otp"');
  const end = routes.indexOf('router.post("/verify-otp"', start);
  const requestRoute = routes.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(requestRoute, /tx\.customerOtp\.count/);
  assert.match(routes, /OTP_RATE_WINDOW_MS\s*=\s*5\s*\*\s*60\s*\*\s*1000/);
  assert.match(routes, /OTP_MAX_REQUESTS_PER_WINDOW\s*=\s*5/);
  assert.match(requestRoute, /mobileRequestCount\s*>=\s*OTP_MAX_REQUESTS_PER_WINDOW/);
  assert.match(requestRoute, /retryAfterSeconds/);
  assert.doesNotMatch(requestRoute, /consumedAt:\s*null\s*\}\s*,\s*orderBy:\s*\{\s*createdAt:\s*"desc"/);
  assert.match(requestRoute, /pg_advisory_xact_lock\(hashtext\(\$\{mobile\}\), hashtext\('radin-customer-login-otp'\)\) IS NULL AS lock_result_is_null/);
  assert.match(requestRoute, /pg_advisory_xact_lock\(hashtext\(\$\{ip\}\), hashtext\('radin-customer-login-ip'\)\) IS NULL AS lock_result_is_null/);
  assert.match(requestRoute, /prisma\.\$transaction/);
  assert.doesNotMatch(requestRoute, /SELECT\s+pg_advisory_xact_lock\([^;`]+\)`;/);
});

test("OTP request IP limits are shared across API instances through PostgreSQL", async () => {
  const start = routes.indexOf('router.post("/request-otp"');
  const end = routes.indexOf('router.post("/verify-otp"', start);
  const requestRoute = routes.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(requestRoute, /hashtext\(\$\{ip\}\),\s*hashtext\('radin-customer-login-ip'\)/);
  assert.match(requestRoute, /requestedIp:\s*ip/);
  assert.match(requestRoute, /ipRequestCount\s*>=\s*10/);
  assert.match(requestRoute, /requestResult\.status === "IP_RATE_LIMIT"/);
  assert.match(routes, /requestedIp:\s*ip/);
  assert.match(await readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8"), /@@index\(\[requestedIp,\s*purpose,\s*createdAt\]\)/);
});

test("private customer routes require customer authentication", () => {
  for (const route of [
    /router\.get\("\/me",\s*requireCustomerAuth/,
    /router\.post\("\/logout",\s*requireCustomerAuth/,
    /router\.get\("\/addresses",\s*requireCustomerAuth/,
    /router\.post\("\/addresses",\s*requireCustomerAuth/,
    /router\.put\("\/addresses\/:id",\s*requireCustomerAuth/,
    /router\.delete\("\/addresses\/:id",\s*requireCustomerAuth/,
    /router\.get\("\/orders",\s*requireCustomerAuth/
  ]) {
    assert.match(routes, route);
  }
});

test("address operations are scoped to the authenticated customer", () => {
  const start = routes.indexOf('router.get("/addresses"');
  const end = routes.indexOf('router.get("/orders"', start);
  const addressRoutes = routes.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(addressRoutes, /customerId:\s*req\.customer\.id/);
  assert.match(addressRoutes, /where:\s*\{\s*id:\s*req\.params\.id,\s*customerId:\s*req\.customer\.id\s*\}/);
});

test("order history only returns the authenticated customer's orders", () => {
  const start = routes.indexOf('router.get("/orders"');
  const end = routes.indexOf("export default router", start);
  const orderRoute = routes.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(orderRoute, /customerId:\s*req\.customer\.id/);
  assert.match(orderRoute, /take:\s*50/);
  assert.match(orderRoute, /totalAmount:\s*String\(order\.totalAmount\)/);
});

test("customer sessions use hashed tokens and expire after 30 days", () => {
  assert.match(auth, /hashCustomerSessionToken\(token\)/);
  assert.match(auth, /SESSION_DURATION_MS\s*=\s*30\s*\*\s*24\s*\*\s*60\s*\*\s*60\s*\*\s*1000/);
  assert.match(auth, /revokedAt/);
  assert.match(auth, /expiresAt\s*<=\s*new Date\(\)/);
});

test("customer authentication rejects inactive or unverified accounts", () => {
  assert.match(auth, /!session\.customer\.isActive/);
  assert.match(auth, /!session\.customer\.mobileVerifiedAt/);
});

test("customer logout revokes the current session", () => {
  assert.match(routes, /revokeCustomerSession\(req\.customerSession\.id\)/);
  assert.match(auth, /revokedAt:\s*new Date\(\)/);
});

test("requestLimiter cleanup runs at most once per minute", () => {
  assert.match(routes, /nextRequestLimiterCleanupAt/);
  assert.match(routes, /now >= nextRequestLimiterCleanupAt/);
  assert.match(routes, /nextRequestLimiterCleanupAt = now \+ 60 \* 1000/);
  assert.match(routes, /bucket\.resetAt <= now/);
});


test("customer catalogue distinguishes cash and verified credit wholesale permissions", () => {
  const start = routes.indexOf('router.get("/products"');
  const end = routes.indexOf('router.get("/club/loyalty"', start);
  const catalogue = routes.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(catalogue, /type:\s*"CASH"/);
  assert.match(catalogue, /type:\s*"CREDIT"/);
  assert.match(catalogue, /creditCheckStatus:\s*"VERIFIED"/);
  assert.match(catalogue, /WHOLESALE_CASH/);
  assert.match(catalogue, /WHOLESALE_CHEQUE/);
  assert.match(catalogue, /pricingOptions/);
  assert.match(catalogue, /if \(permissions\.cashWholesale\)/);
  assert.match(catalogue, /if \(permissions\.creditWholesale\)/);
  assert.match(catalogue, /if \(!permissions\.cashWholesale && !permissions\.creditWholesale\)/);
});


test("public catalogue applies configured retail discounts without exposing wholesale prices", () => {
  const start = server.indexOf('app.get("/public/products"');
  const end = server.indexOf("function comboBasketInputSchema", start);
  assert.ok(start >= 0 && end > start);
  const catalogue = server.slice(start, end);
  assert.match(catalogue, /calculateVariantPrices\(v, settings\)/);
  assert.match(catalogue, /"RETAIL"/);
  assert.match(catalogue, /displayPrice/);
  assert.doesNotMatch(catalogue, /wholesalePrice:\s*v\.wholesalePrice/);
});

test("every customer mutation except OTP exchange requires an authenticated customer session", () => {
  const declarations = [...routes.matchAll(/router\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g)];
  const publicAuthExchanges = new Set(["/request-otp", "/verify-otp"]);
  const mutations = declarations.filter(match =>
    ["post", "put", "patch", "delete"].includes(match[1]) &&
    !publicAuthExchanges.has(match[2])
  );
  assert.ok(mutations.length >= 12, "expected customer mutation surface to be covered");
  for (const route of mutations) {
    const next = declarations.find(item => item.index > route.index);
    const block = routes.slice(route.index, next?.index ?? routes.length);
    assert.match(
      block.slice(0, 500),
      /requireCustomerAuth/,
      "customer mutation is not session-protected: " + route[1] + " " + route[2]
    );
  }
});

test("customer-private read endpoints require a verified active customer session", () => {
  for (const route of [
    /router\.get\("\/wholesale-applications",\s*requireCustomerAuth/,
    /router\.get\("\/store-credit",\s*requireCustomerAuth/,
    /router\.get\("\/addresses",\s*requireCustomerAuth/,
    /router\.get\("\/orders",\s*requireCustomerAuth/,
    /router\.get\("\/club\/referrals\/me",\s*requireCustomerAuth/,
    /router\.get\("\/club\/referrals\/credits\/me",\s*requireCustomerAuth/,
    /router\.get\("\/club\/points",\s*requireCustomerAuth/,
    /router\.get\("\/club\/feedback\/mine",\s*requireCustomerAuth/
  ]) assert.match(routes, route);
  assert.match(auth, /!session\.customer\.isActive/);
  assert.match(auth, /!session\.customer\.mobileVerifiedAt/);
});

test("customer-owned referral, feedback, and reward records are scoped by the session customer ID", () => {
  const referralStart = routes.indexOf('router.get("/club/referrals/me"');
  const referralEnd = routes.indexOf('router.get("/club/referrals/credits/me"', referralStart);
  const referral = routes.slice(referralStart, referralEnd);
  assert.notEqual(referralStart, -1);
  assert.match(referral, /const customerId = req\.customer\.id/);
  assert.match(referral, /where: \{ inviterId: customerId \}/);

  const feedbackStart = routes.indexOf('router.get("/club/feedback/mine"');
  const feedbackEnd = routes.indexOf('router.get("/club/feedback/public"', feedbackStart);
  const feedback = routes.slice(feedbackStart, feedbackEnd);
  assert.notEqual(feedbackStart, -1);
  assert.match(feedback, /customerId:\s*req\.customer\.id/);

  const cancelStart = routes.indexOf('router.post("/club/reward-requests/:id/cancel"');
  const cancelEnd = routes.indexOf('router.get("/club/quiz/submission"', cancelStart);
  const cancel = routes.slice(cancelStart, cancelEnd);
  assert.notEqual(cancelStart, -1);
  assert.match(cancel, /where:\s*\{\s*id:\s*req\.params\.id,\s*customerId\s*\}/);
});

test("club reward edits and request transitions reject stale concurrent writes", () => {
  const rewardStart = server.indexOf('app.patch("/admin/club/rewards/:id"');
  const rewardEnd = server.indexOf('\napp.', rewardStart + 1);
  const rewardRoute = server.slice(rewardStart, rewardEnd);
  assert.notEqual(rewardStart, -1);
  assert.match(rewardRoute, /updatedAt:\s*current\.updatedAt/);
  assert.match(rewardRoute, /clubReward\.updateMany/);
  assert.match(rewardRoute, /changed\.count !== 1/);
  assert.match(rewardRoute, /clubReward\.findUnique/);

  const requestStart = server.indexOf('app.patch("/admin/club/reward-requests/:id"');
  const requestEnd = server.indexOf('\napp.', requestStart + 1);
  const requestRoute = server.slice(requestStart, requestEnd);
  assert.notEqual(requestStart, -1);
  assert.match(requestRoute, /clubRewardRequest\.updateMany/);
  assert.match(requestRoute, /status:\s*request\.status/);
  assert.match(requestRoute, /changed\.count !== 1/);
});

test("service-case summary never exposes internal part cost to sellers", async () => {
  const adminUi = await readFile(
    new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url),
    "utf8"
  );
  const start = server.indexOf('app.get("/admin/service-cases/:id/summary"');
  const end = server.indexOf("\napp.", start + 1);
  const summaryRoute = server.slice(start, end === -1 ? server.length : end);

  assert.notEqual(start, -1);
  assert.match(summaryRoute, /allowRoles\("OWNER","ORDER_MANAGER","WAREHOUSE","SELLER"\)/);
  assert.match(
    summaryRoute,
    /req\.staff\?\.role === "SELLER" \? \{\} : \{ partsCost:financials\.partsCost\.toString\(\) \}/
  );
  assert.match(adminUi, /summary\.partsCost != null \? \`<p>بهای تمام‌شده قطعات:/);
  assert.match(summaryRoute, /req\.staff\?\.role === "SELLER" \? \{\} : \{\s*nonBillableCosts:/);
});

test("seller service case responses omit internal costs, device serials, and staff identifiers", () => {
  const listStart = server.indexOf('app.get("/admin/service-cases"');
  const createStart = server.indexOf('app.post("/admin/service-cases"');
  const detailStart = server.indexOf('app.get("/admin/service-cases/:id"');
  const summaryStart = server.indexOf('app.get("/admin/service-cases/:id/summary"');
  const paymentStart = server.indexOf('app.post("/admin/service-cases/:id/payments"');
  const listRoute = server.slice(listStart, createStart);
  const createRoute = server.slice(createStart, detailStart);
  const detailRoute = server.slice(detailStart, summaryStart);

  assert.notEqual(listStart, -1);
  assert.notEqual(createStart, -1);
  assert.notEqual(detailStart, -1);
  assert.match(createRoute, /req\.staff\?\.role === "SELLER"/);
  assert.match(createRoute, /inventoryUnit: result\.inventoryUnit/);
  assert.match(createRoute, /assignedToId: undefined/);
  assert.match(createRoute, /createdById: undefined/);
  assert.match(createRoute, /diagnosis: undefined/);
  assert.match(createRoute, /warrantyDecisionNote: undefined/);
  assert.match(createRoute, /costs: result\.costs\.filter\(cost => cost\.customerCharge\)/);
  assert.match(createRoute, /events: result\.events\.map/);
  assert.doesNotMatch(createRoute, /details: event\.details/);
  assert.match(listRoute, /req\.staff\?\.role === "SELLER"/);
  assert.match(listRoute, /customerUnitPrice/);
  assert.match(listRoute, /assignedToId: undefined/);
  assert.match(listRoute, /createdById: undefined/);
  assert.match(listRoute, /warrantyDecisionNote: undefined/);
  assert.match(detailRoute, /req\.staff\?\.role === "SELLER"/);
  assert.match(detailRoute, /events: item\.events\.map/);
  assert.match(detailRoute, /radinUnitCode/);
  assert.doesNotMatch(detailRoute, /imei1: item\.inventoryUnit\.imei1|serialNumber: item\.inventoryUnit\.serialNumber/);
  assert.match(detailRoute, /createdBy: undefined/);
  assert.match(detailRoute, /createdById: undefined/);
  assert.match(detailRoute, /diagnosis: undefined/);
  assert.match(detailRoute, /events: item\.events\.map\(event => \(\{/);
  assert.match(detailRoute, /costs: item\.costs\.filter\(cost => cost\.customerCharge\)/);
  assert.doesNotMatch(detailRoute, /details: event\.details/);
  assert.match(listRoute, /costs: item\.costs\.filter\(cost => cost\.customerCharge\)/);
  assert.match(adminUi, /role!=="SELLER" && p\.totalCost!=null/);
  assert.ok(paymentStart > summaryStart);
});

test("seller order responses omit sold device identifiers while other roles retain them", () => {
  const start = server.indexOf('app.get("/admin/orders"');
  const end = server.indexOf('\napp.post("/admin/orders/:id/payments"', start + 1);
  const ordersRoute = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(ordersRoute, /allowRoles\("OWNER", "SELLER", "ORDER_MANAGER"\)/);
  assert.match(ordersRoute, /if \(isSeller\) \{[\s\S]*safeItem\.inventoryUnits = \[\]/);
  for (const field of [
    "supplierInvoiceItemId", "unitCostSnapshot", "totalCostSnapshot",
    "customBasketDiscountAmount", "customBasketProfitShareBps"
  ]) assert.ok(ordersRoute.includes('"'+field+'"'), "seller order items must omit "+field);
  assert.match(ordersRoute, /imei1:\s*true/);
  assert.match(ordersRoute, /imei2:\s*true/);
  assert.match(ordersRoute, /const safeOrder = \{ \.\.\.o \}/);
  assert.match(ordersRoute, /if \(isSeller\) \{[\s\S]*delete safeOrder\[field\]/);
  for (const field of [
    "idempotencyKey", "customerId", "sourceAddressId",
    "creditReviewNote", "creditReviewedAt", "creditReviewedById",
    "shippingActualCost", "chequeReminderSentAt",
    "chequeDecisionReminderSentAt", "loyaltyDiscountBps",
    "loyaltyDiscountAmount", "customBasketDiscountAmount",
    "customBasketProfitShareBps", "loyaltyPurchaseCount",
    "storeCreditApplied", "referralCreditApplied"
  ]) assert.ok(ordersRoute.includes('"'+field+'"'), "seller order response must omit "+field);
  assert.match(ordersRoute, /if \(req\.staff\?\.role !== "SELLER"\)/);
  assert.match(ordersRoute, /id: payment\.id,[\s\S]*type: payment\.type,[\s\S]*status: payment\.status/);
  assert.doesNotMatch(ordersRoute, /return \{[\s\S]{0,300}idempotencyKey: payment\.idempotencyKey/);
  assert.match(ordersRoute, /reference: payment\.reference/);
  assert.match(ordersRoute, /amount: payment\.amount\.toString\(\)/);
});

test("seller POS sale details omit device identifiers and internal order costs", () => {
  const start = server.indexOf('app.get("/admin/pos/sales/:orderNumber"');
  const end = server.indexOf('\napp.', start + 1);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(route, /allowRoles\("OWNER", "SELLER", "ORDER_MANAGER"\)/);
  assert.match(route, /const isSeller = req\.staff\?\.role === "SELLER"/);
  assert.match(route, /safeOrder\.items = order\.items\.map/);
  assert.match(route, /inventoryUnits: \[\]/);
  for (const field of [
    "idempotencyKey", "customerId", "creditReviewNote",
    "shippingActualCost", "loyaltyDiscountAmount",
    "supplierInvoiceItemId", "unitCostSnapshot", "totalCostSnapshot",
    "customBasketDiscountAmount", "customBasketProfitShareBps"
  ]) assert.ok(route.includes('"'+field+'"'), "seller POS response must omit "+field);
});

test("seller POS sale creation omits device identifiers", () => {
  const start = server.indexOf('app.post("/admin/pos/sales"');
  const end = server.indexOf('\\napp.', start + 1);
  assert.notEqual(start, -1);
  const route = server.slice(start, end === -1 ? server.length : end);
  assert.ok(route.includes('devices: req.staff?.role === "SELLER" ? [] : item.inventoryUnits.map'));
});

test("seller cheque list omits internal cheque notes and staff audit details", () => {
  const start = server.indexOf('app.get("/admin/cheques"');
  const end = server.indexOf('\napp.post("/admin/cheques"', start + 1);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.match(route, /allowRoles\("OWNER", "SELLER", "ORDER_MANAGER"\)/);
  assert.match(route, /const isSeller = req\.staff\?\.role === "SELLER"/);
  assert.match(route, /\.\.\.\(isSeller \? \{\} : \{ note, recordedById, reviewedById \}\)/);
  assert.match(route, /return \{ \.\.\.safeHistory, note: null, changedBy: null \}/);
  assert.match(route, /amount: c\.amount\.toString\(\)/);
});


test("seller cheque alerts and follow-up endpoints omit internal notes and staff identities", () => {
  const route = (startMarker, endMarker) => {
    const start = server.indexOf(startMarker);
    const end = server.indexOf(endMarker, start + 1);
    assert.notEqual(start, -1);
    assert.notEqual(end, -1);
    return server.slice(start, end);
  };

  const dueAlerts = route(
    'app.get("/admin/cheques/due-alerts"',
    'app.get("/admin/cheques/follow-ups/tasks"'
  );
  assert.match(dueAlerts, /const isSeller = req\.staff\?\.role === "SELLER"/);
  assert.match(dueAlerts, /\.\.\.\(isSeller \? \{\} : \{ note, recordedById, reviewedById \}\)/);

  const tasks = route(
    'app.get("/admin/cheques/follow-ups/tasks"',
    'app.get("/admin/cheques/:id/follow-ups"'
  );
  assert.match(tasks, /const isSeller = req\.staff\?\.role === "SELLER"/);
  assert.match(tasks, /\.\.\.\(isSeller \? \{\} : \{ note, recordedById, reviewedById \}\)/);
  assert.match(tasks, /recordedBy: !isSeller && row\.recordedBy/);
  assert.ok(tasks.includes('const { recordedById, completedById, ...safeRow } = row;'));
  assert.ok(tasks.includes('...(!isSeller ? { recordedById, completedById } : {})'));

  const history = route(
    'app.get("/admin/cheques/:id/follow-ups"',
    'app.post("/admin/cheques/:id/follow-ups"'
  );
  assert.match(history, /recordedBy: !isSeller && row\.recordedBy/);
  assert.ok(history.includes('const { recordedById, completedById, ...safeRow } = row;'));
  assert.ok(history.includes('...(!isSeller ? { recordedById, completedById } : {})'));

  const createFollowUp = route(
    'app.post("/admin/cheques/:id/follow-ups"',
    '// Unified customer account activity'
  );
  assert.match(createFollowUp, /const isSeller = req\.staff\?\.role === "SELLER"/);
  assert.ok(createFollowUp.includes('...(!isSeller ? { recordedById, completedById } : {})'));
  assert.match(createFollowUp, /recordedBy: !isSeller && row\.recordedBy/);
  assert.ok(createFollowUp.includes('const { recordedById, completedById, ...safeRow } = row;'));

  const completion = route(
    'app.patch("/admin/cheques/follow-ups/:id/complete"',
    '// Automatic cheque due-date alerts'
  );
  assert.match(completion, /\.\.\.\(!isSeller \? \{ completedById \} : \{\}\)/);
});


test("seller cheque expense details omit internal notes and staff audit metadata", () => {
  const start = server.indexOf('app.get("/admin/cheques/:id/expenses"');
  const end = server.indexOf('app.post("/admin/cheques/:id/expenses"', start + 1);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const route = server.slice(start, end);

  assert.match(route, /const isSeller = req\.staff\?\.role === "SELLER"/);
  assert.match(route, /\.\.\.\(isSeller \? \{\} : \{/);
  assert.match(route, /delete safeHistory\.note/);
  assert.match(route, /delete safeHistory\.changedById/);
  assert.match(route, /note: null, changedBy: null/);
  assert.match(route, /amount: item\.amount\.toString\(\)/);
});


test("seller customer statements omit internal notes and cheque expense recovery details", () => {
  const start = server.indexOf('app.get("/admin/customers/:id/statement"');
  const end = server.indexOf("\\napp.", start + 1);
  assert.notEqual(start, -1);
  const route = server.slice(start, end === -1 ? server.length : end);
  assert.ok(route.includes('const isSeller = req.staff?.role === "SELLER";'));
  assert.ok(route.includes('...(isSeller ? {} : { note: item.note || null })'));
  assert.ok(route.includes('chequeExpense: !isSeller && item.chequeExpense ?'));
  assert.ok(route.includes('recoveredExpenses: isSeller ? [] :'));
  assert.ok(route.includes('const { note, ...sellerSafeReturn } = item;'));
  assert.ok(route.includes('...(isSeller ? sellerSafeReturn : item)'));
  assert.ok(route.includes('const { sourceId, sourceType, ...sellerSafeEntry } = item;'));
  assert.ok(route.includes('...(isSeller ? sellerSafeEntry : item)'));
});


test("club poll edits and votes share a PostgreSQL transaction lock", () => {
  const adminStart = server.indexOf('app.patch("/admin/club/polls/:id"');
  const adminEnd = server.indexOf('app.get("/admin/club/news"', adminStart);
  const adminPoll = server.slice(adminStart, adminEnd);
  const voteStart = routes.indexOf('router.post("/club/polls/:id/vote"');
  const voteEnd = routes.indexOf("// Verified product reviews", voteStart);
  const voteRoute = routes.slice(voteStart, voteEnd);
  const lock = /pg_advisory_xact_lock\(hashtext\(\$\{req\.params\.id\}\), hashtext\('radin-club-poll'\)\) IS NULL AS lock_result_is_null/;

  assert.ok(adminStart >= 0 && adminEnd > adminStart);
  assert.ok(voteStart >= 0 && voteEnd > voteStart);
  assert.match(adminPoll, lock);
  assert.match(voteRoute, lock);
  assert.ok(adminPoll.includes('SELECT "id" FROM "ClubPoll" WHERE "id" = ${req.params.id} FOR UPDATE'));
  assert.ok(voteRoute.includes('SELECT "id" FROM "ClubPoll" WHERE "id" = ${req.params.id} FOR UPDATE'));
  assert.ok(adminPoll.indexOf("tx.clubPollVote.count") > adminPoll.indexOf("pg_advisory_xact_lock"));
  assert.ok(adminPoll.indexOf("tx.clubPoll.update") > adminPoll.indexOf("tx.clubPollVote.count"));
  assert.ok(voteRoute.indexOf("pg_advisory_xact_lock") < voteRoute.indexOf("tx.clubPoll.findFirst"));
  assert.match(adminPoll, /isolationLevel:\s*"Serializable"/);
  assert.match(voteRoute, /isolationLevel:\s*"Serializable"/);
});
test("club contest edits and customer answers share a PostgreSQL transaction lock", () => {
  const adminStart = server.indexOf('app.patch("/admin/club/contests/:id"');
  const adminEnd = server.indexOf('app.get("/admin/product-reviews"', adminStart);
  const adminContest = server.slice(adminStart, adminEnd);
  const answerStart = routes.indexOf('router.post("/club/contests/:id/answer"');
  const answerEnd = routes.indexOf('router.post("/club/feedback"', answerStart);
  const answerRoute = routes.slice(answerStart, answerEnd);
  const lock = "pg_advisory_xact_lock(hashtext(${req.params.id}), hashtext('radin-club-contest')) IS NULL AS lock_result_is_null";

  assert.ok(adminStart >= 0 && adminEnd > adminStart);
  assert.ok(answerStart >= 0 && answerEnd > answerStart);
  assert.ok(adminContest.includes(lock));
  assert.ok(answerRoute.includes(lock));
  assert.ok(adminContest.includes('SELECT "id" FROM "ClubContest" WHERE "id" = ${req.params.id} FOR UPDATE'));
  assert.ok(answerRoute.includes('SELECT "id" FROM "ClubContest" WHERE "id" = ${req.params.id} FOR UPDATE'));
  assert.ok(adminContest.indexOf("pg_advisory_xact_lock") < adminContest.indexOf("tx.clubContest.findUnique"));
  assert.ok(adminContest.indexOf("tx.clubContest.findUnique") < adminContest.indexOf("tx.clubContest.update"));
  assert.ok(answerRoute.indexOf("pg_advisory_xact_lock") < answerRoute.indexOf("tx.clubContest.findFirst"));
  assert.ok(adminContest.includes('isolationLevel: "Serializable"'));
  assert.ok(answerRoute.includes('isolationLevel: "Serializable"'));
});


test("club product review and feedback updates reject stale writes and require current public consent", () => {
  const reviewStart = server.indexOf('app.patch("/admin/product-reviews/:id"');
  const feedbackStart = server.indexOf('app.patch("/admin/club/feedback/:id"');
  const pollsStart = server.indexOf('app.get("/admin/club/polls"', feedbackStart);
  const review = server.slice(reviewStart, server.indexOf('app.get("/admin/club/feedback"', reviewStart));
  const feedback = server.slice(feedbackStart, pollsStart);

  assert.ok(reviewStart >= 0 && feedbackStart >= 0 && pollsStart > feedbackStart);
  assert.ok(review.includes('updateMany({'));
  assert.ok(review.includes('updatedAt: current.updatedAt'));
  assert.ok(review.includes('changed.count !== 1'));
  assert.ok(review.includes('status: 409'));
  assert.ok(review.includes('findUnique({ where: { id: current.id } })'));

  assert.ok(feedback.includes('updatedAt: current.updatedAt'));
  assert.ok(feedback.includes('if (req.body.publicApproved === true) where.wantsPublic = true;'));
  assert.ok(feedback.includes('updateMany({ where, data })'));
  assert.ok(feedback.includes('changed.count !== 1'));
  assert.ok(feedback.includes('status: 409'));
  assert.ok(feedback.includes('findUnique({ where: { id: current.id } })'));
});

test("customer address mutations share a per-customer lock before changing the default address", () => {
  const route = (startMarker, endMarker) => {
    const start = routes.indexOf(startMarker);
    const end = routes.indexOf(endMarker, start + 1);
    assert.ok(start >= 0 && end > start);
    return routes.slice(start, end);
  };
  const lock = "pg_advisory_xact_lock(hashtext(${req.customer.id}), hashtext('radin-customer-addresses'))";
  const create = route('router.post("/addresses"', 'router.put("/addresses/:id"');
  const update = route('router.put("/addresses/:id"', 'router.delete("/addresses/:id"');
  const remove = route('router.delete("/addresses/:id"', '// Get order history');
  for (const block of [create, update, remove]) {
    assert.ok(block.includes(lock));
    assert.ok(block.indexOf("pg_advisory_xact_lock") < block.indexOf("customerAddress."));
    assert.match(block, /prisma\.\$transaction\(async tx/);
  }
  assert.ok(create.indexOf("pg_advisory_xact_lock") < create.indexOf("tx.customerAddress.count"));
  assert.ok(update.indexOf("pg_advisory_xact_lock") < update.indexOf("tx.customerAddress.findFirst"));
  assert.ok(remove.indexOf("pg_advisory_xact_lock") < remove.indexOf("tx.customerAddress.findFirst"));
  assert.ok(remove.includes("if (result.notFound)"));
});

test("referral acceptance checks first-delivery eligibility and creates the referral in one serializable transaction", () => {
  const start = routes.indexOf('router.post("/club/referrals/accept"');
  const end = routes.indexOf("// موجودی امتیاز فعالیت", start);
  assert.ok(start >= 0 && end > start);
  const route = routes.slice(start, end);
  assert.match(route, /prisma\.\$transaction\(async tx/);
  assert.match(route, /isolationLevel:\s*"Serializable"/);
  assert.match(route, /tx\.order\.count\(\{\s*where:\s*\{\s*customerId,\s*status:\s*"DELIVERED"/);
  assert.match(route, /tx\.clubReferral\.create/);
  assert.ok(route.indexOf("tx.order.count") < route.indexOf("tx.clubReferral.create"));
  assert.match(route, /error\.code === "P2034"/);
  assert.match(route, /error\.code === "P2002"/);
});

test("order down-payment registration and review serialize aggregate caps and map conflicts to 409", () => {
  const registerStart = server.indexOf('app.post("/admin/orders/:id/payments"');
  const reviewStart = server.indexOf('app.patch("/admin/orders/:id/payments/:paymentId/review"');
  const nextRoute = server.indexOf('app.', reviewStart + 1);
  assert.ok(registerStart >= 0 && reviewStart > registerStart);
  const register = server.slice(registerStart, reviewStart);
  const review = server.slice(reviewStart, nextRoute > reviewStart ? nextRoute : server.length);

  assert.match(register, /isolationLevel:\s*"Serializable"/);
  assert.match(register, /status:\s*\{\s*in:\s*\["PENDING", "CONFIRMED"\]\s*\}/);
  assert.match(register, /reserved \+ amount > order\.downPaymentAmount/);
  assert.match(review, /isolationLevel:\s*"Serializable"/);
  assert.match(review, /status:\s*"CONFIRMED"/);
  assert.match(review, /confirmed \+ payment\.amount > order\.downPaymentAmount/);
  assert.match(review, /changed\.count !== 1/);

  const errorHandler = server.slice(server.lastIndexOf("app.use((err"), server.length);
  assert.match(errorHandler, /err\.code === "P2034"/);
  assert.match(errorHandler, /status\(409\)/);
});

test("customer return completion serializes inventory restock caps and rejects stale completion", () => {
  const start = server.indexOf('app.patch(\n  "/admin/customer-returns/:id/complete"');
  const end = server.indexOf('app.patch(\n  "/admin/customer-returns/:id/confirm-refund"', start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);

  assert.match(route, /customerReturnItem\.aggregate/);
  assert.match(route, /customerReturn:\s*\{\s*status:\s*"COMPLETED"/);
  assert.match(route, /cumulativeQuantity\s*>\s*orderItem\.quantity/);
  assert.match(route, /customerReturn\.updateMany/);
  assert.match(route, /where:\s*\{\s*id:\s*current\.id,\s*status:\s*"REVIEWED"/);
  assert.match(route, /changed\.count !== 1/);
  assert.match(route, /isolationLevel:\s*"Serializable"/);
});

test("customer refund confirmation serializes the remaining paid-balance cap and conditional payment transition", () => {
  const start = server.indexOf('app.patch(\n  "/admin/customer-returns/:id/confirm-refund"');
  const end = server.indexOf("// ---------------- END CUSTOMER RETURNS ----------------", start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);

  assert.match(route, /paymentRecord\.aggregate/);
  assert.match(route, /type:\s*\{\s*not:\s*"REFUND"\s*\}/);
  assert.match(route, /type:\s*"REFUND"/);
  assert.match(route, /const available = BigInt\(paid\._sum\.amount \|\| 0\) - BigInt\(refunded\._sum\.amount \|\| 0\)/);
  assert.match(route, /BigInt\(payment\.amount\) > available/);
  assert.match(route, /paymentRecord\.updateMany/);
  assert.match(route, /where:\s*\{\s*id:\s*payment\.id,\s*status:\s*"PENDING"/);
  assert.match(route, /changed\.count !== 1/);
  assert.match(route, /isolationLevel:\s*"Serializable"/);
});

test("customer return registration validates cumulative quantities and exact sold device ownership", () => {
  const start = server.indexOf('app.post(\n  "/admin/customer-returns"');
  const end = server.indexOf('app.patch(\n  "/admin/customer-returns/:id/receive"', start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);

  assert.match(route, /order\.status !== "DELIVERED"/);
  assert.match(route, /new Set\(allUnitIds\)\.size !== allUnitIds\.length/);
  assert.match(route, /customerReturnItem\.aggregate/);
  assert.match(route, /source\.quantity - alreadyReserved/);
  assert.match(route, /tracked && entry\.inventoryUnitIds\.length !== entry\.quantity/);
  assert.match(route, /activeClaims/);
  assert.match(route, /status: \{ notIn: \["CANCELLED", "REJECTED", "COMPLETED"\] \}/);
  assert.match(route, /orderItemId: source\.id/);
  assert.match(route, /variantId: source\.variantId/);
  assert.match(route, /status: "SOLD"/);
  assert.match(route, /units\.length !== entry\.inventoryUnitIds\.length/);
  assert.match(route, /isolationLevel: "Serializable"/);
});

test("public order creation validates idempotency, aggregates variant quantities and prevents duplicate basket selections", () => {
  const start = server.indexOf('app.post("/public/orders"');
  const end = server.indexOf('app.', start + 1);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);

  assert.match(route, /Idempotency-Key/);
  assert.match(route, /\^\[a-zA-Z0-9-\]\{20,80\}\$/);
  assert.match(route, /customerId_idempotencyKey/);
  assert.match(route, /if \(previousOrder\)/);
  assert.match(route, /return res\.status\(200\)\.json/);
  assert.match(route, /quantities\.set\(/);
  assert.match(route, /q > 50/);
  assert.match(route, /quantities\.has\(item\.variantId\)/);
  assert.match(route, /customBasketVariantIds\.size < 5/);
  assert.match(route, /isolationLevel:\s*"Serializable"/);
});

test("public order creation enforces approved wholesale and retail credit permissions before pricing", () => {
  const start = server.indexOf('app.post("/public/orders"');
  const end = server.indexOf('app.', start + 1);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);
  const cashGate = route.indexOf('pricingType === "WHOLESALE_CASH" && !cashPermission');
  const chequeGate = route.indexOf('pricingType === "WHOLESALE_CHEQUE" && !creditPermission');
  const retailCreditGate = route.indexOf('pricingType === "RETAIL_CREDIT"');
  const paymentSelection = route.indexOf('let paymentMethod =');
  assert.ok(cashGate >= 0 && chequeGate > cashGate);
  assert.ok(retailCreditGate > chequeGate);
  assert.ok(paymentSelection > retailCreditGate);
  assert.match(route, /creditCheckStatus:\s*"VERIFIED"/);
  assert.match(route, /customer\.retailCreditStatus !== "APPROVED"/);
  assert.match(route, /\[1, 2, 3\]\.includes\(body\.chequeMonths\)/);
  assert.match(route, /body\.paymentMethod !== paymentMethod/);
  assert.match(route, /status:\s*403/);
  assert.match(route, /status:\s*400/);
});

test("public order creation validates stock and price, scopes delivery address, and keeps carrier charges postpaid", () => {
  const start = server.indexOf('app.post("/public/orders"');
  const end = server.indexOf('app.', start + 1);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);

  assert.match(route, /v\.stockQuantity < quantity/);
  assert.match(route, /resolveUnitPrice\(/);
  assert.match(route, /typeof unitPrice !== "bigint" \|\| unitPrice <= 0n/);
  assert.match(route, /where:\s*\{\s*id:\s*body\.addressId,\s*customerId:\s*req\.customer\.id/);
  assert.match(route, /if \(body\.addressId && !deliveryAddress\)/);
  assert.match(route, /shippingPaymentType:\s*"POSTPAID"/);
  assert.match(route, /shippingActualCost:\s*null/);
  assert.match(route, /paymentStatus:\s*payableTotal === 0n \? "PAID" : "UNPAID"/);
  assert.match(route, /stockQuantity:\s*\{\s*gte:\s*line\.quantity\s*\}/);
  assert.match(route, /changed\.count !== 1/);
  assert.match(route, /type:\s*"OUT"/);
  assert.match(route, /isolationLevel:\s*"Serializable"/);
});


test("public order creation reserves store and referral credits atomically without exceeding payable balance", () => {
  const start = server.indexOf('app.post("/public/orders"');
  const end = server.indexOf('app.', start + 1);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);

  const lock = route.indexOf('if (body.useStoreCredit || body.useReferralCredit) await lockCustomerStoreCredit');
  const storeBalance = route.indexOf('calculateStoreCreditApplication({');
  const referralBalance = route.indexOf('calculateReferralCreditBalance({');
  const referralReservation = route.indexOf('calculateReferralCreditReservation(');
  const payable = route.indexOf('const payableTotal = total - storeCreditApplied - referralCreditApplied;');
  const orderCreate = route.indexOf('const created = await tx.order.create({');
  const storeDebit = route.indexOf('entryType:"DEBIT"');
  const referralUsage = route.indexOf('tx.clubReferralCreditUsage.create({');

  assert.ok(lock >= 0 && storeBalance > lock);
  assert.ok(referralBalance > storeBalance);
  assert.ok(referralReservation > referralBalance);
  assert.ok(payable > referralReservation);
  assert.ok(orderCreate > payable);
  assert.ok(storeDebit > orderCreate);
  assert.ok(referralUsage > storeDebit);

  assert.match(route, /where:\s*\{\s*customerId:req\.customer\.id\s*\},select:\{entryType:true,amount:true\}/);
  assert.match(route, /orderTotal:total,useStoreCredit:body\.useStoreCredit/);
  assert.match(route, /reservedAmount:true,spentAmount:true,returnedAmount:true,status:true/);
  assert.match(route, /referralBalance\.available, total - storeCreditApplied, body\.useReferralCredit/);
  assert.match(route, /customerId:req\.customer\.id,entryType:"DEBIT",amount:storeCreditApplied/);
  assert.match(route, /sourceType:"ORDER_CREDIT_RESERVATION",sourceId:created\.id/);
  assert.match(route, /customerId:req\.customer\.id,orderId:created\.id,reservedAmount:referralCreditApplied,status:"RESERVED"/);
  assert.match(route, /paymentStatus:\s*payableTotal === 0n \? "PAID" : "UNPAID"/);
  assert.match(route, /isolationLevel:\s*"Serializable"/);
});


test("reserved referral credit is spent on delivery, released on cancellation or expiry, and restored on completed returns", () => {
  const statusStart = server.indexOf('app.patch("/admin/orders/:id/status"');
  const statusEnd = server.indexOf("\napp.", statusStart + 1);
  assert.ok(statusStart >= 0 && statusEnd > statusStart);
  const statusRoute = server.slice(statusStart, statusEnd);

  const delivery = statusRoute.indexOf('if (body.status === "DELIVERED")');
  const spend = statusRoute.indexOf("await spendReservedReferralCredit(tx, order)");
  const cancellation = statusRoute.indexOf('if (body.status === "CANCELLED")');
  const release = statusRoute.indexOf('await releaseReservedReferralCredit(tx,order,"لغو سفارش")');
  assert.ok(delivery >= 0 && spend > delivery);
  assert.ok(cancellation > spend && release > cancellation);

  const expiryStart = server.indexOf("async function expireUnpaidOrders()");
  const expiryEnd = server.indexOf("let unpaidOrderExpiryRunning", expiryStart);
  assert.ok(expiryStart >= 0 && expiryEnd > expiryStart);
  const expiry = server.slice(expiryStart, expiryEnd);
  assert.match(expiry, /data:\s*\{\s*status:\s*"EXPIRED"\s*\}/);
  assert.match(expiry, /await releaseReservedReferralCredit\(tx, candidate, "انقضای سفارش"\)/);
  assert.match(expiry, /if \(changed\.count !== 1\) return false/);
  assert.match(expiry, /isolationLevel:\s*"Serializable"/);

  const returnStart = server.indexOf('app.patch(\n  "/admin/customer-returns/:id/complete"');
  const returnEnd = server.indexOf('app.patch(\n  "/admin/customer-returns/:id/confirm-refund"', returnStart);
  assert.ok(returnStart >= 0 && returnEnd > returnStart);
  const returnRoute = server.slice(returnStart, returnEnd);
  assert.match(returnRoute, /referralUsage\?\.status === "SPENT"/);
  assert.match(returnRoute, /calculateReferralCreditRefund\(/);
  assert.match(returnRoute, /cumulativeRefundAmount:cumulativeRefund/);
  assert.match(returnRoute, /alreadyReturned:referralUsage\.returnedAmount/);
  assert.match(returnRoute, /where:\s*\{id:referralUsage\.id,status:"SPENT",returnedAmount:referralUsage\.returnedAmount\}/);
  assert.match(returnRoute, /data:\s*\{returnedAmount:\{increment:referralCreditRestored\}\}/);
  assert.match(returnRoute, /referralCreditRestored/);
  assert.match(returnRoute, /isolationLevel:\s*"Serializable"/);
});


test("custom basket settings flow from admin persistence into preview and final order pricing", () => {
  const routeBlock = (source, marker) => {
    const start = source.indexOf(marker);
    if (start < 0) return "";
    const end = source.indexOf("\napp.", start + marker.length);
    return source.slice(start, end < 0 ? source.length : end);
  };

  const getRoute = routeBlock(server, 'app.get("/admin/pricing-settings"');
  const patchRoute = routeBlock(server, 'app.patch("/admin/pricing-settings"');
  const previewRoute = routeBlock(server, 'app.post("/public/custom-basket-preview"');
  const orderRoute = routeBlock(server, 'app.post("/public/orders"');

  assert.ok(getRoute && patchRoute && previewRoute && orderRoute);
  assert.match(getRoute, /getPricingSettings\(prisma\)/);
  assert.match(patchRoute, /savePricingSettings\(prisma, data\)/);
  assert.match(previewRoute, /getPricingSettings\(prisma\)/);
  assert.match(previewRoute, /settings\.customBasketEnabled === false/);
  assert.match(previewRoute, /profitShareBps/);
  assert.match(previewRoute, /calculateCustomBasketLinePricing/);
  assert.ok(previewRoute.includes("salesTotal: calculation.salesTotal"));
  assert.ok(previewRoute.includes("discountAmount: calculation.discountAmount"));
  assert.ok(previewRoute.includes("lineTotal: calculation.lineTotal"));
  assert.ok(previewRoute.includes("costAvailable: calculation.costAvailable"));
  assert.ok(!previewRoute.includes("...calculation"));
  assert.ok(!previewRoute.includes("totalCost"));
  assert.match(orderRoute, /getPricingSettings\(tx\)/);
  assert.match(orderRoute, /customBasketProfitShareBps/);
  assert.match(orderRoute, /calculateCustomBasketLinePricing/);

  assert.match(adminUi, /name="customBasketEnabled"/);
  assert.match(adminUi, /customBasketEnabled:form\.elements\.customBasketEnabled\.checked/);
  assert.match(adminUi, /const reloaded=await loadSettings\(\)/);
});

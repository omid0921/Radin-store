import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const app = await readFile(
  new URL("../../Customer-pwa/app.js", import.meta.url),
  "utf8"
);
const html = await readFile(
  new URL("../../Customer-pwa/index.html", import.meta.url),
  "utf8"
);

test("customer PWA application script parses successfully", () => {
  assert.doesNotThrow(() => new Script(app));
});

test("customer checkout exposes wholesale payment and cheque term controls", () => {
  assert.match(html, /id="wholesalePaymentOptions"/);
  assert.match(html, /id="wholesalePaymentMethod"/);
  assert.match(html, /id="chequeMonths"/);
  assert.match(app, /paymentMethod:state\.selectedPaymentMethod/);
  assert.match(app, /chequeMonths:Number\(/);
  assert.match(app, /paymentMethod:payload\.paymentMethod/);
});


test("customer checkout validates account, address, connectivity, and cart before sending", async () => {
  const server = await readFile(
    new URL("../src/server.js", import.meta.url),
    "utf8"
  );
  assert.match(app, /if\(!state\.cart\.length\)/);
  assert.match(app, /navigator\.onLine/);
  assert.match(app, /if\(!token\)/);
  assert.match(app, /if\(!selectedAddress\)/);
  assert.match(app, /fetch\(apiBase\+'\/public\/orders'/);
  assert.match(server, /addressId: z\.string\(\)\.min\(1\)\.optional\(\)\.nullable\(\)/);
  assert.match(server, /where: \{\s*id: body\.addressId,\s*customerId: req\.customer\.id/s);
});

test("customer order submission is idempotent and restores an uncertain pending cart", async () => {
  const server = await readFile(
    new URL("../src/server.js", import.meta.url),
    "utf8"
  );
  assert.match(app, /radin-checkout-pending-v1/);
  assert.match(app, /'Idempotency-Key':idempotencyKey/);
  assert.match(app, /otherPending\.cartSnapshot/);
  assert.match(server, /req\.get\("Idempotency-Key"\)/);
  assert.match(server, /customerId_idempotencyKey/);
  assert.match(server, /isolationLevel: "Serializable"/);
  assert.match(server, /if \(error\?\.code === "P2002"\)/);
});

test("checkout prices and stock are server-authoritative; shipping is postpaid", async () => {
  const server = await readFile(
    new URL("../src/server.js", import.meta.url),
    "utf8"
  );
  const routeStart = server.indexOf('app.post("/public/orders"');
  const routeEnd = server.indexOf("// RADIN POS: in-store retail sales", routeStart);
  const route = server.slice(routeStart, routeEnd);
  assert.ok(routeStart >= 0 && routeEnd > routeStart);
  assert.match(route, /calculateVariantPrices\(v, settings\)/);
  assert.match(route, /resolveUnitPrice\(/);
  assert.match(route, /stockQuantity: \{ gte: line\.quantity \}/);
  assert.match(route, /stockQuantity: \{ decrement: line\.quantity \}/);
  assert.match(route, /shippingPaymentType: "POSTPAID"/);
  assert.match(route, /هزینه حمل مستقیماً توسط شرکت حمل‌ونقل از گیرنده دریافت می‌شود/);
  assert.match(route, /paymentStatus: payableTotal === 0n \? "PAID" : "UNPAID"/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const admin = await readFile(
  new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url),
  "utf8"
);
const styles = await readFile(
  new URL("../../Customer-pwa/admin/admin/styles.css", import.meta.url),
  "utf8"
);
const server = await readFile(
  new URL("../src/server.js", import.meta.url),
  "utf8"
);

test("admin order page exposes only the next valid status transition", () => {
  assert.match(admin, /PENDING_REVIEW:\{status:"CONFIRMED"/);
  assert.match(admin, /CONFIRMED:\{status:"PREPARING"/);
  assert.match(admin, /PREPARING:\{status:"SHIPPED"/);
  assert.match(admin, /SHIPPED:\{status:"DELIVERED"/);
});

test("admin status action confirms the change and calls the protected API route", () => {
  assert.match(admin, /window\.confirm\(questions\[nextStatus\]/);
  assert.match(admin, /\/admin\/orders\/"\+encodeURIComponent\(orderId\)\+"\/status/);
  assert.match(admin, /method:"PATCH"/);
  assert.match(server, /app\.patch\("\/admin\/orders\/:id\/status"/);
});

test("cheque and retail-credit checks block premature order confirmation", () => {
  assert.match(admin, /chequeNeedsReview/);
  assert.match(admin, /confirmationBlocked/);
  assert.match(admin, /ابتدا بررسی اعتبار و اطلاعات چک را تکمیل کنید/);
});

test("order status controls remain touch-friendly on mobile", () => {
  assert.match(styles, /\.radin-order-status-next\{width:100%;min-height:46px\}/);
});

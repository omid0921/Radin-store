import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInvoiceSnapshot,
  buildPublicInvoiceView,
  escapeInvoiceHtml,
  createInvoiceToken,
  hashInvoiceSnapshot,
  hashInvoiceToken,
  signInvoiceHash,
  verifyInvoiceSignature
} from "../src/invoice-verification.js";

const sample = {
  id: "order-internal-id",
  orderNumber: "RD-1001",
  createdAt: new Date("2026-12-30T10:00:00.000Z"),
  customerName: "Customer Example",
  mobile: "09120000000",
  status: "DELIVERED",
  paymentStatus: "PAID",
  notes: "Invoice note",
  totalAmount: 1250000n,
  items: [{
    id: "item-1",
    productTitle: "Phone case",
    variantTitle: "Black",
    quantity: 2,
    unitPrice: 500000n,
    lineTotal: 1000000n,
    warrantyEnabled: true,
    warrantyMonths: 12,
    warrantyStartAt: new Date("2026-12-30T10:00:00.000Z"),
    warrantyEndAt: new Date("2027-12-30T10:00:00.000Z"),
    warrantyTerms: "Original terms"
  }]
};

test("invoice snapshot is deterministic and QR public view excludes customer data", () => {
  const snapshot = buildInvoiceSnapshot({ ...sample, address: "private" });
  const publicView = buildPublicInvoiceView(snapshot);
  assert.equal(snapshot.totalAmount, "1250000");
  assert.equal(snapshot.mobile, "09120000000");
  assert.equal(snapshot.status, "DELIVERED");
  assert.equal(snapshot.items[0].lineTotal, "1000000");
  assert.equal(JSON.stringify(publicView).includes("09120000000"), false);
  assert.equal(JSON.stringify(publicView).includes("Customer Example"), false);
  assert.equal(JSON.stringify(publicView).includes("Original terms"), false);
  assert.equal(JSON.stringify(publicView).includes("private"), false);
  assert.equal(hashInvoiceSnapshot(snapshot), hashInvoiceSnapshot(buildInvoiceSnapshot(sample)));
  assert.equal(hashInvoiceSnapshot(snapshot), hashInvoiceSnapshot(Object.fromEntries(Object.entries(snapshot).reverse())));
});

test("public invoice HTML escapes untrusted content", () => {
  assert.equal(escapeInvoiceHtml("<script>'&\""), "&lt;script&gt;&#39;&amp;&quot;");
});

test("invoice tokens are opaque, URL-safe and stored as one-way hashes", () => {
  const token = createInvoiceToken("s".repeat(48), "order-internal-id");
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(token, createInvoiceToken("s".repeat(48), "order-internal-id"));
  assert.notEqual(token, createInvoiceToken("t".repeat(48), "order-internal-id"));
  assert.notEqual(hashInvoiceToken(token), token);
  assert.equal(hashInvoiceToken(token).length, 64);
});

test("invoice HMAC detects tampering and requires a strong secret", () => {
  const secret = "a".repeat(48);
  const hash = hashInvoiceSnapshot(buildInvoiceSnapshot(sample));
  const signature = signInvoiceHash(hash, secret, sample.id);
  assert.equal(verifyInvoiceSignature(hash, signature, secret, sample.id), true);
  assert.equal(verifyInvoiceSignature(hash, signature, secret, "another-order"), false);
  assert.equal(verifyInvoiceSignature("f".repeat(64), signature, secret, sample.id), false);
  assert.throws(() => signInvoiceHash(hash, "short", sample.id));
});

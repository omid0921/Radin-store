import test from "node:test";
import assert from "node:assert/strict";
import {
  buildInvoiceSnapshot,
  hashInvoiceSnapshot,
  hashInvoiceToken,
  signInvoiceHash,
  verifyInvoiceSignature
} from "../src/invoice-verification.js";

const sample = {
  id: "order-internal-id",
  orderNumber: "RD-1001",
  createdAt: new Date("2026-12-30T10:00:00.000Z"),
  status: "DELIVERED",
  paymentStatus: "PAID",
  totalAmount: 1250000n,
  items: [{
    id: "item-1",
    productTitle: "Phone case",
    variantTitle: "Black",
    quantity: 2,
    unitPrice: 500000n,
    lineTotal: 1000000n
  }]
};

test("invoice snapshot is deterministic and excludes customer personal details", () => {
  const snapshot = buildInvoiceSnapshot({ ...sample, mobile: "09120000000", address: "private" });
  assert.equal(snapshot.totalAmount, "1250000");
  assert.equal("status" in snapshot, false);
  assert.equal("paymentStatus" in snapshot, false);
  assert.equal(snapshot.items[0].lineTotal, "1000000");
  assert.equal(JSON.stringify(snapshot).includes("09120000000"), false);
  assert.equal(JSON.stringify(snapshot).includes("private"), false);
  assert.equal(hashInvoiceSnapshot(snapshot), hashInvoiceSnapshot(buildInvoiceSnapshot(sample)));
});

test("invoice tokens are opaque, URL-safe and stored as one-way hashes", () => {
  const token = (await import("../src/invoice-verification.js")).createInvoiceToken("s".repeat(48), "order-internal-id");
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(token, (await import("../src/invoice-verification.js")).createInvoiceToken("s".repeat(48), "order-internal-id"));
  assert.notEqual(token, (await import("../src/invoice-verification.js")).createInvoiceToken("t".repeat(48), "order-internal-id"));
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

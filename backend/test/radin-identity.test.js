import test from "node:test";
import assert from "node:assert/strict";
import { createSecureQrToken } from "../src/radin-identity.js";

test("creates a 256-bit URL-safe QR token", () => {
  const token = createSecureQrToken();
  assert.equal(token.length, 43);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
});

test("creates independent QR tokens", () => {
  const first = createSecureQrToken();
  const second = createSecureQrToken();
  assert.notEqual(first, second);
});

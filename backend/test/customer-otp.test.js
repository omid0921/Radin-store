import test from "node:test";
import assert from "node:assert/strict";
import { generateOtp, hashOtp, verifyOtp } from "../src/customer-otp.js";

process.env.OTP_HMAC_SECRET = "radin-test-secret-0123456789-abcdef";

test("OTP generation creates a six-digit numeric code", () => {
  const code = generateOtp();
  assert.match(code, /^[0-9]{6}$/);
});

test("OTP hash verifies only the correct code and identity", () => {
  const hash = hashOtp("09123456789", "LOGIN", "123456");
  assert.equal(verifyOtp("09123456789", "LOGIN", "123456", hash), true);
  assert.equal(verifyOtp("09123456789", "LOGIN", "654321", hash), false);
  assert.equal(verifyOtp("09123456780", "LOGIN", "123456", hash), false);
  assert.equal(verifyOtp("09123456789", "VERIFY_MOBILE", "123456", hash), false);
});

test("OTP hash rejects malformed codes", () => {
  assert.throws(() => hashOtp("09123456789", "LOGIN", "12345"));
  assert.throws(() => hashOtp("09123456789", "LOGIN", "1234567"));
  assert.equal(verifyOtp("09123456789", "LOGIN", "123456", "invalid"), false);
});

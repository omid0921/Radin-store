import test from "node:test";
import assert from "node:assert/strict";
import { getClientIp } from "../src/client-ip.js";

test("uses a valid Cloudflare client IP", () => {
  const req = {
    headers: { "cf-connecting-ip": "203.0.113.10" },
    socket: { remoteAddress: "10.0.0.1" }
  };

  assert.equal(getClientIp(req), "203.0.113.10");
});

test("ignores an invalid Cloudflare IP", () => {
  const req = {
    headers: { "cf-connecting-ip": "not-an-ip" },
    socket: { remoteAddress: "10.0.0.1" }
  };

  assert.equal(getClientIp(req), "unknown");
});

test("does not trust X-Forwarded-For", () => {
  const req = {
    headers: { "x-forwarded-for": "198.51.100.99" },
    socket: { remoteAddress: "10.0.0.1" }
  };

  assert.equal(getClientIp(req), "unknown");
});

test("returns unknown when no valid IP exists", () => {
  assert.equal(getClientIp({ headers: {}, socket: {} }), "unknown");
});

test("trims whitespace around a valid IPv4 address", () => {
  assert.equal(
    getClientIp({ headers: { "cf-connecting-ip": " 203.0.113.10 " } }),
    "203.0.113.10"
  );
});

test("accepts a valid IPv6 address", () => {
  assert.equal(
    getClientIp({ headers: { "cf-connecting-ip": "2001:db8::1" } }),
    "2001:db8::1"
  );
});

test("rejects a non-string Cloudflare header", () => {
  assert.equal(
    getClientIp({ headers: { "cf-connecting-ip": ["203.0.113.10"] } }),
    "unknown"
  );
});

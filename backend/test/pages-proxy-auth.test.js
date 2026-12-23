import test from "node:test";
import assert from "node:assert/strict";
import { isTrustedPagesProxyRequest } from "../src/pages-proxy-auth.js";

test("accepts only the configured Pages proxy secret", () => {
  assert.equal(isTrustedPagesProxyRequest({ "x-radin-pages-proxy-secret": "valid-secret" }, "valid-secret"), true);
  assert.equal(isTrustedPagesProxyRequest({ "x-radin-pages-proxy-secret": "wrong-secret" }, "valid-secret"), false);
  assert.equal(isTrustedPagesProxyRequest({}, "valid-secret"), false);
  assert.equal(isTrustedPagesProxyRequest({ "x-radin-pages-proxy-secret": "valid-secret" }, ""), false);
});

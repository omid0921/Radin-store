import test from "node:test";
import assert from "node:assert/strict";
import { createRateLimitMiddleware } from "../src/rate-limit.js";

function response() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

test("allows requests up to the configured limit and rejects the next request", () => {
  let now = 1_000;
  const middleware = createRateLimitMiddleware({
    getKey: req => req.ip,
    now: () => now
  })({ windowMs: 15 * 60 * 1000, max: 2, message: "limited" });

  for (let i = 0; i < 2; i += 1) {
    const res = response();
    let continued = false;
    middleware({ ip: "203.0.113.1" }, res, () => { continued = true; });
    assert.equal(continued, true);
    assert.equal(res.headers["RateLimit-Remaining"], String(1 - i));
  }

  const blocked = response();
  let continued = false;
  middleware({ ip: "203.0.113.1" }, blocked, () => { continued = true; });
  assert.equal(continued, false);
  assert.equal(blocked.statusCode, 429);
  assert.deepEqual(blocked.body, { message: "limited" });
});

test("keeps independent limits for different client keys", () => {
  const middleware = createRateLimitMiddleware({ getKey: req => req.ip })({
    windowMs: 60_000, max: 1, message: "limited"
  });
  const first = response();
  const second = response();
  middleware({ ip: "203.0.113.1" }, first, () => {});
  let secondContinued = false;
  middleware({ ip: "203.0.113.2" }, second, () => { secondContinued = true; });
  assert.equal(secondContinued, true);
});

test("resets a client bucket after its window expires", () => {
  let now = 1_000;
  const middleware = createRateLimitMiddleware({
    getKey: req => req.ip,
    now: () => now
  })({ windowMs: 1_000, max: 1, message: "limited" });
  middleware({ ip: "203.0.113.1" }, response(), () => {});
  const blocked = response();
  middleware({ ip: "203.0.113.1" }, blocked, () => {});
  assert.equal(blocked.statusCode, 429);

  now += 1_001;
  const fresh = response();
  let continued = false;
  middleware({ ip: "203.0.113.1" }, fresh, () => { continued = true; });
  assert.equal(continued, true);
});

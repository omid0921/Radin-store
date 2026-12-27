import test from "node:test";
import assert from "node:assert/strict";

test("SMS gateway obtains a token and sends a message without exposing credentials", async () => {
  const oldFetch = globalThis.fetch;
  const oldUsername = process.env.SMS_GATEWAY_USERNAME;
  const oldPassword = process.env.SMS_GATEWAY_PASSWORD;
  const oldBaseUrl = process.env.SMS_GATEWAY_BASE_URL;
  const calls = [];

  process.env.SMS_GATEWAY_USERNAME = "test-user";
  process.env.SMS_GATEWAY_PASSWORD = "test-password";
  process.env.SMS_GATEWAY_BASE_URL = "https://api.sms-gate.app";

  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });

    if (String(url).endsWith("/auth/token")) {
      return new Response(JSON.stringify({
        access_token: "test-access-token",
        refresh_token: "test-refresh-token",
        expires_at: new Date(Date.now() + 3600000).toISOString()
      }), { status: 200 });
    }

    if (String(url).endsWith("/messages")) {
      return new Response(JSON.stringify({ id: "test-message-id" }), { status: 202 });
    }

    throw new Error("Unexpected SMS gateway URL");
  };

  try {
    const { sendSms } = await import("../src/sms-gateway.js?test=initial");
    const result = await sendSms("+989123456789", "پیام آزمایشی رادین");

    assert.deepEqual(result, { id: "test-message-id" });
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/3rdparty\/v1\/auth\/token$/);
    assert.match(calls[1].url, /\/3rdparty\/v1\/messages$/);
    assert.match(calls[0].options.headers.Authorization, /^Basic /);
    assert.equal(calls[1].options.headers.Authorization, "Bearer test-access-token");

    const messageBody = JSON.parse(calls[1].options.body);
    assert.deepEqual(messageBody.phoneNumbers, ["+989123456789"]);
    assert.equal(messageBody.textMessage.text, "پیام آزمایشی رادین");
    assert.equal(messageBody.ttl, 1200);
    assert.equal(calls[1].options.headers.Authorization.includes("test-password"), false);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUsername === undefined) delete process.env.SMS_GATEWAY_USERNAME;
    else process.env.SMS_GATEWAY_USERNAME = oldUsername;
    if (oldPassword === undefined) delete process.env.SMS_GATEWAY_PASSWORD;
    else process.env.SMS_GATEWAY_PASSWORD = oldPassword;
    if (oldBaseUrl === undefined) delete process.env.SMS_GATEWAY_BASE_URL;
    else process.env.SMS_GATEWAY_BASE_URL = oldBaseUrl;
  }
});

test("SMS gateway rejects an invalid Iranian recipient before making a request", async () => {
  const oldFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    throw new Error("Fetch should not run");
  };

  try {
    const { sendSms } = await import("../src/sms-gateway.js?test=invalid");
    await assert.rejects(
      sendSms("0912345", "پیام آزمایشی"),
      /normalized Iranian mobile/
    );
    assert.equal(called, false);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test("SMS gateway surfaces safe provider rejection details without logging recipient numbers", async () => {
  const oldFetch = globalThis.fetch;
  const oldUsername = process.env.SMS_GATEWAY_USERNAME;
  const oldPassword = process.env.SMS_GATEWAY_PASSWORD;
  process.env.SMS_GATEWAY_USERNAME = "test-user";
  process.env.SMS_GATEWAY_PASSWORD = "test-password";

  globalThis.fetch = async url => {
    if (String(url).endsWith("/auth/token")) {
      return new Response(JSON.stringify({
        access_token: "test-access-token",
        refresh_token: "test-refresh-token",
        expires_at: new Date(Date.now() + 3600000).toISOString()
      }), { status: 200 });
    }
    return new Response(JSON.stringify({
      error: "QueueLimitExceeded",
      message: "too many pending messages for +989123456789"
    }), { status: 503 });
  };

  try {
    const { sendSms } = await import("../src/sms-gateway.js?test=provider-error");
    await assert.rejects(
      sendSms("+989123456789", "پیام آزمایشی"),
      error => {
        assert.match(error.message, /\\(503\\)/);
        assert.match(error.message, /QueueLimitExceeded/);
        assert.match(error.message, /\[mobile\]/);
        assert.doesNotMatch(error.message, /989123456789/);
        return true;
      }
    );
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUsername === undefined) delete process.env.SMS_GATEWAY_USERNAME;
    else process.env.SMS_GATEWAY_USERNAME = oldUsername;
    if (oldPassword === undefined) delete process.env.SMS_GATEWAY_PASSWORD;
    else process.env.SMS_GATEWAY_PASSWORD = oldPassword;
  }
});

test("SMS gateway refreshes an expired access token", async () => {
  const oldFetch = globalThis.fetch;
  const oldUsername = process.env.SMS_GATEWAY_USERNAME;
  const oldPassword = process.env.SMS_GATEWAY_PASSWORD;
  const oldBaseUrl = process.env.SMS_GATEWAY_BASE_URL;
  const calls = [];

  process.env.SMS_GATEWAY_USERNAME = "test-user";
  process.env.SMS_GATEWAY_PASSWORD = "test-password";
  process.env.SMS_GATEWAY_BASE_URL = "https://api.sms-gate.app";

  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });

    if (String(url).endsWith("/auth/token")) {
      return new Response(JSON.stringify({
        access_token: "old-access-token",
        refresh_token: "old-refresh-token",
        expires_at: new Date(Date.now() - 1000).toISOString()
      }), { status: 200 });
    }

    if (String(url).endsWith("/auth/token/refresh")) {
      assert.equal(options.headers.Authorization, "Bearer old-refresh-token");
      return new Response(JSON.stringify({
        access_token: "new-access-token",
        refresh_token: "new-refresh-token",
        expires_at: new Date(Date.now() + 3600000).toISOString()
      }), { status: 200 });
    }

    if (String(url).endsWith("/messages")) {
      if (options.headers.Authorization === "Bearer old-access-token") {
        return new Response(JSON.stringify({ error: "expired" }), { status: 401 });
      }
      assert.equal(options.headers.Authorization, "Bearer new-access-token");
      return new Response(JSON.stringify({ id: "refreshed-message" }), { status: 202 });
    }

    throw new Error("Unexpected SMS gateway URL");
  };

  try {
    const { sendSms } = await import("../src/sms-gateway.js?test=refresh");
    const result = await sendSms("+989123456789", "تست تمدید توکن");

    assert.deepEqual(result, { id: "refreshed-message" });
    assert.equal(calls.length, 4);
    assert.match(calls[2].url, /\/auth\/token\/refresh$/);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldUsername === undefined) delete process.env.SMS_GATEWAY_USERNAME;
    else process.env.SMS_GATEWAY_USERNAME = oldUsername;
    if (oldPassword === undefined) delete process.env.SMS_GATEWAY_PASSWORD;
    else process.env.SMS_GATEWAY_PASSWORD = oldPassword;
    if (oldBaseUrl === undefined) delete process.env.SMS_GATEWAY_BASE_URL;
    else process.env.SMS_GATEWAY_BASE_URL = oldBaseUrl;
  }
});

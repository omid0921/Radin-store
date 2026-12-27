const DEFAULT_BASE_URL = "https://api.sms-gate.app";
const TOKEN_TTL_SECONDS = 3600;
const REFRESH_SKEW_MS = 60_000;
const REQUEST_TIMEOUT_MS = 15_000;

let tokenState = null;
let tokenTask = null;

function gatewayConfig() {
  const username = process.env.SMS_GATEWAY_USERNAME;
  const password = process.env.SMS_GATEWAY_PASSWORD;
  const baseUrl = (process.env.SMS_GATEWAY_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");

  if (!username || !password) throw new Error("SMS gateway credentials are not configured");
  return { username, password, baseUrl };
}

function safeGatewayErrorDetail(body) {
  const detail = typeof body?.message === "string"
    ? body.message
    : typeof body?.error === "string"
      ? body.error
      : "";
  return detail
    .replace(/(?:\\+?98|0)9[0-9]{9}/g, "[mobile]")
    .replace(/\\s+/g, " ")
    .slice(0, 180);
}

async function readTokenResponse(response) {
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = safeGatewayErrorDetail(body);
    throw new Error(`SMS gateway authentication failed (${response.status})${detail ? `: ${detail}` : ""}`);
  }
  if (!body || typeof body.access_token !== "string" || typeof body.refresh_token !== "string") {
    throw new Error("SMS gateway returned an invalid token response");
  }
  const expiresAt = Date.parse(body.expires_at || "");
  if (!Number.isFinite(expiresAt)) throw new Error("SMS gateway returned an invalid token expiry");

  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt
  };
}

async function requestNewToken(config) {
  const basic = Buffer.from(`${config.username}:${config.password}`).toString("base64");
  const response = await fetch(`${config.baseUrl}/3rdparty/v1/auth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ ttl: TOKEN_TTL_SECONDS, scopes: ["messages:send"] }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  return readTokenResponse(response);
}

async function refreshToken(config, refreshTokenValue) {
  const response = await fetch(`${config.baseUrl}/3rdparty/v1/auth/token/refresh`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${refreshTokenValue}`,
      "Content-Type": "application/json"
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  return readTokenResponse(response);
}

async function getAccessToken(forceRefresh = false) {
  if (tokenTask) return tokenTask;

  tokenTask = (async () => {
    const config = gatewayConfig();

    if (!forceRefresh && tokenState && Date.now() < tokenState.expiresAt - REFRESH_SKEW_MS) {
      return tokenState.accessToken;
    }

    if (tokenState?.refreshToken) {
      try {
        tokenState = await refreshToken(config, tokenState.refreshToken);
        return tokenState.accessToken;
      } catch {
        // Re-authenticate if the refresh token has expired or is no longer valid.
      }
    }

    tokenState = await requestNewToken(config);
    return tokenState.accessToken;
  })();

  try {
    return await tokenTask;
  } finally {
    tokenTask = null;
  }
}

export async function sendSms(phoneNumber, message) {
  if (typeof phoneNumber !== "string" || !/^\+989[0-9]{9}$/.test(phoneNumber)) {
    throw new TypeError("SMS recipient must be a normalized Iranian mobile in +989xxxxxxxxx format");
  }
  if (typeof message !== "string" || !message.trim() || message.length > 1000) {
    throw new TypeError("SMS message must contain 1 to 1000 characters");
  }

  const { baseUrl } = gatewayConfig();

  async function send(accessToken) {
    return fetch(`${baseUrl}/3rdparty/v1/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        phoneNumbers: [phoneNumber],
        textMessage: { text: message.trim() },
        ttl: 20 * 60
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  }

  let response = await send(await getAccessToken());

  if (response.status === 401) {
    response = await send(await getAccessToken(true));
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = safeGatewayErrorDetail(body);
    throw new Error(`SMS gateway send failed (${response.status})${detail ? `: ${detail}` : ""}`);
  }

  const result = await response.json().catch(() => ({}));
  return { id: typeof result.id === "string" ? result.id : null };
}

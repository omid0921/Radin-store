import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const OTP_LENGTH = 6;

function getOtpSecret() {
  const secret = process.env.OTP_HMAC_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("OTP_HMAC_SECRET must contain at least 32 characters");
  }
  return secret;
}

export function generateOtp() {
  return String(randomInt(100000, 1000000));
}

export function hashOtp(mobile, purpose, code) {
  if (typeof mobile !== "string" || typeof purpose !== "string") {
    throw new TypeError("Invalid OTP identity");
  }
  if (typeof code !== "string" || !new RegExp(`^[0-9]{${OTP_LENGTH}}$`).test(code)) {
    throw new TypeError("OTP must contain exactly 6 digits");
  }

  return createHmac("sha256", getOtpSecret())
    .update(`${mobile}:${purpose}:${code}`)
    .digest("hex");
}

export function verifyOtp(mobile, purpose, code, storedHash) {
  if (typeof storedHash !== "string" || !/^[a-f0-9]{64}$/i.test(storedHash)) {
    return false;
  }

  let candidate;
  try {
    candidate = hashOtp(mobile, purpose, code);
  } catch {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(candidate, "hex"),
    Buffer.from(storedHash, "hex")
  );
}

export function generateCustomerSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function hashCustomerSessionToken(token) {
  if (typeof token !== "string" || token.length < 40) {
    throw new TypeError("Invalid customer session token");
  }
  return createHmac("sha256", getOtpSecret())
    .update(`customer-session:${token}`)
    .digest("hex");
}

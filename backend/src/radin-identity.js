import { randomBytes } from "node:crypto";

export function createSecureQrToken() {
  return randomBytes(32).toString("base64url");
}

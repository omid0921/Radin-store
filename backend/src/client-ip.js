import { isIP } from "node:net";

export function getClientIp(req) {
  const cfIp = req?.headers?.["cf-connecting-ip"];

  if (typeof cfIp === "string") {
    const candidate = cfIp.trim();

    if (isIP(candidate)) {
      return candidate;
    }
  }

  return "unknown";
}

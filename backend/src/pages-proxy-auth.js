export function isTrustedPagesProxyRequest(headers, secret) {
  const expected = String(secret || "").trim();
  const supplied = headers?.["x-radin-pages-proxy-secret"];
  return Boolean(expected && typeof supplied === "string" && supplied.length > 0 && supplied === expected);
}

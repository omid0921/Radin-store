export function normalizeIranMobile(value) {
  if (typeof value !== "string") return null;
  let mobile = value.trim()
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632));
  mobile = mobile.replace(/[\s\-()]/g, "");
  if (mobile.startsWith("+98")) mobile = "0" + mobile.slice(3);
  else if (mobile.startsWith("0098")) mobile = "0" + mobile.slice(4);
  return /^09[0-9]{9}$/.test(mobile) ? mobile : null;
}

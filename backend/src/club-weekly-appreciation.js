export function validateWeeklyAppreciation(input = {}) {
  if (input.type !== "WEEKLY_SPOTLIGHT") return true;
  const requiresConsent = input.requireConsent === true || input.status === "PUBLISHED";
  if (requiresConsent && input.consentConfirmed !== true) {
    throw Object.assign(new Error("برای معرفی هفتگی، تأیید رضایت انتشار نام نمایشی و مشارکت الزامی است."), { status: 403 });
  }
  const gift = String(input.giftDescription || "").trim();
  if (gift && input.status !== "ARCHIVED" && input.giftConfirmed !== true) {
    throw Object.assign(new Error("برای ثبت هدیه، تأیید موجودی واقعی و بودجه الزامی است."), { status: 400 });
  }
  return true;
}

export function extractWeeklyGiftDescription(body = "") {
  const match = String(body ?? "").match(/🎁\s*قدردانی رادین:\s*([^\r\n]+)/u);
  return match?.[1]?.trim() || "";
}

export function validateWeeklySpotlightTypeChange(currentType, nextType) {
  if (currentType === "WEEKLY_SPOTLIGHT" && nextType && nextType !== currentType) {
    throw Object.assign(new Error("نوع محتوای قهرمان هفته قابل تبدیل نیست؛ برای نوع محتوای دیگر، مطلب جداگانه بساز."), { status: 400 });
  }
  return true;
}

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

const WEEKLY_MODERATION_ACTIONS = new Set(["CREATED", "UPDATED", "PUBLISHED", "ARCHIVED"]);

export function buildWeeklyModerationAuditData(input = {}) {
  const contentId = String(input.contentId || "").trim();
  const staffId = String(input.staffId || "").trim();
  const action = String(input.action || "").trim();
  if (!contentId || !staffId || !WEEKLY_MODERATION_ACTIONS.has(action)) {
    throw Object.assign(new Error("اطلاعات سابقه تأیید هفتگی معتبر نیست."), { status: 400 });
  }
  return {
    contentId,
    staffId,
    action,
    consentConfirmed: input.consentConfirmed === true,
    giftConfirmed: input.giftConfirmed === true,
    giftDescription: String(input.giftDescription || "").trim() || null
  };
}

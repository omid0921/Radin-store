export function isClubMissionRule(rule) {
  return Boolean(
    rule &&
    typeof rule.key === "string" &&
    rule.key.startsWith("MISSION_") &&
    rule.enabled === true &&
    rule.requiresApproval === true &&
    Number.isSafeInteger(rule.points) &&
    rule.points > 0 &&
    ((Number.isSafeInteger(rule.dailyLimit) && rule.dailyLimit > 0) ||
      (Number.isSafeInteger(rule.maxPerCustomer) && rule.maxPerCustomer > 0))
  );
}

export function buildClubMissionEntryData({ customerId, rule, evidence, requestKey }) {
  if (!isClubMissionRule(rule)) {
    throw Object.assign(new Error("این ماموریت فعال یا دارای محدودیت معتبر نیست."), { status: 409 });
  }
  const note = String(evidence || "").trim();
  if (note.length < 10 || note.length > 1000) {
    throw Object.assign(new Error("شرح انجام ماموریت باید بین ۱۰ تا ۱۰۰۰ نویسه باشد."), { status: 400 });
  }
  if (typeof requestKey !== "string" || !/^[A-Za-z0-9_-]{12,100}$/.test(requestKey)) {
    throw Object.assign(new Error("شناسه درخواست ماموریت معتبر نیست."), { status: 400 });
  }
  return {
    customerId,
    type: "CREDIT",
    status: "PENDING",
    amount: rule.points,
    sourceType: "CLUB_MISSION",
    sourceId: rule.id,
    idempotencyKey: "club-mission:" + customerId + ":" + rule.id + ":" + requestKey,
    description: rule.title + " — " + note
  };
}

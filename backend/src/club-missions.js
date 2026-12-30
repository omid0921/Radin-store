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

export function getIranWeekStart(value = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError("Invalid mission date");
  const iranOffsetMs = 210 * 60 * 1000;
  const iranLocalDate = new Date(date.getTime() + iranOffsetMs);
  const localMidnight = Date.UTC(
    iranLocalDate.getUTCFullYear(),
    iranLocalDate.getUTCMonth(),
    iranLocalDate.getUTCDate()
  );
  const saturdayOffset = (new Date(localMidnight).getUTCDay() + 1) % 7;
  return new Date(localMidnight - saturdayOffset * 24 * 60 * 60 * 1000 - iranOffsetMs);
}

export function getClubMissionLimitState(rule, counts = {}) {
  const weekly = String(rule?.key || "").startsWith("MISSION_WEEKLY_");
  const periodCount = Number(weekly ? counts.submittedThisWeek || 0 : counts.submitted || 0);
  const periodLimit = rule?.maxPerCustomer == null ? null : Number(rule.maxPerCustomer);
  const submittedToday = Number(counts.submittedToday || 0);
  const dailyLimit = rule?.dailyLimit == null ? null : Number(rule.dailyLimit);
  return {
    period: weekly ? "WEEKLY" : "TOTAL",
    periodCount,
    periodLimit,
    submittedToday,
    dailyLimit,
    canSubmit:
      (periodLimit == null || periodCount < periodLimit) &&
      (dailyLimit == null || submittedToday < dailyLimit)
  };
}

export function getIranDayStart(value = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError("Invalid mission date");
  const iranOffsetMs = 210 * 60 * 1000;
  const iranLocalDate = new Date(date.getTime() + iranOffsetMs);
  const localMidnight = Date.UTC(
    iranLocalDate.getUTCFullYear(),
    iranLocalDate.getUTCMonth(),
    iranLocalDate.getUTCDate()
  );
  return new Date(localMidnight - iranOffsetMs);
}

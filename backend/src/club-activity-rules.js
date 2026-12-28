export const DEFAULT_CLUB_ACTIVITY_RULES = Object.freeze([
  Object.freeze({
    key: "DAILY_QUIZ_CORRECT",
    title: "پاسخ درست پرسش روزانه",
    description: "یک‌بار در روز برای پاسخ درست پرسش روزانه باشگاه.",
    points: 5,
    dailyLimit: 1
  }),
  Object.freeze({
    key: "CLUB_POLL_VOTE",
    title: "شرکت در نظرسنجی",
    description: "برای شرکت در نظرسنجی‌های فعال باشگاه.",
    points: 2,
    dailyLimit: 3
  }),
  Object.freeze({
    key: "CLUB_CONTEST_CORRECT",
    title: "پاسخ درست مسابقه",
    description: "برای پاسخ درست به مسابقه‌های رسمی باشگاه.",
    points: 10,
    dailyLimit: 1
  })
]);

export const AUTO_CLUB_ACTIVITY_RULE_KEYS = Object.freeze(
  DEFAULT_CLUB_ACTIVITY_RULES.map(rule => rule.key)
);

export async function ensureDefaultClubActivityRules(prisma) {
  const keys = AUTO_CLUB_ACTIVITY_RULE_KEYS;
  const existing = await prisma.clubPointRule.findMany({
    where: { key: { in: keys } },
    select: { key: true }
  });
  const existingKeys = new Set(existing.map(rule => rule.key));
  if (existingKeys.size === keys.length) return { created: 0, total: keys.length };

  const owner = await prisma.staff.findFirst({
    where: { role: "OWNER", isActive: true },
    orderBy: { createdAt: "asc" },
    select: { id: true }
  });
  if (!owner) return { created: 0, total: existingKeys.size, skipped: true };

  let created = 0;
  for (const rule of DEFAULT_CLUB_ACTIVITY_RULES) {
    if (existingKeys.has(rule.key)) continue;
    await prisma.clubPointRule.upsert({
      where: { key: rule.key },
      create: {
        ...rule,
        enabled: true,
        requiresApproval: false,
        maxPerCustomer: null,
        createdById: owner.id
      },
      update: {}
    });
    created++;
  }
  return { created, total: keys.length };
}

export function isAutoClubActivityRule(key) {
  return AUTO_CLUB_ACTIVITY_RULE_KEYS.includes(key);
}

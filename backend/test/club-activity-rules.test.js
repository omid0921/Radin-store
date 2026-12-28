import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CLUB_ACTIVITY_RULES,
  AUTO_CLUB_ACTIVITY_RULE_KEYS,
  ensureDefaultClubActivityRules,
  isAutoClubActivityRule
} from "../src/club-activity-rules.js";

test("قوانین پیش‌فرض امتیاز فعالیت باشگاه فعال و محدود هستند", () => {
  assert.deepEqual(DEFAULT_CLUB_ACTIVITY_RULES.map(rule => [rule.key, rule.points, rule.dailyLimit]), [
    ["DAILY_QUIZ_CORRECT", 5, 1],
    ["CLUB_POLL_VOTE", 2, 3],
    ["CLUB_CONTEST_CORRECT", 10, 1]
  ]);
  assert.equal(isAutoClubActivityRule("CLUB_POLL_VOTE"), true);
  assert.equal(isAutoClubActivityRule("CUSTOM_MANUAL_RULE"), false);
  assert.equal(AUTO_CLUB_ACTIVITY_RULE_KEYS.length, 3);
});

test("قوانین پیش‌فرض فقط یک‌بار ساخته می‌شوند و تنظیم موجود حفظ می‌شود", async () => {
  const rows = new Map([["CLUB_POLL_VOTE", { key: "CLUB_POLL_VOTE", enabled: false }]]);
  const upserts = [];
  const prisma = {
    clubPointRule: {
      findMany: async () => [...rows.values()],
      upsert: async args => {
        upserts.push(args);
        rows.set(args.where.key, args.create);
        return args.create;
      }
    },
    staff: { findFirst: async () => ({ id: "owner-1" }) }
  };
  const first = await ensureDefaultClubActivityRules(prisma);
  assert.equal(first.created, 2);
  assert.equal(upserts.length, 2);
  assert.equal(rows.get("CLUB_POLL_VOTE").enabled, false);
  const second = await ensureDefaultClubActivityRules(prisma);
  assert.equal(second.created, 0);
  assert.equal(upserts.length, 2);
});

test("در نبود مالک فعال، قانون بدون سازنده ساخته نمی‌شود", async () => {
  let upserts = 0;
  const prisma = {
    clubPointRule: {
      findMany: async () => [],
      upsert: async () => { upserts++; }
    },
    staff: { findFirst: async () => null }
  };
  const result = await ensureDefaultClubActivityRules(prisma);
  assert.equal(result.skipped, true);
  assert.equal(upserts, 0);
});

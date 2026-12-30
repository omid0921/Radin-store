import test from "node:test";
import assert from "node:assert/strict";
import { isClubMissionRule, buildClubMissionEntryData, getIranWeekStart, getIranDayStart, getClubMissionLimitState } from "../src/club-missions.js";

const rule = {
  id: "rule-1", key: "MISSION_FEEDBACK", title: "پیشنهاد سازنده",
  points: 10, enabled: true, requiresApproval: true,
  dailyLimit: 1, maxPerCustomer: null
};

test("only enabled, approval-based MISSION rules with a safe cap are customer missions", () => {
  assert.equal(isClubMissionRule(rule), true);
  assert.equal(isClubMissionRule({...rule, key:"CUSTOM_RULE"}), false);
  assert.equal(isClubMissionRule({...rule, enabled:false}), false);
  assert.equal(isClubMissionRule({...rule, requiresApproval:false}), false);
  assert.equal(isClubMissionRule({...rule, dailyLimit:null}), false);
});

test("mission submissions are pending and require evidence and a request key", () => {
  const entry = buildClubMissionEntryData({
    customerId:"customer-1", rule,
    evidence:"پیشنهاد من برای بهتر شدن باشگاه",
    requestKey:"request-key-123"
  });
  assert.equal(entry.status, "PENDING");
  assert.equal(entry.amount, 10);
  assert.equal(entry.sourceType, "CLUB_MISSION");
  assert.equal(entry.sourceId, "rule-1");
  assert.match(entry.idempotencyKey, /request-key-123$/);
  assert.throws(() => buildClubMissionEntryData({customerId:"customer-1",rule,evidence:"کوتاه",requestKey:"request-key-123"}), {status:400});
  assert.throws(() => buildClubMissionEntryData({customerId:"customer-1",rule,evidence:"شرح کافی برای ماموریت",requestKey:"x"}), {status:400});
});

test("weekly mission week starts Saturday at midnight in Iran time", () => {
  const beforeBoundary = getIranWeekStart(new Date("2026-12-25T20:29:00.000Z"));
  const afterBoundary = getIranWeekStart(new Date("2026-12-25T20:30:00.000Z"));
  const nextWeek = getIranWeekStart(new Date("2027-01-01T20:30:00.000Z"));
  assert.equal(beforeBoundary.toISOString(), "2026-12-18T20:30:00.000Z");
  assert.equal(afterBoundary.toISOString(), "2026-12-25T20:30:00.000Z");
  assert.equal(nextWeek.toISOString(), "2027-01-01T20:30:00.000Z");
});

test("weekly mission cap resets by week while regular mission cap remains lifetime", () => {
  const weekly = getClubMissionLimitState(
    {...rule, key:"MISSION_WEEKLY_IDEA", maxPerCustomer:2},
    {submitted:8, submittedThisWeek:1, submittedToday:0}
  );
  assert.equal(weekly.period, "WEEKLY");
  assert.equal(weekly.canSubmit, true);
  assert.equal(weekly.periodCount, 1);

  const weeklyFull = getClubMissionLimitState(
    {...rule, key:"MISSION_WEEKLY_IDEA", maxPerCustomer:2},
    {submitted:8, submittedThisWeek:2, submittedToday:0}
  );
  assert.equal(weeklyFull.canSubmit, false);

  const regular = getClubMissionLimitState(
    {...rule, key:"MISSION_IDEA", maxPerCustomer:2},
    {submitted:2, submittedThisWeek:0, submittedToday:0}
  );
  assert.equal(regular.period, "TOTAL");
  assert.equal(regular.canSubmit, false);
});

test("daily cap still applies to weekly missions", () => {
  const state = getClubMissionLimitState(
    {...rule, key:"MISSION_WEEKLY_IDEA", dailyLimit:1, maxPerCustomer:4},
    {submitted:2, submittedThisWeek:2, submittedToday:1}
  );
  assert.equal(state.canSubmit, false);
});

test("daily mission quota resets at midnight in Iran time", () => {
  const beforeMidnight = getIranDayStart(new Date("2026-12-26T20:29:00.000Z"));
  const afterMidnight = getIranDayStart(new Date("2026-12-26T20:30:00.000Z"));
  assert.equal(beforeMidnight.toISOString(), "2026-12-25T20:30:00.000Z");
  assert.equal(afterMidnight.toISOString(), "2026-12-26T20:30:00.000Z");
});

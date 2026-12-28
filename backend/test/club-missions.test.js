import test from "node:test";
import assert from "node:assert/strict";
import { isClubMissionRule, buildClubMissionEntryData } from "../src/club-missions.js";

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

import test from "node:test";
import assert from "node:assert/strict";
import { buildClubReferralAdminWhere, canRejectClubReferral } from "../src/club-referral-admin.js";

test("referral admin filters validate status and search inviter, invitee and code", () => {
  assert.deepEqual(buildClubReferralAdminWhere({ status: "PENDING", search: "  Radin  " }), {
    status: "PENDING",
    OR: [
      { referralCode: { contains: "Radin", mode: "insensitive" } },
      { inviter: { fullName: { contains: "Radin", mode: "insensitive" } } },
      { inviter: { mobile: { contains: "Radin", mode: "insensitive" } } },
      { invitee: { fullName: { contains: "Radin", mode: "insensitive" } } },
      { invitee: { mobile: { contains: "Radin", mode: "insensitive" } } }
    ]
  });
  assert.deepEqual(buildClubReferralAdminWhere({ status: "ALL", search: "" }), {});
  assert.throws(() => buildClubReferralAdminWhere({ status: "UNKNOWN" }), { status: 400 });
});

test("only pending referrals can be rejected without reversing earned credit", () => {
  assert.equal(canRejectClubReferral("PENDING"), true);
  for (const status of ["QUALIFIED", "REWARDED", "REJECTED", null]) {
    assert.equal(canRejectClubReferral(status), false);
  }
});

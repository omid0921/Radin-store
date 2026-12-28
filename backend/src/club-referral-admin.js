const REFERRAL_STATUSES = new Set(["PENDING", "QUALIFIED", "REWARDED", "REJECTED"]);

export function buildClubReferralAdminWhere({ status, search } = {}) {
  const where = {};
  if (status && status !== "ALL") {
    if (!REFERRAL_STATUSES.has(status)) {
      throw Object.assign(new Error("وضعیت معرفی معتبر نیست."), { status: 400 });
    }
    where.status = status;
  }
  const term = String(search || "").trim().slice(0, 120);
  if (term) {
    where.OR = [
      { referralCode: { contains: term, mode: "insensitive" } },
      { inviter: { fullName: { contains: term, mode: "insensitive" } } },
      { inviter: { mobile: { contains: term, mode: "insensitive" } } },
      { invitee: { fullName: { contains: term, mode: "insensitive" } } },
      { invitee: { mobile: { contains: term, mode: "insensitive" } } }
    ];
  }
  return where;
}

export function canRejectClubReferral(status) {
  return status === "PENDING";
}

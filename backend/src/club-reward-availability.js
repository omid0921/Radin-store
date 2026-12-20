export function validateClubRewardWindow({ availableFrom = null, availableUntil = null } = {}) {
  const from = availableFrom == null ? null : new Date(availableFrom);
  const until = availableUntil == null ? null : new Date(availableUntil);
  if (from && Number.isNaN(from.getTime())) throw new Error("زمان شروع هدیه معتبر نیست.");
  if (until && Number.isNaN(until.getTime())) throw new Error("زمان پایان هدیه معتبر نیست.");
  if (from && until && until <= from) throw new Error("زمان پایان باید بعد از زمان شروع باشد.");
  return { availableFrom: from, availableUntil: until };
}

export function isClubRewardAvailable(reward, now = new Date()) {
  if (!reward?.isActive || Number(reward.stockQuantity) <= 0) return false;
  const time = new Date(now).getTime();
  if (!Number.isFinite(time)) throw new Error("زمان بررسی هدیه معتبر نیست.");
  const from = reward.availableFrom == null ? null : new Date(reward.availableFrom).getTime();
  const until = reward.availableUntil == null ? null : new Date(reward.availableUntil).getTime();
  if (from != null && (!Number.isFinite(from) || time < from)) return false;
  if (until != null && (!Number.isFinite(until) || time >= until)) return false;
  return true;
}

export function summarizePollVotes(options = [], votes = []) {
  if (!Array.isArray(options)) throw new Error("گزینه‌های نظرسنجی نامعتبر است.");
  const counts = options.map(() => 0);
  for (const vote of votes) {
    const index = Number(vote.optionIndex);
    if (Number.isInteger(index) && index >= 0 && index < counts.length) counts[index]++;
  }
  const total = counts.reduce((a,b)=>a+b,0);
  return {
    total,
    results: options.map((label,index)=>({
      label,
      votes: counts[index],
      percent: total ? Math.round(counts[index] * 100 / total) : 0
    }))
  };
}

export function validatePollOptions(options) {
  return Array.isArray(options) &&
    options.length >= 2 &&
    options.length <= 8 &&
    options.every(x => typeof x === "string" && x.trim().length >= 1 && x.trim().length <= 120);
}

export function summarizePollVoteGroups(options = [], groups = []) {
  if (!Array.isArray(options)) throw new Error("گزینه‌های نظرسنجی نامعتبر است.");
  const counts = options.map(() => 0);
  for (const group of groups) {
    const index = Number(group.optionIndex);
    const count = Number(group._count?._all ?? group.count ?? 0);
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new Error("تعداد رأی‌های نظرسنجی نامعتبر است.");
    }
    if (Number.isInteger(index) && index >= 0 && index < counts.length) counts[index] += count;
  }
  const total = counts.reduce((sum, value) => sum + value, 0);
  return {
    total,
    results: options.map((label, index) => ({
      label,
      votes: counts[index],
      percent: total ? Math.round(counts[index] * 100 / total) : 0
    }))
  };
}

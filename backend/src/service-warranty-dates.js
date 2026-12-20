export function addCalendarMonthsClamped(date, months) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new TypeError("date must be a valid Date");
  }
  if (!Number.isSafeInteger(months) || months < 0) {
    throw new RangeError("months must be a non-negative safe integer");
  }

  const year = date.getFullYear();
  const month = date.getMonth() + months;
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = month % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const day = Math.min(date.getDate(), lastDay);

  const result = new Date(date);
  result.setFullYear(targetYear, targetMonth, day);
  return result;
}

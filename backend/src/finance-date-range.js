// Parse strict ISO calendar dates as Asia/Tehran business-day boundaries for reports.
// Returns null when omitted and undefined when supplied but invalid.
export function parseIsoDateBoundary(value, { exclusiveEnd = false } = {}) {
  if (value === undefined || value === null || value === "") return null;
  const raw = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;

  const calendarDate = new Date(raw + "T00:00:00.000Z");
  if (Number.isNaN(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== raw) {
    return undefined;
  }
  // Radin reports use the Asia/Tehran business calendar, not the server/browser UTC day.
  const date = new Date(raw + "T00:00:00.000+03:30");
  if (Number.isNaN(date.getTime())) return undefined;
  if (exclusiveEnd) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}


// Parse a complete optional date range using inclusive calendar days.
// Returns undefined for malformed or reversed/empty ranges.
export function parseIsoDateRange(fromValue, toValue) {
  const from = parseIsoDateBoundary(fromValue);
  const toExclusive = parseIsoDateBoundary(toValue, { exclusiveEnd: true });

  if (from === undefined || toExclusive === undefined) return undefined;
  if (from && toExclusive && from >= toExclusive) return undefined;

  return { from, toExclusive };
}

import test from "node:test";
import assert from "node:assert/strict";
import { parseIsoDateBoundary } from "../src/finance-date-range.js";

test("تاریخ شروع را به نیمه‌شب تقویم کاری تهران تبدیل می‌کند", () => {
  assert.equal(
    parseIsoDateBoundary("2026-12-28").toISOString(),
    "2026-12-27T20:30:00.000Z"
  );
});

test("پایان بازه را به ابتدای روز بعد و به‌صورت exclusive می‌سازد", () => {
  assert.equal(
    parseIsoDateBoundary("2026-12-28", { exclusiveEnd: true }).toISOString(),
    "2026-12-28T20:30:00.000Z"
  );
});

test("تاریخ‌های تقویمی ناممکن را رد می‌کند", () => {
  assert.equal(parseIsoDateBoundary("2026-02-31"), undefined);
  assert.equal(parseIsoDateBoundary("2026-13-01"), undefined);
  assert.equal(parseIsoDateBoundary("28-12-2026"), undefined);
});

test("ورودی خالی را به معنی مرز نامحدود می‌گیرد", () => {
  assert.equal(parseIsoDateBoundary(undefined), null);
  assert.equal(parseIsoDateBoundary(""), null);
});


test("بازه کامل را با روزهای تقویمی شامل ابتدا و انتها می‌سازد", async () => {
  const { parseIsoDateRange } = await import("../src/finance-date-range.js");
  const range = parseIsoDateRange("2026-12-01", "2026-12-28");
  assert.equal(range.from.toISOString(), "2026-11-30T20:30:00.000Z");
  assert.equal(range.toExclusive.toISOString(), "2026-12-28T20:30:00.000Z");
});

test("بازه‌های معکوس، هم‌روز و تاریخ نامعتبر را رد می‌کند", async () => {
  const { parseIsoDateRange } = await import("../src/finance-date-range.js");
  assert.equal(parseIsoDateRange("2026-12-29", "2026-12-28"), undefined);
  const sameDay = parseIsoDateRange("2026-12-28", "2026-12-28");
  assert.equal(sameDay.from.toISOString(), "2026-12-27T20:30:00.000Z");
  assert.equal(sameDay.toExclusive.toISOString(), "2026-12-28T20:30:00.000Z");
  assert.equal(parseIsoDateRange("2026-02-31", "2026-03-01"), undefined);
});

test("بازه یک‌طرفه و بدون محدودیت را حفظ می‌کند", async () => {
  const { parseIsoDateRange } = await import("../src/finance-date-range.js");
  assert.deepEqual(parseIsoDateRange("2026-12-01", ""), {
    from: new Date("2026-11-30T20:30:00.000Z"),
    toExclusive: null
  });
  assert.deepEqual(parseIsoDateRange("", "2026-12-28"), {
    from: null,
    toExclusive: new Date("2026-12-28T20:30:00.000Z")
  });
  assert.deepEqual(parseIsoDateRange("", ""), { from: null, toExclusive: null });
});


test("مرزهای گزارش دقیقاً با روز تقویمی تهران منطبق هستند", () => {
  const format = date => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(date);
    const part = type => parts.find(item => item.type === type).value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  const start = parseIsoDateBoundary("2026-12-28");
  const end = parseIsoDateBoundary("2026-12-28", { exclusiveEnd: true });
  assert.equal(format(start), "2026-12-28");
  assert.equal(format(end), "2026-12-29");
});

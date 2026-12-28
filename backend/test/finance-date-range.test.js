import test from "node:test";
import assert from "node:assert/strict";
import { parseIsoDateBoundary } from "../src/finance-date-range.js";

test("تاریخ شروع را به نیمه‌شب UTC تبدیل می‌کند", () => {
  assert.equal(
    parseIsoDateBoundary("2026-12-28").toISOString(),
    "2026-12-28T00:00:00.000Z"
  );
});

test("پایان بازه را به ابتدای روز بعد و به‌صورت exclusive می‌سازد", () => {
  assert.equal(
    parseIsoDateBoundary("2026-12-28", { exclusiveEnd: true }).toISOString(),
    "2026-12-29T00:00:00.000Z"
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

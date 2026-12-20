import test from "node:test";
import assert from "node:assert/strict";
import { addCalendarMonthsClamped } from "../src/service-warranty-dates.js";

test("ماه کوتاه: روز 31 به آخر فوریه محدود می‌شود", () => {
  const result = addCalendarMonthsClamped(new Date(2025, 0, 31), 1);
  assert.equal(result.getFullYear(), 2025);
  assert.equal(result.getMonth(), 1);
  assert.equal(result.getDate(), 28);
});

test("سال کبیسه: فوریه 29 حفظ می‌شود", () => {
  const result = addCalendarMonthsClamped(new Date(2024, 0, 31), 1);
  assert.equal(result.getDate(), 29);
});

test("ماه‌های بلند: روز معتبر حفظ می‌شود", () => {
  const result = addCalendarMonthsClamped(new Date(2025, 0, 30), 1);
  assert.equal(result.getMonth(), 1);
  assert.equal(result.getDate(), 28);
});

test("افزودن چند ماه و عبور از سال", () => {
  const result = addCalendarMonthsClamped(new Date(2025, 10, 30), 3);
  assert.equal(result.getFullYear(), 2026);
  assert.equal(result.getMonth(), 1);
  assert.equal(result.getDate(), 28);
});

test("ورودی نامعتبر رد می‌شود", () => {
  assert.throws(() => addCalendarMonthsClamped(new Date(), -1), RangeError);
});

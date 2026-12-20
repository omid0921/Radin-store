
import test from "node:test";
import assert from "node:assert/strict";
import { dailyClubContent, clubContentDayRange } from "../src/club-content-bank.js";

test("محتوای روزانه در یک روز ثابت و بین روزها قابل تغییر است", () => {
  const a = dailyClubContent(new Date("2026-12-19T01:00:00Z"));
  const b = dailyClubContent(new Date("2026-12-19T20:00:00Z"));
  const c = dailyClubContent(new Date("2026-12-20T01:00:00Z"));
  assert.deepEqual(a, b);
  assert.notEqual(a.title, c.title);
});

test("بانک محتوا عنوان و متن معتبر دارد", () => {
  for (let i = 0; i < 30; i++) {
    const item = dailyClubContent(new Date(Date.UTC(2026, 0, i + 1)));
    assert.ok(item.title.length >= 10);
    assert.ok(item.body.length >= 80);
    assert.equal(item.type, "AUTO_TIP");
  }
});

test("بازه روزانه از نیمه‌شب UTC تا نیمه‌شب روز بعد است", () => {
  const range = clubContentDayRange(new Date("2026-12-19T14:30:00Z"));
  assert.equal(range.gte.toISOString(), "2026-12-19T00:00:00.000Z");
  assert.equal(range.lt.toISOString(), "2026-12-20T00:00:00.000Z");
});

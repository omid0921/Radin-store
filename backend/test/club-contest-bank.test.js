
import test from "node:test";
import assert from "node:assert/strict";
import {
  chooseClubContest,
  buildClubContest,
  validateClubContestBank
} from "../src/club-contest-bank.js";

test("بانک مسابقه شامل سؤال‌ها و گزینه‌های معتبر است", () => {
  assert.equal(validateClubContestBank(), true);
});

test("پاسخ صحیح سؤال‌ها در موقعیت‌های مختلف قرار دارد", () => {
  const indexes = new Set();
  for (let day = 0; day < 20; day++) {
    const item = chooseClubContest([], new Date(Date.UTC(2026, 0, day + 1)));
    indexes.add(item.correctOptionIndex);
  }
  assert.ok(indexes.size > 1);
});

test("مسابقه اخیر دوباره انتخاب نمی‌شود", () => {
  const date = new Date("2026-12-19T10:00:00Z");
  const first = chooseClubContest([], date);
  const next = chooseClubContest([first.title], date);
  assert.ok(next);
  assert.notEqual(first.title, next.title);
});

test("پاسخ صحیح برای بررسی سمت سرور نگهداری می‌شود", () => {
  const data = buildClubContest(chooseClubContest([], new Date()));
  assert.equal(data.status, "DRAFT");
  assert.ok(Number.isInteger(data.correctOptionIndex));
  assert.ok(data.correctOptionIndex < data.options.length);
});

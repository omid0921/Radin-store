
import test from "node:test";
import assert from "node:assert/strict";
import { chooseClubPoll, buildClubPoll } from "../src/club-poll-bank.js";

test("بانک نظرسنجی گزینه‌های معتبر دارد", () => {
  const poll = chooseClubPoll([], new Date("2026-12-19T10:00:00Z"));
  assert.ok(poll.title.length > 5);
  assert.ok(poll.options.length >= 2 && poll.options.length <= 8);
});

test("نظرسنجی تکراری اخیر انتخاب نمی‌شود", () => {
  const date = new Date("2026-12-19T10:00:00Z");
  const first = chooseClubPoll([], date);
  const next = chooseClubPoll([first.title], date);
  assert.ok(next);
  assert.notEqual(next.title, first.title);
});

test("ساختار نظرسنجی برای ثبت در پایگاه داده معتبر است", () => {
  const data = buildClubPoll(chooseClubPoll([], new Date()));
  assert.equal(data.status, "DRAFT");
  assert.ok(Array.isArray(data.options));
});

import test from "node:test";
import assert from "node:assert/strict";
import { CLUB_DAILY_QUESTIONS, getDailyClubQuiz } from "../src/club-quiz.js";

test("بانک مسابقه روزانه سؤال و پاسخ معتبر دارد", () => {
  assert.ok(CLUB_DAILY_QUESTIONS.length > 0);
  for (const q of CLUB_DAILY_QUESTIONS) {
    assert.ok(q.q && q.e);
    assert.ok(q.a >= 0 && q.a < q.o.length);
  }
});

test("یک تاریخ ثابت همیشه سؤال یکسان می‌دهد", () => {
  const date = new Date("2026-12-19T12:00:00.000Z");
  assert.deepEqual(getDailyClubQuiz(date), getDailyClubQuiz(date));
});

test("سؤال روزانه در بازه بانک سؤال باقی می‌ماند", () => {
  const daily = getDailyClubQuiz(new Date("2026-12-19T12:00:00.000Z"));
  assert.ok(daily.index >= 0 && daily.index < CLUB_DAILY_QUESTIONS.length);
  assert.equal(daily.question, CLUB_DAILY_QUESTIONS[daily.index]);
});

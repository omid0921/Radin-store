import test from "node:test";
import assert from "node:assert/strict";
import { validateContestOptions, validateContestInput, summarizeContest } from "../src/club-contests.js";

test("گزینه‌های مسابقه اعتبارسنجی می‌شوند", () => {
  assert.deepEqual(validateContestOptions(["الف", "ب"]), ["الف", "ب"]);
  assert.throws(() => validateContestOptions(["الف"]));
  assert.throws(() => validateContestOptions(["الف", "الف"]));
});

test("سؤال و گزینه صحیح معتبر بررسی می‌شود", () => {
  const item = validateContestInput({
    title: "مسابقه فناوری",
    question: "کدام گزینه درست است؟",
    options: ["گزینه اول", "گزینه دوم"],
    correctOptionIndex: 1
  });
  assert.equal(item.correctOptionIndex, 1);
  assert.throws(() => validateContestInput({
    title: "مسابقه",
    question: "سؤال معتبر",
    options: ["الف", "ب"],
    correctOptionIndex: 4
  }));
});

test("آمار پاسخ‌های مسابقه درست محاسبه می‌شود", () => {
  assert.deepEqual(summarizeContest([
    { isCorrect: true }, { isCorrect: false }, { isCorrect: true }
  ]), { total: 3, correct: 2, incorrect: 1, accuracy: 67 });
});

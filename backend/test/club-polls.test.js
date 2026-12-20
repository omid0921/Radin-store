import test from "node:test";
import assert from "node:assert/strict";
import { summarizePollVotes, validatePollOptions } from "../src/club-polls.js";

test("نتیجه نظرسنجی و درصد رأی‌ها درست محاسبه می‌شود", () => {
  const result = summarizePollVotes(["الف","ب","ج"], [
    {optionIndex:0},{optionIndex:0},{optionIndex:1}
  ]);
  assert.equal(result.total,3);
  assert.deepEqual(result.results.map(x=>x.votes),[2,1,0]);
  assert.deepEqual(result.results.map(x=>x.percent),[67,33,0]);
});

test("نظرسنجی بدون رأی درصد صفر دارد", () => {
  const result = summarizePollVotes(["الف","ب"],[]);
  assert.equal(result.total,0);
  assert.deepEqual(result.results.map(x=>x.percent),[0,0]);
});

test("گزینه‌های نامعتبر یا کمتر از دو گزینه رد می‌شوند", () => {
  assert.equal(validatePollOptions(["الف"]),false);
  assert.equal(validatePollOptions(["الف","ب"]),true);
  assert.equal(validatePollOptions(["الف",""]),false);
  assert.equal(validatePollOptions(Array(9).fill("گزینه")),false);
});

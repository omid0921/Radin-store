import test from "node:test";
import assert from "node:assert/strict";
import { parseClubNewsTranslationOutput } from "../src/club-news-translation.js";

test("خروجی JSON ترجمه با قالب کد و فقط شناسه‌های درخواستی پذیرفته می‌شود", () => {
  const result = parseClubNewsTranslationOutput(
    '```json\n{"items":[{"id":"a","translatedTitle":"عنوان فارسی خبر","translatedSummary":"خلاصه فارسی و دقیق خبر","translatedBody":"متن فارسی بازنویسی‌شده و دقیق خبر با توضیح کافی."},{"id":"extra","translatedTitle":"عنوان فارسی","translatedSummary":"خلاصه فارسی","translatedBody":"متن فارسی کافی و کامل."}]}\n```',
    ["a"]
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "a");
});

test("ترجمه ناقص یا فاقد متن فارسی منتشرشدنی نیست", () => {
  const result = parseClubNewsTranslationOutput({
    items: [
      { id:"a", translatedTitle:"English title", translatedSummary:"خلاصه فارسی کافی", translatedBody:"متن فارسی کافی برای خبر" },
      { id:"b", translatedTitle:"عنوان فارسی", translatedSummary:"کوتاه", translatedBody:"متن فارسی کافی برای خبر" },
      { id:"c", translatedTitle:"عنوان فارسی خبر", translatedSummary:"خلاصه فارسی مناسب خبر", translatedBody:"متن فارسی بازنویسی‌شده و دقیق خبر با توضیح کافی." }
    ]
  }, ["a","b","c"]);
  assert.deepEqual(result.map(item => item.id), ["c"]);
});

test("پاسخ بدون JSON یا فهرست ترجمه‌ها رد می‌شود", () => {
  assert.throws(() => parseClubNewsTranslationOutput("ترجمه آماده است", ["a"]));
  assert.throws(() => parseClubNewsTranslationOutput('{"data":[]}', ["a"]));
});

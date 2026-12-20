
import test from "node:test";
import assert from "node:assert/strict";
import {
  validateProductReviewInput,
  summarizeProductReviews
} from "../src/product-reviews.js";

test("نظر معتبر پذیرفته می‌شود", () => {
  const result = validateProductReviewInput({
    rating: 5, title: "کیفیت عالی", body: "از خرید این محصول راضی هستم.",
    orderItemId: "item-1"
  });
  assert.equal(result.rating, 5);
  assert.equal(result.orderItemId, "item-1");
});

test("امتیاز خارج از محدوده رد می‌شود", () => {
  assert.throws(() => validateProductReviewInput({
    rating: 6, title: "عنوان مناسب", body: "متن نظر به اندازه کافی طولانی است.",
    orderItemId: "item-1"
  }));
});

test("عنوان و متن کوتاه رد می‌شوند", () => {
  assert.throws(() => validateProductReviewInput({
    rating: 4, title: "نه", body: "کوتاه",
    orderItemId: "item-1"
  }));
});

test("نظر بدون قلم سفارش رد می‌شود", () => {
  assert.throws(() => validateProductReviewInput({
    rating: 4, title: "عنوان مناسب", body: "متن نظر به اندازه کافی طولانی است."
  }));
});

test("میانگین امتیازها درست محاسبه می‌شود", () => {
  assert.deepEqual(summarizeProductReviews([
    { rating: 5 }, { rating: 4 }, { rating: 3 }
  ]), { total: 3, average: 4 });
});

test("فهرست خالی میانگین صفر دارد", () => {
  assert.deepEqual(summarizeProductReviews([]), { total: 0, average: 0 });
});

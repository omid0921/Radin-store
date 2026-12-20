import test from "node:test";
import assert from "node:assert/strict";
import { isClubRewardAvailable, validateClubRewardWindow } from "../src/club-reward-availability.js";

test("هدیه بدون محدودیت زمانی در بازه فعال و دارای موجودی قابل دریافت است", () => {
  assert.equal(isClubRewardAvailable({ isActive:true, stockQuantity:2 }), true);
});
test("هدیه پیش از زمان شروع قابل درخواست نیست", () => {
  assert.equal(isClubRewardAvailable({
    isActive:true, stockQuantity:2, availableFrom:"2026-12-20T00:00:00Z"
  }, "2026-12-19T23:59:59Z"), false);
});
test("لحظه شروع مجاز و لحظه پایان غیرمجاز است", () => {
  const reward = { isActive:true, stockQuantity:1,
    availableFrom:"2026-12-19T10:00:00Z", availableUntil:"2026-12-19T11:00:00Z" };
  assert.equal(isClubRewardAvailable(reward, "2026-12-19T10:00:00Z"), true);
  assert.equal(isClubRewardAvailable(reward, "2026-12-19T11:00:00Z"), false);
});
test("هدیه غیرفعال یا بدون موجودی هرگز قابل دریافت نیست", () => {
  assert.equal(isClubRewardAvailable({ isActive:false, stockQuantity:2 }), false);
  assert.equal(isClubRewardAvailable({ isActive:true, stockQuantity:0 }), false);
});
test("بازه زمانی معتبر ذخیره می‌شود", () => {
  const result = validateClubRewardWindow({
    availableFrom:"2026-12-19T10:00:00Z", availableUntil:"2026-12-20T10:00:00Z"
  });
  assert.equal(result.availableFrom.toISOString(), "2026-12-19T10:00:00.000Z");
});
test("زمان پایان قبل یا برابر شروع و تاریخ نامعتبر رد می‌شود", () => {
  assert.throws(() => validateClubRewardWindow({
    availableFrom:"2026-12-20T10:00:00Z", availableUntil:"2026-12-19T10:00:00Z"
  }));
  assert.throws(() => validateClubRewardWindow({ availableFrom:"not-a-date" }));
});

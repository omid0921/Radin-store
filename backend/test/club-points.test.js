import test from "node:test";
import assert from "node:assert/strict";
import {
  summarizeClubPoints,
  validateClubReward,
  canRequestClubReward
} from "../src/club-points.js";

test("محاسبه امتیاز کسب‌شده، مصرف‌شده و رزروشده", () => {
  const result = summarizeClubPoints([
    { type: "CREDIT", status: "POSTED", amount: 20 },
    { type: "CREDIT", status: "POSTED", amount: 10 },
    { type: "RESERVE", status: "POSTED", amount: 5 },
    { type: "DEBIT", status: "POSTED", amount: 3 },
    { type: "CREDIT", status: "PENDING", amount: 100 }
  ]);
  assert.deepEqual(result, {
    earned: 30, spent: 3, reserved: 5, available: 22
  });
});

test("آزادسازی رزرو، امتیاز قابل استفاده را برمی‌گرداند", () => {
  const result = summarizeClubPoints([
    { type: "CREDIT", status: "POSTED", amount: 20 },
    { type: "RESERVE", status: "POSTED", amount: 8 },
    { type: "RELEASE", status: "POSTED", amount: 8 }
  ]);
  assert.equal(result.available, 20);
  assert.equal(result.reserved, 0);
});

test("جایزه با امتیاز و موجودی نامعتبر رد می‌شود", () => {
  assert.throws(() => validateClubReward({
    pointsCost: 0, stockQuantity: 2
  }));
  assert.throws(() => validateClubReward({
    pointsCost: 5, stockQuantity: -1
  }));
});

test("درخواست هدیه بدون خرید و با امتیاز کافی مجاز است", () => {
  const result = canRequestClubReward({
    entries: [{ type: "CREDIT", status: "POSTED", amount: 20 }],
    pointsCost: 10,
    stockQuantity: 2,
    isActive: true
  });
  assert.equal(result.ok, true);
  assert.equal(result.remaining, 10);
});

test("جایزه غیرفعال یا امتیاز ناکافی رد می‌شود", () => {
  const entries = [{ type: "CREDIT", status: "POSTED", amount: 4 }];
  assert.equal(canRequestClubReward({
    entries, pointsCost: 3, stockQuantity: 1, isActive: false
  }).ok, false);
  assert.equal(canRequestClubReward({
    entries, pointsCost: 5, stockQuantity: 1, isActive: true
  }).ok, false);
});

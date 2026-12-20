import test from "node:test";
import assert from "node:assert/strict";
import { isFreshClubNewsDate } from "../src/club-rss.js";

const now = "2026-12-19T12:00:00.000Z";

test("خبر تازه پذیرفته می‌شود", () => {
  assert.equal(isFreshClubNewsDate("2026-12-18T12:00:00Z", { now }), true);
});

test("خبر قدیمی‌تر از ۱۴ روز رد می‌شود", () => {
  assert.equal(isFreshClubNewsDate("2026-12-01T12:00:00Z", { now }), false);
});

test("خبر بدون تاریخ یا با تاریخ نامعتبر رد می‌شود", () => {
  assert.equal(isFreshClubNewsDate(null, { now }), false);
  assert.equal(isFreshClubNewsDate("not-a-date", { now }), false);
});

test("تاریخ آینده تا ۲۴ ساعت پذیرفته می‌شود", () => {
  assert.equal(isFreshClubNewsDate("2026-12-20T11:00:00Z", { now }), true);
});

test("تاریخ بیش از ۲۴ ساعت در آینده رد می‌شود", () => {
  assert.equal(isFreshClubNewsDate("2026-12-21T12:00:00Z", { now }), false);
});

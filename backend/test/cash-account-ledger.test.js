import test from "node:test";
import assert from "node:assert/strict";
import { nextCashChartCode } from "../src/cash-account-ledger.js";

test("کد معین صندوق از حساب مادر ساخته می‌شود", () => {
  assert.equal(nextCashChartCode("1010", []), "10100001");
});

test("کد تکراری رد و شماره بعدی انتخاب می‌شود", () => {
  assert.equal(
    nextCashChartCode("1020", ["10200001", "10200002"]),
    "10200003"
  );
});

test("کدهای موجود نامرتب هم درست مدیریت می‌شوند", () => {
  assert.equal(
    nextCashChartCode("1010", ["10100003", "10100001"]),
    "10100002"
  );
});

test("برای صندوق و بانک پیشوند جداگانه حفظ می‌شود", () => {
  assert.equal(nextCashChartCode("1020", []), "10200001");
});

import test from "node:test";
import assert from "node:assert/strict";
import { nextCashChartCode, syncCashAccountChartName } from "../src/cash-account-ledger.js";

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


test("تغییر نام صندوق، نام حساب معین دفتر کل را هم هماهنگ می‌کند", async () => {
  const calls = [];
  const tx = {
    chartAccount: {
      async update(input) { calls.push(input); return input; }
    }
  };
  const account = { id: "cash-1", chartAccountId: "chart-1", name: "صندوق فروشگاه" };
  assert.equal(await syncCashAccountChartName(tx, account), account);
  assert.deepEqual(calls, [{
    where: { id: "chart-1" },
    data: { name: "صندوق فروشگاه" }
  }]);
});

test("حساب نقدی بدون اتصال به کدینگ نیاز به همگام‌سازی ندارد", async () => {
  let called = false;
  const tx = { chartAccount: { async update() { called = true; } } };
  const account = { id: "cash-2", chartAccountId: null, name: "صندوق دوم" };
  assert.equal(await syncCashAccountChartName(tx, account), account);
  assert.equal(called, false);
});

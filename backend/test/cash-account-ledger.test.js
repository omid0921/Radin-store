import test from "node:test";
import assert from "node:assert/strict";
import { linkedCashChartId, nextCashChartCode, resolveCashAccountForType, syncCashAccountChartName } from "../src/cash-account-ledger.js";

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

test("شناسه حساب معین متصل به صندوق را برای ثبت اسناد برمی‌گرداند", async () => {
  const tx = {
    chartAccount: {
      async upsert({ where }) { return { id: `chart-${where.code}`, code: where.code }; },
      async findUnique({ where }) {
        return where.code === "1010" ? { id: "chart-1010" } : null;
      }
    },
    cashAccount: {
      async findUnique() {
        return {
          id: "cash-1",
          type: "CASH",
          chartAccountId: "chart-cash-1",
          chartAccount: {
            id: "chart-cash-1",
            type: "ASSET",
            normalBalance: "DEBIT",
            parentId: "chart-1010"
          }
        };
      }
    }
  };
  assert.equal(await linkedCashChartId(tx, "cash-1"), "chart-cash-1");
});


test("اتصال موجود با ماهیت بستانکار برای صندوق یا بانک رد می‌شود", async () => {
  const tx = {
    chartAccount: {
      async upsert({ where }) { return { id: `chart-${where.code}`, code: where.code }; },
      async findUnique({ where }) {
        return where.code === "1010" ? { id: "chart-1010" } : null;
      }
    },
    cashAccount: {
      async findUnique() {
        return {
          id: "cash-credit",
          type: "CASH",
          chartAccountId: "chart-wrong",
          chartAccount: {
            id: "chart-wrong",
            type: "ASSET",
            normalBalance: "CREDIT",
            parentId: "chart-1010"
          }
        };
      }
    }
  };

  await assert.rejects(
    () => linkedCashChartId(tx, "cash-credit"),
    /اتصال حساب معین با نوع صندوق یا بانک سازگار نیست/
  );
});


test("یک حساب فعال بدون توجه به پرچم پیش‌فرض قابل استفاده است", async () => {
  const tx = {
    cashAccount: {
      async findMany() { return [{ id: "cash-only", isDefault: false }]; }
    }
  };
  assert.equal(await resolveCashAccountForType(tx, "CASH"), "cash-only");
});

test("از میان چند حساب فعال، حساب پیش‌فرض انتخاب می‌شود", async () => {
  const tx = {
    cashAccount: {
      async findMany() {
        return [
          { id: "cash-old", isDefault: false },
          { id: "cash-default", isDefault: true },
          { id: "cash-new", isDefault: false }
        ];
      }
    }
  };
  assert.equal(await resolveCashAccountForType(tx, "CASH"), "cash-default");
});

test("وجود چند حساب فعال بدون پیش‌فرض با خطای روشن رد می‌شود", async () => {
  const tx = {
    cashAccount: {
      async findMany() {
        return [
          { id: "bank-1", isDefault: false },
          { id: "bank-2", isDefault: false }
        ];
      }
    }
  };
  await assert.rejects(
    () => resolveCashAccountForType(tx, "BANK"),
    error => error.status === 409 && /حساب پیش‌فرض/.test(error.message)
  );
});

test("نبود حساب فعال با خطای مناسب گزارش می‌شود", async () => {
  const tx = {
    cashAccount: {
      async findMany() { return []; }
    }
  };
  await assert.rejects(
    () => resolveCashAccountForType(tx, "BANK", { missing: "حساب بانکی فعال وجود ندارد." }),
    error => error.status === 409 && error.message === "حساب بانکی فعال وجود ندارد."
  );
});

test("چند حساب با پرچم پیش‌فرض، انتخاب مبهم و ناسازگار محسوب می‌شوند", async () => {
  const tx = {
    cashAccount: {
      async findMany() {
        return [
          { id: "bank-1", isDefault: true },
          { id: "bank-2", isDefault: true }
        ];
      }
    }
  };
  await assert.rejects(
    () => resolveCashAccountForType(tx, "BANK"),
    error => error.status === 409 && /حساب پیش‌فرض/.test(error.message)
  );
});

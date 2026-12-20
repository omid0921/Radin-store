import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CHART, ensureChartOfAccounts } from "../src/chart-of-accounts.js";

function fakeTx() {
  const rows = new Map();
  let next = 1;
  return {
    rows,
    chartAccount: {
      async upsert({where,create,update}) {
        const old = rows.get(where.code);
        const row = old
          ? {...old,...update}
          : {id:"a"+next++,...create};
        rows.set(where.code,row);
        return row;
      }
    }
  };
}

test("کدینگ دارای کدهای یکتا و والدهای معتبر است", () => {
  const codes = DEFAULT_CHART.map(x => x[0]);
  assert.equal(new Set(codes).size,codes.length);
  for (const row of DEFAULT_CHART)
    if (row[4]) assert.ok(codes.includes(row[4]));
});

test("ساخت حساب‌ها و ارتباط زیرحساب‌ها", async () => {
  const tx = fakeTx();
  const result = await ensureChartOfAccounts(tx);
  assert.equal(result.length,DEFAULT_CHART.length);
  assert.equal(tx.rows.get("1010").parentId,tx.rows.get("1000").id);
  assert.equal(tx.rows.get("3020").normalBalance,"DEBIT");
});

test("اجرای مجدد کدینگ حساب تکراری نمی‌سازد", async () => {
  const tx = fakeTx();
  await ensureChartOfAccounts(tx);
  const firstCount = tx.rows.size;
  await ensureChartOfAccounts(tx);
  assert.equal(tx.rows.size,firstCount);
});

import test from "node:test";
import assert from "node:assert/strict";
import { buildCashLedgerReversalInput, recordCashLedgerOnce, requireCashLedgerSource, resolveCashLedgerReversalSource } from "../src/cash-ledger.js";

function fakeTx() {
  const rows = [];
  return {
    rows,
    cashLedgerEntry: {
      async createMany({ data, skipDuplicates }) {
        for (const item of data) {
          const duplicate = rows.some(row =>
            row.sourceType === item.sourceType &&
            row.sourceId === item.sourceId &&
            row.entryType === item.entryType
          );
          if (!duplicate || !skipDuplicates) {
            rows.push({ id: `entry-${rows.length + 1}`, ...item });
          }
        }
        return { count: data.length };
      },
      async findFirst({ where }) {
        return rows.find(row =>
          row.sourceType === where.sourceType &&
          row.sourceId === where.sourceId &&
          row.entryType === where.entryType
        ) || null;
      }
    }
  };
}

const sample = {
  accountId: "account-1",
  entryType: "CUSTOMER_PAYMENT",
  amount: 125000n,
  sourceType: "PAYMENT",
  sourceId: "payment-1",
  recordedById: "staff-1"
};

test("ثبت دوباره یک منبع با اطلاعات یکسان، سند دوم ایجاد نمی‌کند", async () => {
  const tx = fakeTx();
  const first = await recordCashLedgerOnce(tx, sample);
  const second = await recordCashLedgerOnce(tx, sample);
  assert.equal(first.id, second.id);
  assert.equal(tx.rows.length, 1);
});

test("درخواست‌های هم‌زمان برای یک منبع فقط یک سند می‌سازند", async () => {
  const tx = fakeTx();
  const results = await Promise.all([
    recordCashLedgerOnce(tx, sample),
    recordCashLedgerOnce(tx, sample),
    recordCashLedgerOnce(tx, sample)
  ]);
  assert.equal(tx.rows.length, 1);
  assert.ok(results.every(item => item.id === results[0].id));
});

test("بدون شناسه منبع، ثبت خودکار رد می‌شود", async () => {
  const tx = fakeTx();
  await assert.rejects(
    recordCashLedgerOnce(tx, { ...sample, sourceId: null }),
    /شناسه منبع/
  );
  assert.equal(tx.rows.length, 0);
});

test("تکرار منبع با مبلغ متفاوت، تعارض ایجاد می‌کند", async () => {
  const tx = fakeTx();
  await recordCashLedgerOnce(tx, sample);
  await assert.rejects(
    recordCashLedgerOnce(tx, { ...sample, amount: 130000n }),
    error => error.status === 409
  );
  assert.equal(tx.rows.length, 1);
});

test("تکرار منبع با حساب متفاوت، تعارض ایجاد می‌کند", async () => {
  const tx = fakeTx();
  await recordCashLedgerOnce(tx, sample);
  await assert.rejects(
    recordCashLedgerOnce(tx, { ...sample, accountId: "account-2" }),
    error => error.status === 409
  );
  assert.equal(tx.rows.length, 1);
});

test("تکرار منبع با جهت متفاوت، تعارض ایجاد می‌کند", async () => {
  const tx = fakeTx();
  await recordCashLedgerOnce(tx, sample);
  await assert.rejects(
    recordCashLedgerOnce(tx, { ...sample, direction: "OUT" }),
    error => error.status === 409
  );
  assert.equal(tx.rows.length, 1);
});


test("ابطال گردش مالی بدون منبع قابل ردیابی را متوقف می‌کند", () => {
  assert.throws(
    () => requireCashLedgerSource({ sourceType: null, sourceId: null }),
    error => error.status === 409
  );
  const entry = { sourceType: "MANUAL_CASH_LEDGER", sourceId: "manual-1" };
  assert.equal(requireCashLedgerSource(entry), entry);
});


test("ابطال تراکنش مستقیم مالی به سند معکوس متناظر وصل می‌شود", () => {
  const entry = { sourceType: "DIRECT_CASH_TRANSACTION", sourceId: "direct-1" };
  assert.deepEqual(buildCashLedgerReversalInput(entry, {
    recordedById: "staff-1", reason: "اصلاح ثبت اشتباه"
  }), {
    sourceType: "DIRECT_CASH_TRANSACTION",
    sourceId: "direct-1",
    reverseSourceType: "DIRECT_CASH_TRANSACTION_VOID",
    reverseSourceId: "direct-1",
    recordedById: "staff-1",
    reason: "اصلاح ثبت اشتباه"
  });
});

test("ابطال گردش دستی همچنان از مسیر معکوس قبلی استفاده می‌کند", () => {
  const entry = { sourceType: "MANUAL_CASH_LEDGER", sourceId: "manual-1" };
  assert.equal(buildCashLedgerReversalInput(entry, {
    recordedById: "staff-1", reason: "اصلاح ثبت"
  }).reverseSourceType, "MANUAL_CASH_LEDGER_VOID");
});

test("ابطال موجودی افتتاحیه به سند معکوس جداگانه متصل می‌شود", () => {
  const entry = { sourceType: "CASH_ACCOUNT_OPENING", sourceId: "cash-1" };
  assert.equal(buildCashLedgerReversalInput(entry, {
    recordedById: "staff-1", reason: "اصلاح موجودی افتتاحیه"
  }).reverseSourceType, "CASH_ACCOUNT_OPENING_VOID");
});

test("ابطال گردش‌های متصل به عملیات دیگر از مسیر عمومی رد می‌شود", () => {
  assert.throws(
    () => buildCashLedgerReversalInput({
      sourceType: "CUSTOMER_PAYMENT", sourceId: "payment-1"
    }, { recordedById: "staff-1", reason: "اصلاح" }),
    error => error.status === 409
  );
});


test("گردش مستقیم قدیمی با سند دفتر کل متناظر قابل شناسایی و ابطال است", async () => {
  const calls = [];
  const tx = {
    journalEntry: {
      async findFirst(input) {
        calls.push(input);
        return { id: "journal-1" };
      }
    }
  };
  const entry = { id: "legacy-entry-1", sourceType: null, sourceId: null };
  const resolved = await resolveCashLedgerReversalSource(tx, entry);
  assert.equal(resolved.sourceType, "DIRECT_CASH_TRANSACTION");
  assert.equal(resolved.sourceId, "legacy-entry-1");
  assert.deepEqual(calls, [{
    where: { sourceType: "DIRECT_CASH_TRANSACTION", sourceId: "legacy-entry-1" },
    select: { id: true }
  }]);
});

test("گردش بدون منبع و بدون سند متناظر همچنان غیرقابل ابطال می‌ماند", async () => {
  const tx = { journalEntry: { async findFirst() { return null; } } };
  await assert.rejects(
    resolveCashLedgerReversalSource(tx, { id: "orphan-entry", sourceType: null, sourceId: null }),
    error => error.status === 409
  );
});

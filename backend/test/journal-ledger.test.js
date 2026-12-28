import test from "node:test";
import assert from "node:assert/strict";
import { createJournalEntry, requirePostedJournalEntry } from "../src/journal-ledger.js";

function fakeTx() {
  const entries = [], lines = [];
  return {
    entries, lines,
    chartAccount: { async findMany({where}) {
      return ["cash","sales"].filter(id => where.id.in.includes(id)).map(id => ({id}));
    }},
    journalSequence: { async upsert() { return {value: entries.length + 1}; }},
    journalEntry: {
      async findFirst({where}) {
        const e = entries.find(x => x.sourceType === where.sourceType && x.sourceId === where.sourceId);
        return e ? {...e, lines: undefined} : null;
      },
      async create({data}) {
        const e = {id:"e1", ...data};
        entries.push(e);
        for (const x of data.lines.create) lines.push({entryId:e.id, ...x});
        return e;
      }
    },
    journalLine: { async findMany({where}) {
      return lines.filter(x => x.entryId === where.entryId);
    }}
  };
}
const sample = {
  sourceType:"TEST", sourceId:"1", recordedById:"staff",
  description:"فروش آزمایشی",
  lines:[
    {accountId:"cash", debit:1000n, credit:0n},
    {accountId:"sales", debit:0n, credit:1000n}
  ]
};
test("ثبت سند متوازن", async () => {
  const tx = fakeTx();
  const e = await createJournalEntry(tx,sample);
  assert.equal(e.entryNumber,"JE-00000001");
  assert.equal(tx.lines.length,2);
});
test("رد سند نامتوازن", async () => {
  const tx = fakeTx();
  await assert.rejects(createJournalEntry(tx,{...sample,lines:[
    {accountId:"cash",debit:1000n,credit:0n},
    {accountId:"sales",debit:0n,credit:900n}
  ]}),/نامتوازن/);
});
test("جلوگیری از ثبت تکراری", async () => {
  const tx = fakeTx();
  await createJournalEntry(tx,sample);
  await createJournalEntry(tx,sample);
  assert.equal(tx.entries.length,1);
  assert.equal(tx.lines.length,2);
});
test("تعارض منبع با مبلغ متفاوت", async () => {
  const tx = fakeTx();
  await createJournalEntry(tx,sample);
  await assert.rejects(createJournalEntry(tx,{...sample,lines:[
    {accountId:"cash",debit:1200n,credit:0n},
    {accountId:"sales",debit:0n,credit:1200n}
  ]}),e => e.status === 409);
});


test("ابطال سند مالی بدون سند دفتر کل را متوقف می‌کند", () => {
  assert.throws(
    () => requirePostedJournalEntry(null, "هزینه"),
    error => error.status === 409 && /پیدا نشد/.test(error.message)
  );
});

test("ابطال فقط با سند قطعی و دارای ردیف مجاز است", () => {
  assert.throws(
    () => requirePostedJournalEntry({ status: "DRAFT", lines: [{}, {}] }, "درآمد"),
    error => error.status === 409
  );
  assert.throws(
    () => requirePostedJournalEntry({ status: "POSTED", lines: [{}] }, "درآمد"),
    error => error.status === 409
  );
  const entry = { status: "POSTED", lines: [{}, {}] };
  assert.equal(requirePostedJournalEntry(entry, "هزینه"), entry);
});


import test from "node:test";
import assert from "node:assert/strict";
import { calculateFinancialStatements } from "../src/financial-statements.js";

const accounts = [
  {id:"cash",code:"1010",name:"صندوق",type:"ASSET"},
  {id:"pay",code:"2010",name:"بدهی",type:"LIABILITY"},
  {id:"capital",code:"3010",name:"سرمایه",type:"EQUITY"},
  {id:"sales",code:"4010",name:"فروش",type:"REVENUE"},
  {id:"expense",code:"6010",name:"هزینه",type:"EXPENSE"},
  {id:"return",code:"4090",name:"برگشت از فروش",type:"REVENUE"}
];

const entries = [
  {status:"POSTED",occurredAt:"2026-01-01",lines:[
    {accountId:"cash",debit:1000n,credit:0n},
    {accountId:"capital",debit:0n,credit:1000n}
  ]},
  {status:"POSTED",occurredAt:"2026-02-01",lines:[
    {accountId:"cash",debit:500n,credit:0n},
    {accountId:"sales",debit:0n,credit:500n}
  ]},
  {status:"POSTED",occurredAt:"2026-02-10",lines:[
    {accountId:"expense",debit:100n,credit:0n},
    {accountId:"cash",debit:0n,credit:100n}
  ]},
  {status:"POSTED",occurredAt:"2026-02-15",lines:[
    {accountId:"return",debit:50n,credit:0n},
    {accountId:"pay",debit:0n,credit:50n}
  ]},
  {status:"VOIDED",occurredAt:"2026-02-20",lines:[
    {accountId:"sales",debit:0n,credit:9999n}
  ]}
];

test("سود و زیان دوره، برگشت فروش را از درآمد کم می‌کند",()=>{
  const r=calculateFinancialStatements({accounts,entries,from:"2026-02-01",to:"2026-02-28"});
  assert.equal(r.profitLoss.revenue,"450");
  assert.equal(r.profitLoss.expenses,"100");
  assert.equal(r.profitLoss.netProfit,"350");
  assert.equal(r.postedEntryCount,4);
});

test("ترازنامه سود انباشته را تا تاریخ گزارش لحاظ می‌کند",()=>{
  const r=calculateFinancialStatements({accounts,entries,to:"2026-02-28"});
  assert.equal(r.balanceSheet.assets,"1400");
  assert.equal(r.balanceSheet.liabilities,"50");
  assert.equal(r.balanceSheet.equity,"1000");
  assert.equal(r.balanceSheet.cumulativeEarnings,"350");
  assert.equal(r.balanceSheet.liabilitiesAndEquity,"1400");
  assert.equal(r.balanceSheet.balanced,true);
  assert.equal(r.postedEntryCount,4);
});

test("سند باطل‌شده در صورت‌های مالی وارد نمی‌شود",()=>{
  const r=calculateFinancialStatements({accounts,entries,to:"2026-02-28"});
  assert.equal(r.profitLoss.revenue,"450");
});

test("دقت مبالغ بزرگ حفظ می‌شود",()=>{
  const big=900719925474099312345n;
  const r=calculateFinancialStatements({
    accounts:[accounts[0],accounts[3]],
    entries:[{status:"POSTED",occurredAt:"2026-01-01",lines:[
      {accountId:"cash",debit:big,credit:0n},
      {accountId:"sales",debit:0n,credit:big}
    ]}]
  });
  assert.equal(r.profitLoss.revenue,big.toString());
});

test("تراز نامتوازن به‌درستی گزارش می‌شود",()=>{
  const r=calculateFinancialStatements({
    accounts:[accounts[0]],
    entries:[{status:"POSTED",occurredAt:"2026-01-01",lines:[
      {accountId:"cash",debit:100n,credit:0n}
    ]}]
  });
  assert.equal(r.balanceSheet.balanced,false);
  assert.equal(r.balanceSheet.difference,"100");
});


test("دفتر کل خالی را از تراز حسابداری تأییدشده متمایز می‌کند", () => {
  const r = calculateFinancialStatements({ accounts, entries: [] });
  assert.equal(r.postedEntryCount, 0);
  assert.equal(r.balanceSheet.balanced, true);
  assert.equal(r.profitLoss.netProfit, "0");
});

test("اسناد باطل‌شده در شمارش اسناد قطعی محاسبه نمی‌شوند", () => {
  const r = calculateFinancialStatements({
    accounts,
    entries: entries.filter(entry => entry.status === "VOIDED")
  });
  assert.equal(r.postedEntryCount, 0);
});

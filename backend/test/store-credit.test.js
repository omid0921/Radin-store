import test from "node:test";
import assert from "node:assert/strict";
import { calculateStoreCreditApplication, releaseReservedStoreCredit } from "../src/store-credit.js";

test("اعتبار بیشتر از مبلغ سفارش مصرف نمی‌شود",()=>{
 const r=calculateStoreCreditApplication({entries:[{entryType:"CREDIT",amount:900n}],orderTotal:500n,useStoreCredit:true});
 assert.equal(r.availableCredit,900n);
 assert.equal(r.storeCreditApplied,500n);
 assert.equal(r.payableTotal,0n);
});

test("اعتبار جزئی از مبلغ سفارش کم می‌شود",()=>{
 const r=calculateStoreCreditApplication({entries:[{entryType:"CREDIT",amount:300n}],orderTotal:1000n,useStoreCredit:true});
 assert.equal(r.storeCreditApplied,300n);
 assert.equal(r.payableTotal,700n);
});

test("بدون انتخاب مشتری اعتبار مصرف نمی‌شود",()=>{
 const r=calculateStoreCreditApplication({entries:[{entryType:"CREDIT",amount:300n}],orderTotal:1000n,useStoreCredit:false});
 assert.equal(r.storeCreditApplied,0n);
 assert.equal(r.payableTotal,1000n);
});

test("بدهی اعتبار منفی به موجودی قابل مصرف تبدیل نمی‌شود",()=>{
 const r=calculateStoreCreditApplication({entries:[{entryType:"CREDIT",amount:100n},{entryType:"DEBIT",amount:150n}],orderTotal:500n,useStoreCredit:true});
 assert.equal(r.availableCredit,0n);
 assert.equal(r.storeCreditApplied,0n);
 assert.equal(r.payableTotal,500n);
});

test("مبالغ بزرگ با دقت کامل محاسبه می‌شوند",()=>{
 const amount=900719925474099312345n;
 const r=calculateStoreCreditApplication({entries:[{entryType:"CREDIT",amount}],orderTotal:amount-5n,useStoreCredit:true});
 assert.equal(r.storeCreditApplied,amount-5n);
 assert.equal(r.payableTotal,0n);
});

test("مبلغ منفی سفارش رد می‌شود",()=>{
 assert.throws(()=>calculateStoreCreditApplication({entries:[],orderTotal:-1n,useStoreCredit:true}));
});

test("آزادسازی اعتبار رزروشده فقط یک‌بار انجام می‌شود", async () => {
  const entries = [];
  const tx = {
    customerCreditEntry: {
      createMany: async ({ data, skipDuplicates }) => {
        const exists = entries.some(
          x => x.sourceType === data[0].sourceType &&
               x.sourceId === data[0].sourceId
        );
        if (exists && skipDuplicates) return { count: 0 };
        entries.push(...data);
        return { count: data.length };
      }
    }
  };

  const order = {
    id: "order-1",
    customerId: "customer-1",
    storeCreditApplied: 250n,
    orderNumber: "R-1"
  };

  assert.equal(await releaseReservedStoreCredit(tx, order, "لغو سفارش"), true);
  assert.equal(await releaseReservedStoreCredit(tx, order, "انقضای سفارش"), false);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].entryType, "CREDIT");
  assert.equal(entries[0].amount, 250n);
});

test("سفارش بدون اعتبار، سند آزادسازی ایجاد نمی‌کند", async () => {
  let created = 0;
  const tx = {
    customerCreditEntry: {
      createMany: async () => {
        created++;
        return { count: 1 };
      }
    }
  };
  const result = await releaseReservedStoreCredit(
    tx,
    { id: "o2", customerId: "c2", storeCreditApplied: 0n },
    "لغو"
  );
  assert.equal(result, false);
  assert.equal(created, 0);
});

test("سفارش بدون مشتری، اعتبار آزاد نمی‌کند", async () => {
  let created = 0;
  const tx = {
    customerCreditEntry: {
      createMany: async () => {
        created++;
        return { count: 1 };
      }
    }
  };
  const result = await releaseReservedStoreCredit(
    tx,
    { id: "o3", customerId: null, storeCreditApplied: 100n },
    "لغو"
  );
  assert.equal(result, false);
  assert.equal(created, 0);
});

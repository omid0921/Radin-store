import test from "node:test";
import assert from "node:assert/strict";
import {
  addMonthsClamped,
  calculateReferralCreditBalance,
  calculateReferralCreditRefund,
  calculateReferralCreditReservation,
  releaseReservedReferralCredit,
  spendReservedReferralCredit
} from "../src/club-referral-credit.js";

test("اعتبار رزروشده قابل خرج مجدد نیست", () => {
  const result = calculateReferralCreditBalance({
    entries: [{ type: "EARNED", amount: 1000n }],
    usages: [{ status: "RESERVED", reservedAmount: 300n }]
  });
  assert.equal(result.available, 700n);
});

test("مصرف اعتبار از مانده کم و برگشت آن به مانده اضافه می‌شود", () => {
  const result = calculateReferralCreditBalance({
    entries: [{ type: "EARNED", amount: 1000n }],
    usages: [{
      status: "SPENT", spentAmount: 400n, returnedAmount: 100n
    }]
  });
  assert.equal(result.available, 700n);
  assert.equal(result.returned, 100n);
});

test("رزرو آزادشده دیگر از مانده کم نمی‌شود", () => {
  const result = calculateReferralCreditBalance({
    entries: [{ type: "EARNED", amount: 800n }],
    usages: [{ status: "RELEASED", reservedAmount: 300n }]
  });
  assert.equal(result.available, 800n);
});

test("بازپرداخت جزئی اعتبار را متناسب با مبلغ مرجوعی برمی‌گرداند", () => {
  const result = calculateReferralCreditRefund({
    spentAmount: 500n,
    alreadyReturned: 0n,
    cumulativeRefundAmount: 400n,
    originalOrderTotal: 1000n
  });
  assert.equal(result.amountToRestore, 200n);
});

test("بازپرداخت مرحله‌ای دوباره اعتبار قبلی را برنمی‌گرداند", () => {
  const result = calculateReferralCreditRefund({
    spentAmount: 500n,
    alreadyReturned: 200n,
    cumulativeRefundAmount: 600n,
    originalOrderTotal: 1000n
  });
  assert.equal(result.amountToRestore, 100n);
});

test("اعتبار مصرفی از مانده بیشتر نمی‌شود", () => {
  assert.equal(calculateReferralCreditReservation(300n, 500n, true), 300n);
  assert.equal(calculateReferralCreditReservation(300n, 500n, false), 0n);
});

test("محاسبه اعتبار در انتهای ماه از ماه بعد عبور نمی‌کند", () => {
  const result = addMonthsClamped(new Date("2026-01-31T12:00:00Z"), 1);
  assert.equal(result.toISOString(), "2026-02-28T12:00:00.000Z");
});

test("اعتبار منفی و بازپرداخت ناسازگار رد می‌شود", () => {
  assert.throws(() => calculateReferralCreditBalance({
    entries: [{ type: "EARNED", amount: -1n }]
  }));
  assert.throws(() => calculateReferralCreditRefund({
    spentAmount: 100n, alreadyReturned: 120n,
    cumulativeRefundAmount: 200n, originalOrderTotal: 500n
  }));
});


test("بازگشت مرحله‌ای اعتبار معرفی فقط اختلاف تجمعی را آزاد می‌کند", () => {
  const first = calculateReferralCreditRefund({spentAmount:500n,cumulativeRefundAmount:300n,originalOrderTotal:1000n});
  const second = calculateReferralCreditRefund({spentAmount:500n,alreadyReturned:first.totalReturned,cumulativeRefundAmount:700n,originalOrderTotal:1000n});
  const final = calculateReferralCreditRefund({spentAmount:500n,alreadyReturned:second.totalReturned,cumulativeRefundAmount:1000n,originalOrderTotal:1000n});
  assert.equal(first.amountToRestore,150n);
  assert.equal(second.amountToRestore,200n);
  assert.equal(final.amountToRestore,150n);
  assert.equal(final.totalReturned,500n);
});

test("آزادسازی رزرو فقط وضعیت رزروشده را تغییر می‌دهد", async () => {
  let called = false;
  const tx = {clubReferralCreditUsage:{updateMany:async args=>{called=true;assert.equal(args.where.status,"RESERVED");assert.equal(args.data.status,"RELEASED");return {count:1};}}};
  assert.equal(await releaseReservedReferralCredit(tx,{id:"order-1"}),true);
  assert.equal(called,true);
});

test("اعتبار رزروشده هنگام تحویل به مصرف‌شده تبدیل می‌شود", async () => {
  const tx = {clubReferralCreditUsage:{
    findUnique:async()=>({id:"usage-1",status:"RESERVED",reservedAmount:250n}),
    updateMany:async args=>{assert.equal(args.where.status,"RESERVED");assert.equal(args.data.status,"SPENT");assert.equal(args.data.spentAmount,250n);return {count:1};}
  }};
  assert.equal(await spendReservedReferralCredit(tx,{id:"order-1"}),true);
});

test("مصرف دوباره اعتبار رزروشده را خرج نمی‌کند", async () => {
  let writes = 0;
  const tx = {clubReferralCreditUsage:{
    findUnique:async()=>({id:"usage-1",status:"SPENT",reservedAmount:250n,spentAmount:250n}),
    updateMany:async()=>{writes++;return {count:1};}
  }};
  assert.equal(await spendReservedReferralCredit(tx,{id:"order-1"}),false);
  assert.equal(writes,0);
});

test("مصرف هم‌زمانی که قبلاً تثبیت شده، دوباره اعمال نمی‌شود", async () => {
  let reads = 0;
  const tx = {clubReferralCreditUsage:{
    findUnique:async()=>{reads++;return reads===1
      ? {id:"usage-1",status:"RESERVED",reservedAmount:250n,spentAmount:0n}
      : {id:"usage-1",status:"SPENT",reservedAmount:250n,spentAmount:250n};},
    updateMany:async args=>{assert.equal(args.where.status,"RESERVED");return {count:0};}
  }};
  assert.equal(await spendReservedReferralCredit(tx,{id:"order-1"}),false);
  assert.equal(reads,2);
});

test("آزادسازی اعتباری که دیگر رزروشده نیست، تغییری ایجاد نمی‌کند", async () => {
  const tx = {clubReferralCreditUsage:{
    updateMany:async args=>{assert.equal(args.where.status,"RESERVED");return {count:0};}
  }};
  assert.equal(await releaseReservedReferralCredit(tx,{id:"order-1"}),false);
});

test("بازپرداخت کامل، تمام اعتبار مصرف‌شده را حداکثر تا سقف آن برمی‌گرداند", () => {
  const result = calculateReferralCreditRefund({
    spentAmount:375n, alreadyReturned:125n,
    cumulativeRefundAmount:1000n, originalOrderTotal:1000n
  });
  assert.equal(result.totalReturned,375n);
  assert.equal(result.amountToRestore,250n);
});

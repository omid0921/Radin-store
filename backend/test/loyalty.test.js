import test from "node:test";
import assert from "node:assert/strict";
import { loyaltyBenefits, applyLoyaltyDiscount } from "../src/loyalty.js";

test("خرده‌فروشی: قبل از خرید پنجم تخفیف ندارد",()=>{
  assert.equal(loyaltyBenefits(4).discountBps,0);
});
test("خرده‌فروشی: از خرید پنجم ۵ درصد",()=>{
  assert.equal(loyaltyBenefits(5).discountBps,500);
});
test("خرده‌فروشی: پس از خرید پنجاهم ۱۰ درصد",()=>{
  assert.equal(loyaltyBenefits(50).discountBps,1000);
});
test("عمده‌فروشی: ۲ درصد و سپس ۵ درصد",()=>{
  assert.equal(loyaltyBenefits(5,true).discountBps,200);
  assert.equal(loyaltyBenefits(50,true).discountBps,500);
});
test("محاسبه تخفیف با دقت عدد صحیح",()=>{
  assert.equal(applyLoyaltyDiscount(10001n,500).toString(),"9501");
});

test("مرز خرید چهل‌ونهم هنوز نرخ اول است",()=>{
  assert.equal(loyaltyBenefits(49).discountBps,500);
});
test("پس از تکمیل خرید پنجاهم نرخ بعدی فعال است",()=>{
  assert.equal(loyaltyBenefits(50).discountBps,1000);
});

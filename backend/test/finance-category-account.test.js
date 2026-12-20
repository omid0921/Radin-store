import test from "node:test";
import assert from "node:assert/strict";
import { resolveFinanceCategoryAccountCode } from "../src/finance-category-account.js";

test("هزینه به حساب انتخاب‌شده دسته متصل می‌شود", () => {
  assert.equal(resolveFinanceCategoryAccountCode({
    kind:"EXPENSE", isActive:true, chartAccountCode:"6010",
    chartAccount:{code:"6010",type:"EXPENSE",isActive:true}
  },"EXPENSE"),"6010");
});

test("درآمد به حساب درآمد انتخاب‌شده متصل می‌شود", () => {
  assert.equal(resolveFinanceCategoryAccountCode({
    kind:"INCOME", isActive:true, chartAccountCode:"4030",
    chartAccount:{code:"4030",type:"REVENUE",isActive:true}
  },"INCOME"),"4030");
});

test("دسته قدیمی بدون حساب از حساب پیش‌فرض استفاده می‌کند", () => {
  assert.equal(resolveFinanceCategoryAccountCode({
    kind:"EXPENSE",isActive:true,chartAccountCode:null,chartAccount:null
  },"EXPENSE"),"6070");
  assert.equal(resolveFinanceCategoryAccountCode({
    kind:"INCOME",isActive:true,chartAccountCode:null,chartAccount:null
  },"INCOME"),"4030");
});

test("حساب غیرفعال یا با نوع اشتباه رد می‌شود", () => {
  assert.throws(() => resolveFinanceCategoryAccountCode({
    kind:"EXPENSE",isActive:true,chartAccountCode:"4010",
    chartAccount:{code:"4010",type:"REVENUE",isActive:true}
  },"EXPENSE"));
  assert.throws(() => resolveFinanceCategoryAccountCode({
    kind:"INCOME",isActive:true,chartAccountCode:"4030",
    chartAccount:{code:"4030",type:"REVENUE",isActive:false}
  },"INCOME"));
});

test("دسته غیرفعال یا نوع ناسازگار رد می‌شود", () => {
  assert.throws(() => resolveFinanceCategoryAccountCode({
    kind:"EXPENSE",isActive:false
  },"EXPENSE"));
  assert.throws(() => resolveFinanceCategoryAccountCode({
    kind:"EXPENSE",isActive:true
  },"INCOME"));
});

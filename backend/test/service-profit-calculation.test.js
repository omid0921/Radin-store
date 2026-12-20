import test from "node:test";
import assert from "node:assert/strict";
import { calculateServiceProfit } from "../src/service-profit-calculation.js";

test("قطعات و مبالغ قابل دریافت از مشتری درآمد خدمات هستند", () => {
  const r = calculateServiceProfit([{
    parts: [{ quantity: 2, customerUnitPrice: 100, totalCost: 120 }],
    costs: [{ amount: 80, customerCharge: true }]
  }]);
  assert.equal(r.revenue, 280n);
  assert.equal(r.directCost, 120n);
  assert.equal(r.profit, 160n);
});

test("هزینه تقبل‌شده توسط فروشگاه، هزینه مستقیم است", () => {
  const r = calculateServiceProfit([{
    parts: [],
    costs: [
      { amount: 100, customerCharge: true },
      { amount: 70, customerCharge: false }
    ]
  }]);
  assert.equal(r.revenue, 100n);
  assert.equal(r.directCost, 70n);
  assert.equal(r.profit, 30n);
});

test("محاسبات مبالغ بزرگ با دقت BigInt انجام می‌شود", () => {
  const r = calculateServiceProfit([{
    parts: [{ quantity: 3, customerUnitPrice: "9007199254740993", totalCost: "20" }]
  }]);
  assert.equal(r.revenue, 27021597764222979n);
});

test("مبلغ منفی و تعداد نامعتبر رد می‌شود", () => {
  assert.throws(() => calculateServiceProfit([{
    parts: [{ quantity: 1, customerUnitPrice: -1, totalCost: 0 }]
  }]));
  assert.throws(() => calculateServiceProfit([{
    parts: [{ quantity: -1, customerUnitPrice: 1, totalCost: 0 }]
  }]));
});

test("سود خدمات پس از برگشت جزئی قطعه با تعداد و بهای خالص محاسبه می‌شود", () => {
  const r=calculateServiceProfit([{
    parts:[{
      quantity:3,returnedQuantity:1,
      customerUnitPrice:100n,totalCost:90n,returnedCost:30n
    }],
    costs:[]
  }]);
  assert.equal(r.revenue,200n);
  assert.equal(r.directCost,60n);
  assert.equal(r.profit,140n);
});

test("برگشت بیش از تعداد یا بهای مصرف‌شده در محاسبه سود رد می‌شود", () => {
  assert.throws(() => calculateServiceProfit([{
    parts:[{quantity:1,returnedQuantity:2,customerUnitPrice:10,totalCost:10}]
  }]));
  assert.throws(() => calculateServiceProfit([{
    parts:[{quantity:1,returnedQuantity:1,customerUnitPrice:10,totalCost:10,returnedCost:11}]
  }]));
});

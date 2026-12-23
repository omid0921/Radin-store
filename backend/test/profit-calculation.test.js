import test from "node:test";
import assert from "node:assert/strict";
import { calculateSalesProfit } from "../src/profit-calculation.js";

const item = (id, quantity, unitCost, lineTotal) => ({
  id, quantity, unitCostSnapshot: unitCost,
  totalCostSnapshot: unitCost === null ? null : String(BigInt(unitCost) * BigInt(quantity)),
  lineTotal: String(lineTotal)
});

test("محاسبه فروش و سود ناخالص بدون مرجوعی", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 2, "100", "300")]
  });
  assert.equal(r.grossSales, 300n);
  assert.equal(r.costOfGoodsSold, 200n);
  assert.equal(r.grossProfit, 100n);
  assert.equal(r.costCoverage, "COMPLETE");
});

test("مرجوعی سالم، هم فروش خالص و هم بهای کالای فروش‌رفته را اصلاح می‌کند", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 2, "100", "300")],
    completedReturns: [{
      decision: "REFUND", refundAmount: "150",
      items: [{ orderItemId: "a", quantity: 1, disposition: "RESTOCK" }]
    }]
  });
  assert.equal(r.netSales, 150n);
  assert.equal(r.costOfGoodsSold, 100n);
  assert.equal(r.recoveredCost, 100n);
  assert.equal(r.grossProfit, 50n);
});

test("اعتبار فروشگاهی نیز فروش خالص را اصلاح می‌کند", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 1, "40", "100")],
    completedReturns: [{
      decision: "STORE_CREDIT", storeCreditAmount: "100",
      items: [{ orderItemId: "a", quantity: 1, disposition: "RESTOCK" }]
    }]
  });
  assert.equal(r.netSales, 0n);
  assert.equal(r.costOfGoodsSold, 0n);
});

test("کالای معیوب یا اسقاطی بهای تمام‌شده را به موجودی برنمی‌گرداند", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 1, "40", "100")],
    completedReturns: [{
      decision: "REFUND", refundAmount: "100",
      items: [{ orderItemId: "a", quantity: 1, disposition: "SCRAP" }]
    }]
  });
  assert.equal(r.costOfGoodsSold, 40n);
  assert.equal(r.grossProfit, -40n);
});

test("مرجوعی بدون بازپرداخت، درآمد را کاهش نمی‌دهد", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 1, "40", "100")],
    completedReturns: [{
      decision: "NO_REFUND",
      items: [{ orderItemId: "a", quantity: 1, disposition: "RESTOCK" }]
    }]
  });
  assert.equal(r.netSales, 100n);
  assert.equal(r.costOfGoodsSold, 0n);
});

test("بهای نامشخص کالای قدیمی حدس زده نمی‌شود", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 2, null, "300")]
  });
  assert.equal(r.costOfGoodsSold, 0n);
  assert.equal(r.unknownCostQuantity, 2);
  assert.equal(r.costCoverage, "INCOMPLETE");
});

test("با برگشت کالای قدیمی، تعداد بهای نامشخص اصلاح می‌شود", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 2, null, "300")],
    completedReturns: [{
      decision: "REFUND", refundAmount: "150",
      items: [{ orderItemId: "a", quantity: 1, disposition: "RESTOCK" }]
    }]
  });
  assert.equal(r.unknownCostQuantity, 1);
});

test("مرجوعی بیش از تعداد فروخته‌شده رد می‌شود", () => {
  assert.throws(() => calculateSalesProfit({
    orderItems: [item("a", 1, "40", "100")],
    completedReturns: [{
      decision: "REFUND", refundAmount: "100",
      items: [{ orderItemId: "a", quantity: 2, disposition: "RESTOCK" }]
    }]
  }), /بیشتر است/);
});

test("مبالغ بزرگ با دقت BigInt محاسبه می‌شوند", () => {
  const r = calculateSalesProfit({
    orderItems: [item("a", 1, "9007199254740993", "9007199254741993")]
  });
  assert.equal(r.grossProfit, 1000n);
});


test("وقتی بهای بخشی از کالا نامشخص است سود قطعی نمایش داده نمی‌شود", () => {
  const r = calculateSalesProfit({
    orderItems: [
      item("a", 1, "40", "100"),
      item("b", 1, null, "100")
    ]
  });
  assert.equal(r.grossProfit, null);
  assert.equal(r.costCoverage, "INCOMPLETE");
});

test("بازپرداخت بیشتر از فروش اصلی رد می‌شود", () => {
  assert.throws(() => calculateSalesProfit({
    orderItems: [item("a", 1, "40", "100")],
    completedReturns: [{
      decision: "REFUND", refundAmount: "101",
      items: [{ orderItemId: "a", quantity: 1, disposition: "SCRAP" }]
    }]
  }), /بیشتر است/);
});


test("مرجوعی ماه جاری از فروش ماه قبل، درآمد و بهای تمام‌شده دوره را اصلاح می‌کند", async () => {
  const { calculatePeriodProfit } = await import("../src/profit-calculation.js");
  const r = calculatePeriodProfit({
    orderItems: [item("new-sale", 2, "30", "200")],
    completedReturns: [{
      decision: "REFUND",
      refundAmount: "50",
      items: [{
        quantity: 1,
        disposition: "RESTOCK",
        restockedCostSnapshot: "40",
        restockedCostEstimated: false,
        orderItem: {
          id: "old-sale",
          quantity: 1,
          unitCostSnapshot: "40",
          totalCostSnapshot: "40"
        }
      }]
    }]
  });
  assert.equal(r.netSales, 150n);
  assert.equal(r.costOfGoodsSold, 20n);
  assert.equal(r.grossProfit, 130n);
});

test("مرجوعی اسقاطی بهای خرید را به موجودی برنمی‌گرداند", async () => {
  const { calculatePeriodProfit } = await import("../src/profit-calculation.js");
  const r = calculatePeriodProfit({
    orderItems: [item("sale", 1, "40", "100")],
    completedReturns: [{
      decision: "REFUND",
      refundAmount: "50",
      items: [{
        quantity: 1,
        disposition: "SCRAP",
        orderItem: { id: "sale", quantity: 1, unitCostSnapshot: "40", totalCostSnapshot: "40" }
      }]
    }]
  });
  assert.equal(r.costOfGoodsSold, 40n);
  assert.equal(r.grossProfit, 10n);
});

test("بهای نامشخص کالای مرجوعی، سود قطعی دوره را نامشخص می‌کند", async () => {
  const { calculatePeriodProfit } = await import("../src/profit-calculation.js");
  const r = calculatePeriodProfit({
    orderItems: [item("sale", 1, "40", "100")],
    completedReturns: [{
      decision: "STORE_CREDIT",
      storeCreditAmount: "50",
      items: [{
        quantity: 1,
        disposition: "RESTOCK",
        orderItem: { id: "old", quantity: 1, unitCostSnapshot: null, totalCostSnapshot: null }
      }]
    }]
  });
  assert.equal(r.grossProfit, null);
  assert.equal(r.costCoverage, "INCOMPLETE");
});

test("بهای کل دقیق محموله بر بهای واحد گرد‌شده اولویت دارد", async () => {
  const { calculatePeriodProfit } = await import("../src/profit-calculation.js");
  const r = calculatePeriodProfit({
    orderItems: [{
      id: "lot-sale", quantity: 3, lineTotal: "150",
      unitCostSnapshot: "33", totalCostSnapshot: "100"
    }]
  });
  assert.equal(r.soldCost, 100n);
  assert.equal(r.grossProfit, 50n);
  assert.equal(r.costCoverage, "COMPLETE");
});

test("snapshot بهای مرجوعی، باقیمانده تقسیم را بدون خطا حفظ می‌کند", async () => {
  const { calculatePeriodProfit } = await import("../src/profit-calculation.js");
  const r = calculatePeriodProfit({
    orderItems: [{ id: "sale", quantity: 1, lineTotal: "100", unitCostSnapshot: "33", totalCostSnapshot: "100" }],
    completedReturns: [
      { decision: "REFUND", refundAmount: "33", items: [{
        quantity: 1, disposition: "RESTOCK",
        restockedCostSnapshot: "33", restockedCostEstimated: false
      }] },
      { decision: "REFUND", refundAmount: "67", items: [{
        quantity: 2, disposition: "RESTOCK",
        restockedCostSnapshot: "67", restockedCostEstimated: false
      }] }
    ]
  });
  assert.equal(r.recoveredCost, 100n);
  assert.equal(r.costOfGoodsSold, 0n);
  assert.equal(r.grossProfit, 0n);
  assert.equal(r.costCoverage, "COMPLETE");
});

test("بهای مرجوعی تخمینی سود قطعی دوره را نامشخص می‌کند", async () => {
  const { calculatePeriodProfit } = await import("../src/profit-calculation.js");
  const r = calculatePeriodProfit({
    orderItems: [{ id: "sale", quantity: 1, lineTotal: "100", unitCostSnapshot: "30", totalCostSnapshot: "30" }],
    completedReturns: [{ decision: "REFUND", refundAmount: "50", items: [{
      quantity: 1, disposition: "RESTOCK",
      restockedCostSnapshot: "30", restockedCostEstimated: true
    }] }]
  });
  assert.equal(r.grossProfit, null);
  assert.equal(r.estimatedReturnedCostQuantity, 1);
  assert.equal(r.costCoverage, "INCOMPLETE");
});

test("تخصیص تجمعی مرجوعی، باقی‌مانده تقسیم را در آخرین واحد حفظ می‌کند", async () => {
  const { calculateReturnedCostSnapshot } = await import("../src/profit-calculation.js");
  const first = calculateReturnedCostSnapshot({
    totalCost: "100", originalQuantity: 3, previousReturnedQuantity: 0, returnQuantity: 1
  });
  const second = calculateReturnedCostSnapshot({
    totalCost: "100", originalQuantity: 3, previousReturnedQuantity: 1, returnQuantity: 1
  });
  const third = calculateReturnedCostSnapshot({
    totalCost: "100", originalQuantity: 3, previousReturnedQuantity: 2, returnQuantity: 1
  });
  assert.equal(first + second + third, 100n);
  assert.deepEqual([first, second, third], [33n, 33n, 34n]);
});

test("تخصیص مرجوعی بیش از تعداد فروخته‌شده را رد می‌کند", async () => {
  const { calculateReturnedCostSnapshot } = await import("../src/profit-calculation.js");
  assert.throws(() => calculateReturnedCostSnapshot({
    totalCost: "100", originalQuantity: 3, previousReturnedQuantity: 2, returnQuantity: 2
  }), /تعداد تجمعی/);
});

test("مرجوعی فروش دوره قبل می‌تواند از فروش دوره جاری بیشتر باشد", async () => {
  const { calculatePeriodProfit } = await import("../src/profit-calculation.js");
  const r = calculatePeriodProfit({
    orderItems: [],
    completedReturns: [{
      decision: "REFUND",
      refundAmount: "50",
      items: [{
        quantity: 1,
        disposition: "RESTOCK",
        restockedCostSnapshot: "20",
        restockedCostEstimated: false
      }]
    }]
  });
  assert.equal(r.netSales, -50n);
  assert.equal(r.costOfGoodsSold, -20n);
  assert.equal(r.grossProfit, -30n);
  assert.equal(r.costCoverage, "COMPLETE");
});

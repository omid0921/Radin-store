import test from "node:test";
import assert from "node:assert/strict";
import { calculateCustomerOrderBalance } from "../src/customer-order-balance.js";

test("محاسبه مانده سفارش تحویل‌شده", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ id: "o1", status: "DELIVERED", totalAmount: 1000n }],
    payments: [{ orderId: "o1", type: "DOWN_PAYMENT", status: "CONFIRMED", amount: 300n }]
  });
  assert.equal(result.outstandingReceivable, "700");
});

test("مرجوعی نقدی فروش خالص را کم می‌کند اما بدهی فاکتور را خودکار تسویه نمی‌کند", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ status: "DELIVERED", totalAmount: 1000n }],
    returns: [{ status: "COMPLETED", decision: "REFUND", refundAmount: 200n }]
  });
  assert.equal(result.netSales, "800");
  assert.equal(result.outstandingReceivable, "1000");
});

test("دریافتی خدمات و هزینه چک از بدهی سفارش کم نمی‌شود", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ status: "DELIVERED", totalAmount: 1000n }],
    payments: [
      { orderId: null, type: "SERVICE_PAYMENT", status: "CONFIRMED", amount: 400n },
      { orderId: "o1", type: "DOWN_PAYMENT", status: "CONFIRMED", amount: 100n, chequeExpenseId: "c1" }
    ]
  });
  assert.equal(result.outstandingReceivable, "1000");
});

test("اعتبار فروشگاهی جدا از مانده سفارش محاسبه می‌شود", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ status: "DELIVERED", totalAmount: 500n }],
    creditEntries: [{ entryType: "CREDIT", amount: 200n }]
  });
  assert.equal(result.outstandingReceivable, "500");
  assert.equal(result.storeCreditBalance, "200");
});

test("بازپرداخت معلق به‌عنوان دریافتی ثبت نمی‌شود", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ status: "DELIVERED", totalAmount: 500n }],
    payments: [{ type: "REFUND", status: "PENDING", amount: 100n }]
  });
  assert.equal(result.outstandingReceivable, "500");
  assert.equal(result.pendingRefunds, "100");
});

test("پرداخت سفارش تحویل‌نشده از مانده سفارش تحویل‌شده کم نمی‌شود", () => {
  const result = calculateCustomerOrderBalance({
    orders: [
      { id: "a", status: "DELIVERED", totalAmount: 500n },
      { id: "b", status: "PENDING_REVIEW", totalAmount: 300n }
    ],
    payments: [
      { orderId: "b", type: "DOWN_PAYMENT", status: "CONFIRMED", amount: 300n }
    ]
  });
  assert.equal(result.outstandingReceivable, "500");
});

test("اعتبار فروشگاهی به‌تنهایی بدهی سفارش را کاهش نمی‌دهد", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ id: "a", status: "DELIVERED", totalAmount: 500n }],
    creditEntries: [{ entryType: "CREDIT", amount: 200n }]
  });
  assert.equal(result.outstandingReceivable, "500");
  assert.equal(result.storeCreditBalance, "200");
});

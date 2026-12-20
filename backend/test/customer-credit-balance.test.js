import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateCustomerOrderBalance } from "../src/customer-order-balance.js";

test("اعتبار سفارش تحویل‌شده از بدهی مشتری کسر می‌شود", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ id: "order-1", status: "DELIVERED", totalAmount: 1000n }],
    creditEntries: [
      { entryType: "CREDIT", amount: 300n },
      {
        entryType: "DEBIT",
        amount: 100n,
        sourceType: "ORDER_CREDIT_RESERVATION",
        sourceId: "order-1"
      }
    ]
  });
  assert.equal(result.outstandingReceivable, "900");
  assert.equal(result.storeCreditBalance, "200");
  assert.equal(result.appliedStoreCredit, "100");
});

test("اعتبار سفارش لغوشده پس از آزادسازی قابل استفاده است", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ id: "order-2", status: "CANCELLED", totalAmount: 500n }],
    creditEntries: [
      { entryType: "CREDIT", amount: 500n },
      {
        entryType: "DEBIT",
        amount: 100n,
        sourceType: "ORDER_CREDIT_RESERVATION",
        sourceId: "order-2"
      },
      {
        entryType: "CREDIT",
        amount: 100n,
        sourceType: "ORDER_CREDIT_RELEASE",
        sourceId: "order-2"
      }
    ]
  });
  assert.equal(result.outstandingReceivable, "0");
  assert.equal(result.storeCreditBalance, "500");
  assert.equal(result.appliedStoreCredit, "0");
});


test("مرجوعی با اعتبار خرید، بدهی فاکتور را خودکار تسویه نمی‌کند", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ id: "order-return", status: "DELIVERED", totalAmount: 1000n }],
    returns: [{
      orderId: "order-return", status: "COMPLETED",
      decision: "STORE_CREDIT", storeCreditAmount: 250n
    }],
    creditEntries: [{
      entryType: "CREDIT", amount: 250n,
      sourceType: "CUSTOMER_RETURN", sourceId: "return-1"
    }]
  });
  assert.equal(result.netSales, "750");
  assert.equal(result.outstandingReceivable, "1000");
  assert.equal(result.storeCreditBalance, "250");
});

test("بازپرداخت مرجوعی به‌تنهایی مانده دریافتنی فاکتور را تغییر نمی‌دهد", () => {
  const result = calculateCustomerOrderBalance({
    orders: [{ id: "order-refund", status: "DELIVERED", totalAmount: 1000n }],
    returns: [{
      orderId: "order-refund", status: "COMPLETED",
      decision: "REFUND", refundAmount: 300n
    }]
  });
  assert.equal(result.netSales, "700");
  assert.equal(result.outstandingReceivable, "1000");
});

import test from "node:test";
import assert from "node:assert/strict";
import { requireActiveOrderChequeForDelivery } from "../src/order-cheque-guard.js";

const cheque = (status = "REGISTERED", amount = 5000n) => ({
  id: "cheque-1", status, amount
});

test("چک ثبت‌شده یا ارائه‌شده با مبلغ مصوب اجازه تحویل می‌دهد", () => {
  for (const status of ["REGISTERED", "PRESENTED", "BOUNCED", "CLEARED"]) {
    assert.equal(
      requireActiveOrderChequeForDelivery({
        expectedAmount: 5000n,
        cheques: [cheque(status)]
      }).status,
      status
    );
  }
});

test("چک لغوشده یا جایگزین‌شده اجازه تحویل به‌عنوان چک فعال نمی‌دهد", () => {
  for (const status of ["CANCELLED", "REPLACED"]) {
    assert.throws(
      () => requireActiveOrderChequeForDelivery({
        expectedAmount: 5000n,
        cheques: [cheque(status)]
      }),
      error => error.status === 409
    );
  }
});

test("نبود چک و وجود چند چک فعال را رد می‌کند", () => {
  assert.throws(
    () => requireActiveOrderChequeForDelivery({ expectedAmount: 5000n, cheques: [] }),
    error => error.status === 409
  );
  assert.throws(
    () => requireActiveOrderChequeForDelivery({
      expectedAmount: 5000n,
      cheques: [cheque(), { ...cheque(), id: "cheque-2" }]
    }),
    error => error.status === 409
  );
});

test("مبلغ متفاوت، صفر، منفی و نامعتبر را رد می‌کند", () => {
  for (const amount of [4999n, 0n, -1n, "bad"]) {
    assert.throws(
      () => requireActiveOrderChequeForDelivery({
        expectedAmount: 5000n,
        cheques: [cheque("REGISTERED", amount)]
      }),
      error => error.status === 409
    );
  }
  assert.throws(
    () => requireActiveOrderChequeForDelivery({ expectedAmount: "bad", cheques: [cheque()] }),
    error => error.status === 409
  );
});

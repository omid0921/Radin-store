import test from "node:test";
import assert from "node:assert/strict";
import { buildOrderCostSnapshot } from "../src/order-cost-snapshot.js";

test("هزینه واقعی FIFO را با جمع دقیق و بهای واحد نگه می‌دارد", () => {
  assert.deepEqual(buildOrderCostSnapshot({ quantity: 3, lotCost: 100n }), {
    unitCostSnapshot: 33n,
    totalCostSnapshot: 100n
  });
});

test("قیمت خرید تنوع بدون محموله را فقط به‌عنوان تخمین ذخیره می‌کند", () => {
  assert.deepEqual(buildOrderCostSnapshot({ quantity: 4, fallbackUnitCost: 250n }), {
    unitCostSnapshot: 250n,
    totalCostSnapshot: null
  });
});

test("نبود قیمت خرید، بهای نامشخص را بدون حدس نگه می‌دارد", () => {
  assert.deepEqual(buildOrderCostSnapshot({ quantity: 2 }), {
    unitCostSnapshot: null,
    totalCostSnapshot: null
  });
  assert.deepEqual(buildOrderCostSnapshot({ quantity: 2, fallbackUnitCost: 0n }), {
    unitCostSnapshot: null,
    totalCostSnapshot: null
  });
});

test("مبالغ بزرگ را بدون از دست دادن دقت حفظ می‌کند", () => {
  const amount = 900719925474099312345n;
  assert.equal(
    buildOrderCostSnapshot({ quantity: 1, lotCost: amount }).totalCostSnapshot,
    amount
  );
});

test("تعداد و بهای منفی یا نامعتبر را رد می‌کند", () => {
  assert.throws(() => buildOrderCostSnapshot({ quantity: 0, lotCost: 10n }));
  assert.throws(() => buildOrderCostSnapshot({ quantity: 1, lotCost: -1n }));
  assert.throws(() => buildOrderCostSnapshot({ quantity: 1, fallbackUnitCost: -1n }));
});

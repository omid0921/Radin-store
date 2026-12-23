import test from "node:test";
import assert from "node:assert/strict";
import { calculateInventoryMovementReconciliation } from "../src/inventory-movement-reconciliation.js";

test("موجودی را با گردش ورود و خروج تطبیق می‌دهد و مانده توضیح‌داده‌نشده را جدا می‌کند", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 85 }],
    [
      { variantId: "a", type: "IN", _sum: { quantity: 17 } },
      { variantId: "a", type: "OUT", _sum: { quantity: 7 } }
    ]
  );
  assert.equal(result.rows[0].movementNetQuantity, 10);
  assert.equal(result.rows[0].unreconciledQuantity, 75);
  assert.equal(result.summary.unreconciledQuantity, 75);
  assert.equal(result.summary.excessQuantity, 0);
});

test("گردش بیش از موجودی فعلی را به‌عنوان مغایرت منفی گزارش می‌کند", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 2 }],
    [{ variantId: "a", type: "IN", _sum: { quantity: 5 } }]
  );
  assert.equal(result.rows[0].unreconciledQuantity, -3);
  assert.equal(result.summary.excessQuantity, 3);
});

test("موجودی بدون گردش را پنهان نمی‌کند", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 4 }],
    []
  );
  assert.equal(result.rows[0].unreconciledQuantity, 4);
});

test("نوع گردش ناشناخته را رد می‌کند", () => {
  assert.throws(() => calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 4 }],
    [{ variantId: "a", type: "ADJUST", _sum: { quantity: 4 } }]
  ), /نوع گردش/);
});

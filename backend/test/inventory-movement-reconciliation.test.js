import test from "node:test";
import assert from "node:assert/strict";
import { calculateInventoryMovementReconciliation } from "../src/inventory-movement-reconciliation.js";

test("موجودی را با گردش ورود و خروج تطبیق می‌دهد و مانده توضیح‌داده‌نشده را جدا می‌کند", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 85 }],
    [
      { variantId: "a", type: "IN", quantity: 17 },
      { variantId: "a", type: "OUT", quantity: 7 }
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
    [{ variantId: "a", type: "IN", quantity: 5 }]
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

test("انبارگردانی به‌عنوان موجودی مبنا اعمال می‌شود و گردش‌های بعدی را جمع می‌کند", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 13 }],
    [
      { variantId: "a", type: "IN", quantity: 20, createdAt: "2026-01-01T00:00:00Z" },
      { variantId: "a", type: "ADJUSTMENT", quantity: 10, createdAt: "2026-01-02T00:00:00Z" },
      { variantId: "a", type: "OUT", quantity: 2, createdAt: "2026-01-03T00:00:00Z" },
      { variantId: "a", type: "IN", quantity: 5, createdAt: "2026-01-04T00:00:00Z" }
    ]
  );
  assert.equal(result.rows[0].baselineQuantity, 10);
  assert.equal(result.rows[0].incomingQuantity, 5);
  assert.equal(result.rows[0].outgoingQuantity, 2);
  assert.equal(result.rows[0].movementNetQuantity, 13);
  assert.equal(result.rows[0].unreconciledQuantity, 0);
});

test("آخرین انبارگردانی مبنای جدید را جایگزین قبلی می‌کند", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 7 }],
    [
      { variantId: "a", type: "ADJUSTMENT", quantity: 4 },
      { variantId: "a", type: "IN", quantity: 9 },
      { variantId: "a", type: "ADJUSTMENT", quantity: 8 },
      { variantId: "a", type: "OUT", quantity: 1 }
    ]
  );
  assert.equal(result.rows[0].movementNetQuantity, 7);
  assert.equal(result.rows[0].adjustmentCount, 2);
});

test("نوع گردش ناشناخته را رد می‌کند", () => {
  assert.throws(() => calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 4 }],
    [{ variantId: "a", type: "ADJUST", quantity: 4 }]
  ), /نوع گردش/);
});

test("گردش‌ها بر اساس زمان مرتب می‌شوند، حتی اگر ورودی نامرتب باشد", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "a", stockQuantity: 12 }],
    [
      { id: "c", variantId: "a", type: "OUT", quantity: 3, createdAt: "2026-01-03T00:00:00Z" },
      { id: "a", variantId: "a", type: "IN", quantity: 20, createdAt: "2026-01-01T00:00:00Z" },
      { id: "b", variantId: "a", type: "ADJUSTMENT", quantity: 10, createdAt: "2026-01-02T00:00:00Z" }
    ]
  );
  assert.equal(result.rows[0].movementNetQuantity, 7);
  assert.equal(result.rows[0].unreconciledQuantity, 5);
});


test("گردش‌های تنوع بدون موجودی فعلی را هم برای مغایرت بررسی می‌کند", () => {
  const result = calculateInventoryMovementReconciliation(
    [{ variantId: "sold-out", stockQuantity: 0 }],
    [{ variantId: "sold-out", type: "IN", quantity: 3 }]
  );
  assert.equal(result.rows[0].unreconciledQuantity, -3);
  assert.equal(result.summary.excessQuantity, 3);
});

import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCountDifference,
  calculateAdjustedStock
} from "../src/inventory-count.js";

test("محاسبه کسری", () => {
  assert.equal(calculateCountDifference(12, 9), -3);
});

test("محاسبه اضافی", () => {
  assert.equal(calculateCountDifference(8, 11), 3);
});

test("شمارش برابر مبنا اختلاف صفر دارد", () => {
  assert.equal(calculateCountDifference(5, 5), 0);
});

test("اعمال اختلاف روی موجودی فعلی", () => {
  assert.deepEqual(calculateAdjustedStock(14, 10, 7, 2), {
    difference: -3,
    target: 11
  });
});

test("تعدیل نباید موجودی را از رزرو کمتر کند", () => {
  assert.throws(() => calculateAdjustedStock(10, 10, 2, 5));
});

test("تعداد منفی پذیرفته نمی‌شود", () => {
  assert.throws(() => calculateCountDifference(5, -1));
});

test("تعدیل کسری انبارگردانی باید محموله‌های FIFO را هم مصرف کند", () => {
  const source = readFileSync(new URL("../src/server.js", import.meta.url), "utf8");
  const finalize = source.split('app.post("/admin/inventory-counts/:id/finalize"')[1]?.split('app.post("/admin/inventory-counts/:id/cancel"')[0] || "";
  assert.match(finalize, /if \(target < variant\.stockQuantity\)\s*\{\s*await allocateRadinStockLots\(tx, variant\.id, variant\.stockQuantity - target\);\s*\}/);
  assert.match(finalize, /type: "ADJUSTMENT",\s*quantity: target/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = path => readFileSync(resolve(root, path), "utf8");

test("admin product registration supports multiple independently stocked variants", () => {
  const admin = read("Customer-pwa/admin/admin/app.js");
  const server = read("backend/src/server.js");
  assert.ok(admin.includes('id="newProductVariants"'));
  assert.ok(admin.includes('id="addProductVariant"'));
  assert.ok(admin.includes('data-variant-row'));
  assert.ok(admin.includes('variants.push({'));
  assert.ok(admin.includes('stockQuantity:nums[3]'));
  assert.ok(admin.includes('new Set(variants.map(x=>x.title.toLocaleLowerCase("fa")))'));
  assert.match(server, /variants:\s*z\.array\(variantSchema\)\.min\(1\)\.max\(100\)/);
  assert.match(server, /variants:\s*\{\s*create:\s*body\.variants\.map/);
});

test("existing products can receive a new variant without creating a duplicate product", () => {
  const admin = read("Customer-pwa/admin/admin/app.js");
  const server = read("backend/src/server.js");
  assert.ok(admin.includes("data-add-variant-form"));
  assert.ok(admin.includes('"/admin/products/"+encodeURIComponent(addForm.dataset.productId)+"/variants"'));
  assert.ok(server.includes('app.post("/admin/products/:productId/variants"'));
});

test("admin can safely deactivate and reactivate a product variant without deleting it", () => {
  const admin = read("Customer-pwa/admin/admin/app.js");
  const server = read("backend/src/server.js");
  assert.ok(admin.includes("data-toggle-variant-active"));
  assert.ok(admin.includes("data-next-active"));
  assert.ok(admin.includes("این آخرین تنوع فعال محصول است"));
  assert.ok(admin.includes("سوابق و اطلاعات تنوع حفظ می‌شوند"));
  assert.match(server, /app\.patch\("\/admin\/variants\/:id"[\s\S]*?\.extend\(\{ isActive: z\.boolean\(\)\.optional\(\) \}\)/);
});
test("product gallery renders one control for each direction per image", () => {
  const admin = read("Customer-pwa/admin/admin/app.js");
  assert.equal((admin.match(/data-direction="up"/g) || []).length, 1);
  assert.equal((admin.match(/data-direction="down"/g) || []).length, 1);
});
test("customer catalogue and detail show the exact stock for every variant", () => {
  const app = read("Customer-pwa/app.js");
  const detail = read("Customer-pwa/detail.js");
  assert.ok(app.includes("moneyCount(v.stockQuantity)+' عدد'"));
  assert.ok(detail.includes("(p.variants || []).map(x =>"));
  assert.ok(detail.includes("'موجودی: ' + moneyCount(x.stockQuantity) + ' عدد'"));
  assert.ok(detail.includes("موجودی قابل سفارش برای این تنوع:"));
  assert.ok(detail.includes("addToCart(v.id)"));
});

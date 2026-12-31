import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");

test("product rows expose explicit edit and safe-delete actions", async () => {
  const admin = await read("Customer-pwa/admin/admin/app.js");
  assert.ok(admin.includes('data-open-product-details="${esc(p.id)}"'));
  assert.ok(admin.includes("ویرایش محصول، قیمت و موجودی"));
  assert.ok(admin.includes('data-toggle-product-active="${esc(p.id)}"'));
  assert.ok(admin.includes("حذف امن محصول"));
  assert.ok(admin.includes("امکان بازگردانی وجود دارد"));
  assert.ok(admin.includes("details.open=true"));
  assert.ok(admin.includes('data-open-variant-editor="${esc(p.id)}"'));
  assert.ok(admin.includes("ویرایش این تنوع"));
  assert.ok(admin.includes("حذف امن تنوع"));
  assert.ok(admin.includes('data-variant-id="${esc(v.id)}"'));
  assert.ok(admin.includes("openVariantEditor"));
});

test("product list shows retail, wholesale, purchase prices and stock beside every product", async () => {
  const admin = await read("Customer-pwa/admin/admin/app.js");
  assert.ok(admin.includes("price-retail"));
  assert.ok(admin.includes("price-wholesale"));
  assert.ok(admin.includes("price-cost"));
  assert.ok(admin.includes("stock-chip"));
  assert.ok(admin.includes("money(v.retailPrice)"));
  assert.ok(admin.includes("money(v.wholesalePrice)"));
  assert.ok(admin.includes("money(v.purchasePrice)"));
  assert.ok(admin.includes("quantity(v.stockQuantity)"));
});

test("product editor exposes editable prices, stock, thresholds and product identity fields", async () => {
  const admin = await read("Customer-pwa/admin/admin/app.js");
  for (const field of ["name", "brand", "description", "categoryId", "title", "sku", "barcode", "purchasePrice", "retailPrice", "wholesalePrice", "stockQuantity", "minimumStock", "stockAdjustmentReason"]) {
    assert.ok(admin.includes('name="' + field + '"'), "missing editor field: " + field);
  }
  assert.ok(admin.includes("قیمت پایه عمده / همکاری"));
  assert.ok(admin.includes("data-stock-submit"));
  assert.ok(admin.includes("data-stock-history"));
});

test("wholesale tiers explain their calculation and link to editable pricing settings", async () => {
  const admin = await read("Customer-pwa/admin/admin/app.js");
  assert.ok(admin.includes("data-open-pricing-settings"));
  assert.ok(admin.includes('document.getElementById("pricingTab")?.click()'));
  assert.ok(admin.includes("قیمت‌های این جدول به‌صورت خودکار توسط سرور محاسبه می‌شوند"));
});

test("product page uses real catalogue photos in its editorial visual header", async () => {
  const admin = await read("Customer-pwa/admin/admin/app.js");
  const css = await read("Customer-pwa/admin/admin/styles.css");
  assert.ok(admin.includes('id="productHeroVisual"'));
  assert.ok(admin.includes('a.filter(p=>p.imageUrl).slice(0,3)'));
  assert.ok(admin.includes("src=\"'+esc(p.imageUrl)+'\""));
  assert.ok(css.includes(".products-hero-gallery"));
  assert.ok(css.includes(".products-hero-product img"));
  assert.ok(css.includes("linear-gradient(118deg"));
});

test("admin list text uses stronger contrast and product rows have clear visual hierarchy", async () => {
  const css = await read("Customer-pwa/admin/admin/styles.css");
  assert.ok(css.includes(":root{--muted:#625b52}"));
  assert.ok(css.includes("color:#514a42"));
  assert.ok(css.includes(".product-card-actions .btn{min-height:46px"));
  assert.ok(css.includes(".product-card:hover"));
});


test("variant editor cannot bypass the stock movement ledger", async () => {
  const server = await read("backend/src/server.js");
  const start = server.indexOf('app.patch("/admin/variants/:id"');
  const end = server.indexOf('\\n// تخصیص اتمی تعداد', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const route = server.slice(start, end);
  assert.match(route, /variantSchema\\.omit\\(\\{ stockQuantity: true \\}\\)\\.partial\\(\\)/);
  assert.match(route, /\\.strict\\(\\)/);
  assert.doesNotMatch(route, /data\\.stockQuantity/);
});

test("absolute stock adjustments use an optimistic concurrency guard", async () => {
  const server = await read("backend/src/server.js");
  const start = server.indexOf('app.post("/admin/variants/:id/stock-movements"');
  const end = server.indexOf('\\n// گزارش ارزش موجودی', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const route = server.slice(start, end);
  assert.match(route, /where: \\{ id: variant\\.id, stockQuantity: variant\\.stockQuantity \\}/);
  assert.match(route, /if \\(changed\\.count !== 1\\)/);
  assert.match(route, /status: 409/);
});

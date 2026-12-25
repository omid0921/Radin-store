import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { calculateComboAvailability, calculateComboPrice, distributeComboTotal, validateComboWindow } from "../src/combo-baskets.js";

test("ظرفیت سبد از محدودترین جزء و موجودی رزروشده محاسبه می‌شود", () => {
  assert.equal(calculateComboAvailability([
    { quantity: 2, variant: { stockQuantity: 11, reservedQuantity: 1 } },
    { quantity: 1, variant: { stockQuantity: 4, reservedQuantity: 1 } }
  ]), 3);
});
test("سبد کمتر از دو قلم متفاوت پذیرفته نمی‌شود", () => {
  assert.throws(() => calculateComboAvailability([{ quantity: 1, stockQuantity: 5 }]));
});
test("تخفیف درصدی و مبلغی بدون منفی شدن قیمت محاسبه می‌شود", () => {
  assert.deepEqual(calculateComboPrice({ subtotal: 100000n, discountType: "PERCENT", discountValue: 15 }), { subtotal: 100000n, discount: 15000n, total: 85000n });
  assert.equal(calculateComboPrice({ subtotal: 100000n, discountType: "AMOUNT", discountValue: 120000 }).total, 0n);
});
test("تخفیف درصدی بیش از حد مجاز رد می‌شود", () => {
  assert.throws(() => calculateComboPrice({ subtotal: 100n, discountType: "PERCENT", discountValue: 91 }));
});
test("توزیع مبلغ نهایی دقیقاً با جمع کل برابر است", () => {
  const rows = distributeComboTotal(850n, [{ id: "a", amount: 600n }, { id: "b", amount: 400n }]);
  assert.equal(rows.reduce((s, x) => s + x.amount, 0n), 850n);
});
test("زمان شروع و پایان عرضه رعایت می‌شود", () => {
  const now = new Date("2026-12-19T10:00:00Z");
  assert.equal(validateComboWindow({ isActive: true, startsAt: "2026-12-19T11:00:00Z" }, now), false);
  assert.equal(validateComboWindow({ isActive: true, endsAt: "2026-12-19T10:00:00Z" }, now), false);
  assert.equal(validateComboWindow({ isActive: true }, now), true);
});

test("قیمت اجزای سبد برای مرجوعی با تعداد هر قلم دقیقاً سازگار می‌ماند", async () => {
  const { calculateComboLineAllocations } = await import("../src/combo-baskets.js");
  const result = calculateComboLineAllocations({
    components: [{id:"a",quantity:3,unitPrice:101n},{id:"b",quantity:2,unitPrice:53n}],
    discountType:"AMOUNT",discountValue:47
  });
  assert.equal(result.components.reduce((s,x)=>s+x.lineTotal,0n),result.total);
  for (const x of result.components) assert.equal(x.lineTotal,x.unitPrice*BigInt(x.quantity));
});


test("combo component pricing resolves the tier from total selected quantity", async () => {
  const server = await readFile(
    new URL("../src/server.js", import.meta.url),
    "utf8"
  );
  const start = server.indexOf("function buildComboLinePricing(");
  const end = server.indexOf('app.get("/public/combo-baskets"', start);
  assert.ok(start >= 0 && end > start);
  const body = server.slice(start, end);
  assert.match(body, /resolveUnitPrice\(calculateVariantPrices\(variant, settings\), type, quantity,/);
  assert.doesNotMatch(body, /resolveUnitPrice\(calculateVariantPrices\(variant, settings\), type, item\.quantity,/);
});


test("customer combo basket endpoint validates and applies the selected cheque term", async () => {
  const server = await readFile(
    new URL("../src/server.js", import.meta.url),
    "utf8"
  );
  const start = server.indexOf('app.get("/customer/combo-baskets"');
  const end = server.indexOf('app.get("/admin/combo-baskets"', start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);
  assert.match(route, /req\.query\.paymentMethod === "CHEQUE"/);
  assert.match(route, /\[1, 2, 3\]\.includes\(chequeMonths\)/);
  assert.match(route, /serializeCustomerComboBasket\(b, pricingType, settings, chequeMonths\)/);
});


test("combo basket folders have persistent hierarchy, API validation, and migration seed", async () => {
  const [schema, server, migration, admin, storefront] = await Promise.all([
    readFile(new URL("../prisma/schema.prisma", import.meta.url), "utf8"),
    readFile(new URL("../src/server.js", import.meta.url), "utf8"),
    readFile(new URL("../prisma/migrations/20261223010000_combo_basket_folders/migration.sql", import.meta.url), "utf8"),
    readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8"),
    readFile(new URL("../../Customer-pwa/app.js", import.meta.url), "utf8")
  ]);
  assert.match(schema, /model ComboBasketFolder/);
  assert.match(schema, /folderId\s+String\?/);
  assert.match(server, /app\.get\("\/public\/combo-basket-folders"/);
  assert.match(server, /app\.get\("\/admin\/combo-basket-folders"/);
  assert.match(server, /folderId: data\.folderId \|\| null/);
  assert.match(server, /پوشه انتخاب‌شده معتبر یا فعال نیست/);
  assert.match(admin, /comboFolderId/);
  assert.match(storefront, /\/public\/combo-basket-folders/);
  assert.match(storefront, /state\.comboBasketFolders/);
  assert.match(storefront, /combo-folder-tile/);
  assert.match(migration, /CREATE TABLE "ComboBasketFolder"/);
  assert.match(migration, /ON DELETE SET NULL/);
  assert.equal((migration.match(/\('folder-/g) || []).length, 36);
});

 
test("curated basket collection is persisted, returned to customers, and independent from folder assignment", async () => {
 const [schema,server,admin,storefront]=await Promise.all([
  readFile(new URL("../prisma/schema.prisma",import.meta.url),"utf8"),
  readFile(new URL("../src/server.js",import.meta.url),"utf8"),
  readFile(new URL("../../Customer-pwa/admin/admin/app.js",import.meta.url),"utf8"),
  readFile(new URL("../../Customer-pwa/app.js",import.meta.url),"utf8")
 ]);
 assert.match(schema,/collectionKey String\?/);
 assert.match(server,/collectionKey: z\.enum\(\["family","power","audio","value","gift","wholesale","workspace","gaming","console"\]\)/);
 assert.match(server,/collectionKey: basket\.collectionKey \|\| null/);
 assert.match(server,/collectionKey: data\.collectionKey \|\| null/);
 assert.match(server,/collectionKey: data\.collectionKey/);
 assert.match(server,/images: true, isActive: true/);
 assert.match(server,/v\.product\.images\?\.find/);
 assert.match(admin,/id="comboCollectionKey"/);
 assert.match(admin,/collectionKey:document\.getElementById\("comboCollectionKey"\)\.value\|\|null/);
 assert.match(storefront,/combo-collection-basket-section/);
 assert.match(storefront,/b\.collectionKey===group\.key/);
});

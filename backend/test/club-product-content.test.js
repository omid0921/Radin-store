
import test from "node:test";
import assert from "node:assert/strict";
import { chooseClubProduct, buildClubProductContent } from "../src/club-product-content.js";

const products = [
  { id: "a", name: "کالا الف", isActive: true, variants: [{ title: "معمولی", stockQuantity: 0, isActive: true }] },
  { id: "b", name: "کالا ب", brand: "نمونه", description: "توضیحات کالا", imageUrl: "/b.jpg", isActive: true,
    variants: [{ title: "مشکی", stockQuantity: 3, isActive: true }] },
  { id: "c", name: "کالا ج", isActive: false, variants: [{ title: "معمولی", stockQuantity: 4, isActive: true }] }
];

test("فقط محصول فعال و دارای موجودی انتخاب می‌شود", () => {
  const chosen = chooseClubProduct(products, [], new Date("2026-12-19T10:00:00Z"));
  assert.equal(chosen.id, "b");
});

test("محصولات معرفی‌شده اخیر در اولویت بعدی قرار نمی‌گیرند", () => {
  assert.equal(chooseClubProduct(products, ["گجت رادین: کالا ب"]), null);
});

test("محتوای معرفی محصول فقط اطلاعات واقعی موجودی را می‌سازد", () => {
  const content = buildClubProductContent(products[1]);
  assert.equal(content.type, "AUTO_GADGET");
  assert.match(content.body, /قیمت و موجودی به‌روز/);
  assert.equal(content.imageUrl, "/b.jpg");
});

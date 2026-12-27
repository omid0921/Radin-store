import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../../Customer-pwa/search.js", import.meta.url), "utf8");
const window = {};
vm.runInNewContext(source, { window, globalThis: window });
const search = window.RadinSearch;

const products = [
  {
    name: "هندزفری بلوتوثی سامسونگ",
    brand: "Samsung",
    category: { name: "موسیقی و سرگرمی" },
    description: "مناسب مکالمه و تماس روزانه",
    variants: [{ title: "مشکی" }]
  },
  {
    name: "شارژر دیواری سامسونگ ۲۵ وات",
    brand: "Samsung",
    category: { name: "شارژ و انرژی" },
    description: "شارژ سریع PD",
    variants: [{ title: "Type-C" }]
  },
  {
    name: "کابل تایپ سی",
    brand: "Radin",
    category: { name: "کابل و تبدیل" },
    description: "کابل USB-C",
    variants: [{ title: "یک متر" }]
  },
  {
    name: "ماوس گیمینگ",
    brand: "Radin",
    category: { name: "کامپیوتر و لوازم جانبی" },
    description: "مناسب بازی",
    variants: [{ title: "RGB" }]
  }
];

test("search normalizes Persian/Arabic characters, digits and USB-C spellings", () => {
  assert.equal(search.normalize("كابل تايپ سي ۱۲"), "کابل تایپسی 12");
  assert.equal(search.normalize("USB-C"), "usbc");
});

test("natural-language query for a good handsfree for calls finds matching products", () => {
  assert.ok(search.scoreProduct(products[0], "یه هندزفری خوب برای تماس می‌خوام") > 0);
});

test("charger intent and Samsung brand both contribute to results", () => {
  assert.ok(search.scoreProduct(products[1], "شارژر سریع سامسونگ") > 0);
});

test("USB-C cable query matches Persian and English type-C naming", () => {
  assert.ok(search.scoreProduct(products[2], "کابل USB C") > 0);
  assert.ok(search.scoreProduct(products[2], "کابل تایپ سی") > 0);
});

test("gaming intent matches a gaming mouse", () => {
  assert.ok(search.scoreProduct(products[3], "یه ماوس برای بازی می‌خوام") > 0);
});

test("irrelevant or stop-word-only requests do not return unrelated products", () => {
  assert.equal(search.scoreProduct(products[0], "خوب و مناسب برای"), 0);
  assert.equal(search.scoreProduct(products[1], "قاب گوشی آیفون"), 0);
});

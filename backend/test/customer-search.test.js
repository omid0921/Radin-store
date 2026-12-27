import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../../Customer-pwa/search.js", import.meta.url), "utf8");
const window = {};
vm.runInNewContext(source, { window, globalThis: window });
const search = window.RadinSearch;

const samsungCable = {
  name: "کابل شارژ تایپ‌سی Samsung",
  brand: "Samsung",
  description: "کابل شارژ سریع برای دستگاه‌های سازگار",
  variants: [{ title: "معمولی" }]
};
const wiredHeadset = {
  name: "هندزفری سیم‌دار",
  brand: "AKO",
  description: "هندزفری برای استفاده روزمره",
  variants: [{ title: "اورجینال" }]
};
const wirelessMouse = {
  name: "ماوس بی‌سیم Logitech",
  brand: "Logitech",
  description: "ماوس وایرلس",
  variants: [{ title: "مشکی" }]
};
const modelCable = {
  name: "کابل شارژ",
  brand: "Hatron",
  model: "HC612DB",
  variants: [{ title: "یک متر" }]
};

test("Persian and Arabic characters, digits and USB-C spellings normalize consistently", () => {
  assert.equal(search.normalize("كابل تايپ سي ۱۲"), "کابل typec 12");
  assert.equal(search.normalize("USB-C"), "usbc");
});

test("natural-language Persian charger query finds the actual English-branded Samsung cable", () => {
  assert.ok(search.scoreProduct(samsungCable, "یه کابل شارژر سامسونگ برای گوشی می‌خوام") > 0);
  assert.ok(search.scoreProduct(samsungCable, "شارژر سامسونک") > 0);
});

test("brand and product synonyms support Persian and English names", () => {
  assert.ok(search.scoreProduct(samsungCable, "کابل شارژ Samsung") > 0);
  assert.ok(search.scoreProduct(samsungCable, "کابل شارژ تایپ سی") > 0);
});

test("conversation and call intent can find a handsfree without exact literal wording", () => {
  assert.ok(search.scoreProduct(wiredHeadset, "یه هندزفری خوب برای مکالمه می‌خوام") > 0);
});

test("spaced and half-spaced Persian accessory terms match consistently", () => {
  assert.ok(search.scoreProduct(wiredHeadset, "هندزفری سیم دار") > 0);
});

test("wireless and mouse synonyms find the matching product", () => {
  assert.ok(search.scoreProduct(wirelessMouse, "موس وایرلس") > 0);
});

test("search does not mislabel a wired headset as Bluetooth", () => {
  assert.equal(search.scoreProduct(wiredHeadset, "هندزفری بلوتوثی"), 0);
});

test("model codes can be found even when they are not in the product title", () => {
  assert.ok(search.scoreProduct(modelCable, "HC612DB") > 0);
});

test("irrelevant or stop-word-only requests do not return unrelated products", () => {
  assert.equal(search.scoreProduct(samsungCable, "خوب و مناسب برای"), 0);
  assert.equal(search.scoreProduct(samsungCable, "قاب گوشی آیفون"), 0);
});

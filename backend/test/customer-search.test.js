import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../../Customer-pwa/search-engine.js", import.meta.url), "utf8");
const context = { window: {} };
vm.runInNewContext(source, context);
const { normalizeSearchText, scoreProductSearch } = context.window.RadinSearch;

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

test("Persian natural-language charger query finds an English-branded Samsung cable", () => {
  assert.ok(scoreProductSearch(samsungCable, "یه کابل شارژر سامسونگ برای گوشی می‌خوام") > 0);
});

test("brand aliases and common Persian spelling variants are normalized", () => {
  assert.ok(scoreProductSearch(samsungCable, "کابل شارژ Samsung") > 0);
  assert.ok(scoreProductSearch(samsungCable, "شارژر سامسونک") > 0);
  assert.equal(normalizeSearchText("تایپ‌سی ۶۵ وات"), "تایپ سی 65 وات");
});

test("wireless and mouse synonyms find the matching product", () => {
  assert.ok(scoreProductSearch(wirelessMouse, "موس وایرلس") > 0);
});

test("search does not mislabel a wired headset as Bluetooth", () => {
  assert.equal(scoreProductSearch(wiredHeadset, "هندزفری بلوتوثی"), 0);
});

test("search ignores conversational filler without dropping the product intent", () => {
  assert.ok(scoreProductSearch(wiredHeadset, "من یه هندزفری سیم‌دار خوب می‌خوام") > 0);
});

test("conversation and call intent can find a handsfree without exact literal wording", () => {
  assert.ok(scoreProductSearch(wiredHeadset, "یه هندزفری خوب برای مکالمه می‌خوام") > 0);
});

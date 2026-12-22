import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const app = await readFile(
  new URL("../../Customer-pwa/app.js", import.meta.url),
  "utf8"
);
const html = await readFile(
  new URL("../../Customer-pwa/index.html", import.meta.url),
  "utf8"
);

test("customer PWA application script parses successfully", () => {
  assert.doesNotThrow(() => new Script(app));
});

test("customer checkout exposes wholesale payment and cheque term controls", () => {
  assert.match(html, /id="wholesalePaymentOptions"/);
  assert.match(html, /id="wholesalePaymentMethod"/);
  assert.match(html, /id="chequeMonths"/);
  assert.match(app, /paymentMethod:state\.selectedPaymentMethod/);
  assert.match(app, /chequeMonths:Number\(/);
  assert.match(app, /paymentMethod:payload\.paymentMethod/);
});

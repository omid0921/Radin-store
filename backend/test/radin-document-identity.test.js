import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("product identity issues one internal CODE128 barcode and does not issue product QR", () => {
  const createStart = server.indexOf('app.post("/admin/variants/:id/radin-codes"');
  const createEnd = server.indexOf('app.get("/admin/variants/:id/inventory-units"', createStart);
  const createRoute = server.slice(createStart, createEnd);
  assert.notEqual(createStart, -1);
  assert.match(createRoute, /data:\s*\{\s*radinCode,\s*radinBarcode\s*\}/);
  assert.doesNotMatch(createRoute, /createSecureQrToken|qrToken\s*:/);

  const directoryStart = server.indexOf('app.get("/admin/radin-codes"');
  const directoryEnd = server.indexOf('app.get("/public/radin/:token"', directoryStart);
  const directoryRoute = server.slice(directoryStart, directoryEnd);
  assert.doesNotMatch(directoryRoute, /qrToken:|qrUrl:/);
});

test("admin product labels and identity directory never print per-product QR codes", () => {
  const labelStart = admin.indexOf("async function radinLabelDesignerPage");
  const labelEnd = admin.indexOf("END RADIN LABEL DESIGNER", labelStart);
  const label = admin.slice(labelStart, labelEnd);
  assert.notEqual(labelStart, -1);
  assert.match(label, /format:\s*"CODE128"/);
  assert.doesNotMatch(label, /qrToken|qrUrl|new QRCode|radin-qr/);

  const codesStart = admin.indexOf("async function radinCodesPage");
  const codesEnd = admin.indexOf("RADIN LABEL DESIGNER", codesStart);
  const codes = admin.slice(codesStart, codesEnd);
  assert.doesNotMatch(codes, /qrToken|qrUrl|QR اختصاصی/);
  assert.match(codes, /بارکد CODE128/);
});

test("online and POS invoices include the same fixed brand QR, store seal and signature area", () => {
  assert.match(admin, /qr\.addData\("https:\/\/radin-store\.pages\.dev\/",\s*"Byte"\)/);
  assert.equal((admin.match(/<img src="\$\{brandQr\}"/g) || []).length, 2);
  assert.equal((admin.match(/مهر اختصاصی فروشگاه/g) || []).length >= 2, true);
  assert.equal((admin.match(/امضای مسئول مجاز فروش/g) || []).length >= 2, true);
  assert.match(admin, /QR این سند فقط به وب‌سایت رادین هدایت می‌شود/);
  assert.match(admin, /radinBrandQrDataUrl\(\)/);
});


test("admin exposes working brand QR download and print controls without product QR issuance", () => {
  const scannerStart = admin.indexOf("async function radinScannerPage()");
  const scannerEnd = admin.indexOf("// ================= END RADIN SCANNER", scannerStart);
  const scanner = admin.slice(scannerStart, scannerEnd);
  assert.notEqual(scannerStart, -1);
  assert.match(scanner, /id="radinBrandQrDownload"/);
  assert.match(scanner, /id="radinBrandQrPrint"/);
  assert.match(scanner, /radin-brand-qr\.gif/);
  assert.match(scanner, /window\.print\(\)/);
  assert.match(scanner, /const brandUrl = "https:\/\/radin-store\.pages\.dev\/";/);
  assert.match(scanner, /await radinBrandQrDataUrl\(\)/);
  assert.doesNotMatch(scanner, /async function loadQR\(/);
  assert.match(admin, /function radinBrandQrDataUrl\(\)\s*\{[\s\S]*?qrcode\(0, "H"\)/);
  assert.match(admin, /qr\.createDataURL\(6, 4\)/);
  assert.match(admin, /qrcode-generator 2\.0\.4/);
  assert.doesNotMatch(admin, /cdn\.jsdelivr\.net\/npm\/qrcodejs/);
  assert.doesNotMatch(admin, /new QRCode\(/);
  assert.match(admin, /radinScannerTab:\["OWNER","WAREHOUSE"\]/);
});

test("owner role retains access to every registered admin navigation section", () => {
  const accessStart = admin.indexOf("const tabAccess=");
  const accessEnd = admin.indexOf("Object.entries(tabAccess)", accessStart);
  const access = admin.slice(accessStart, accessEnd);
  assert.notEqual(accessStart, -1);
  assert.match(access, /homeTab:\["OWNER"/);
  const roleLists = [...access.matchAll(/:\[([^\]]+)\]/g)];
  assert.ok(roleLists.length >= 30, "expected the full admin navigation permission map");
  for (const match of roleLists) {
    assert.match(match[1], /"OWNER"/, "OWNER missing from one admin section: " + match[0]);
  }
});

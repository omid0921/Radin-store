import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("purchase invoice supplier selector can load all suppliers with a lightweight response", () => {
  const start = server.indexOf('app.get("/admin/suppliers"');
  const end = server.indexOf("\n// ثبت تأمین‌کننده", start);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.ok(route.includes('String(req.query.picker || "") === "true"'));
  assert.ok(route.includes("select: { id: true, name: true }"));
  assert.ok(admin.includes("/admin/suppliers?picker=true"));
  assert.ok(!route.slice(0, route.indexOf("const q =")).includes("take:"));
});

test("supplier invoice draft edits cannot overwrite an invoice posted concurrently", () => {
  const start = server.indexOf('app.patch("/admin/supplier-invoices/:id"');
  const end = server.indexOf("\n// ===== END RADIN SUPPLIER AND PURCHASE DRAFT API =====", start);
  const route = server.slice(start, end);

  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.match(route, /tx\.supplierInvoice\.update\(\{\s*where:\s*\{\s*id:\s*req\.params\.id,\s*status:\s*"DRAFT"\s*\}/);
  assert.match(route, /error\?\.code === "P2025"/);
  assert.match(route, /\{ status: 409 \}/);
});

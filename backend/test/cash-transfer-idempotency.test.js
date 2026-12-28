import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const server = readFileSync(resolve(root, "backend/src/server.js"), "utf8");
const app = readFileSync(resolve(root, "Customer-pwa/admin/admin/app.js"), "utf8");
const schema = readFileSync(resolve(root, "backend/prisma/schema.prisma"), "utf8");

const routeStart = server.indexOf('app.post("/admin/cash-ledger/transfers"');
const routeEnd = server.indexOf('app.get("/admin/cash-accounts/:id/entries"', routeStart);
assert.ok(routeStart >= 0 && routeEnd > routeStart, "cash transfer route must exist");
const transferRoute = server.slice(routeStart, routeEnd);

test("cash transfer API derives a stable group ID from a validated idempotency key", () => {
  assert.match(transferRoute, /const suppliedKey = String\(body\.idempotencyKey \|\| ""\)\.trim\(\)/);
  assert.match(transferRoute, /\^\[a-zA-Z0-9_-\]\{16,100\}\$/);
  assert.match(transferRoute, /const groupId = `TR-\$\{idempotencyKey\}`/);
  assert.match(transferRoute, /where: \{ transferGroupId: groupId \}/);
  assert.match(schema, /@@unique\(\[sourceType, sourceId, entryType\]\)/);
});

test("cash transfer retries validate both ledger rows and the matching journal", () => {
  assert.match(transferRoute, /const sameEntries = existing\.length === 2/);
  assert.match(transferRoute, /outgoing\.accountId === fromId/);
  assert.match(transferRoute, /incoming\.accountId === toId/);
  assert.match(transferRoute, /outgoing\.sourceType === "CASH_TRANSFER_OUT"/);
  assert.match(transferRoute, /incoming\.sourceType === "CASH_TRANSFER_IN"/);
  assert.match(transferRoute, /شناسه تکرار این انتقال قبلاً با اطلاعات متفاوت/);
  assert.match(transferRoute, /sourceType: "CASH_TRANSFER", sourceId: groupId/);
  assert.match(transferRoute, /journal\.status !== "POSTED"/);
  assert.match(transferRoute, /tx\.journalLine\.findMany/);
  assert.match(transferRoute, /sameJournalLines/);
  assert.match(transferRoute, /orphanJournal/);
});

test("cash transfer form reuses the same request key after failed submissions", () => {
  const formStart = app.indexOf('document.getElementById("cashTransferForm").onsubmit');
  const formEnd = app.indexOf('document.getElementById("cashAccountsList").addEventListener', formStart);
  assert.ok(formStart >= 0 && formEnd > formStart, "cash transfer form handler must exist");
  const keyStart = app.lastIndexOf("let cashTransferRequestKey = null", formStart);
  assert.ok(keyStart >= 0, "transfer request state must be declared");
  const handler = app.slice(keyStart, formEnd);

  assert.match(handler, /let cashTransferRequestKey = null/);
  assert.match(handler, /cashTransferRequestSignature/);
  assert.match(handler, /data\.idempotencyKey = cashTransferRequestKey/);
  assert.match(handler, /if \(cashTransferSubmitting\) return/);
  assert.match(handler, /submitButton\.disabled = true/);
  assert.match(handler, /await api\("\/admin\/cash-ledger\/transfers"/);
  const apiCallIndex = handler.indexOf('await api("/admin/cash-ledger/transfers"');
  const clearKeyIndex = handler.indexOf("cashTransferRequestKey = null", apiCallIndex);
  assert.ok(apiCallIndex >= 0 && clearKeyIndex > apiCallIndex,
    "the request key must only be cleared after the API confirms success");
  assert.match(handler, /catch \(error\)/);
  assert.match(handler, /finally/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");
const start = source.indexOf("async function dashboard(){");
const main = source.indexOf('const main=document.getElementById("main");', start);
const shell = source.slice(start, main);

test("admin dashboard creates its workspace before accessing the main content region", () => {
  assert.ok(start >= 0, "dashboard function must exist");
  assert.ok(main > start, "dashboard must locate the main region after creating the shell");
  assert.match(shell, /app\.innerHTML=\x60[\s\S]*id="main"/);
  assert.match(shell, /id="adminNavigation"/);
  assert.match(shell, /id="adminNavToggle"/);
  assert.match(shell, /id="logout"/);
});

test("admin workspace retains all primary navigation destinations", () => {
  for (const id of [
    "homeTab", "productsTab", "categoriesTab", "ordersTab", "customerReturnsTab",
    "posTab", "comboBasketsTab", "pricingTab", "suppliersTab", "inventoryCountTab",
    "inventoryMovementTab", "inventoryValueTab", "chequesTab", "cashAccountsTab",
    "financeTab", "chartOfAccountsTab", "financialStatementsTab", "receivablesPayablesTab",
    "customersTab", "wholesaleTab", "clubContentTab", "clubAutomationTab", "clubNewsTab",
    "clubReferralSettingsTab", "clubPollsTab", "clubContestsTab", "clubFeedbackTab",
    "productReviewsTab", "clubPointsTab", "radinCodesTab", "radinLabelTab",
    "radinScannerTab", "warrantyCenterTab", "serviceCasesTab"
  ]) {
    assert.ok(shell.includes('id="' + id + '"'), "missing admin navigation item: " + id);
  }
});

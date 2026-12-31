import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routes = await readFile(new URL("../src/admin-staff-routes.js", import.meta.url), "utf8");
const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");
const styles = await readFile(new URL("../../Customer-pwa/admin/admin/styles.css", import.meta.url), "utf8");


test("staff management endpoints are mounted behind owner-only authorization", () => {
  assert.match(server, /createAdminStaffRouter/);
  assert.match(server, /app\.use\("\/admin\/staff", createAdminStaffRouter/);
  assert.equal((routes.match(/allowRoles\("OWNER"\)/g) || []).length, 3);
});

test("staff listing never exposes password hashes", () => {
  assert.match(routes, /select: staffPublicSelect/);
  assert.doesNotMatch(routes, /passwordHash:\s*true/);
  assert.match(routes, /password:\s*z\.string\(\)\.min\(10\)/);
});

test("staff updates protect the current owner and last active owner", () => {
  assert.match(routes, /req\.params\.id === req\.staff\.id/);
  assert.match(routes, /pg_advisory_xact_lock\(74192832\)/);
  assert.match(routes, /activeOwners <= 1/);
  assert.match(routes, /حداقل یک مدیر اصلی فعال/);
});

test("staff management is additive and uses deactivation instead of deletion", () => {
  assert.match(routes, /router\.patch\("\/:id"/);
  assert.doesNotMatch(routes, /router\.delete\(/);
  assert.match(routes, /isActive: z\.boolean\(\)\.optional\(\)/);
});

test("admin staff workspace is owner-only and wired to the real API", () => {
  assert.match(admin, /currentStaff=d\.staff\|\|null/);
  assert.match(admin, /currentStaff\?\.role!=="OWNER"/);
  assert.match(admin, /api\("\/admin\/staff"/);
  assert.match(admin, /data-staff-edit/);
  assert.match(admin, /const tabAccess=/);
  assert.match(admin, /canReadProducts=/);
  assert.match(admin, /canReadOrders=/);
  assert.match(styles, /RADIN FLUENT — STAFF & ACCESS WORKSPACE/);
});

test("every admin navigation tab has an explicit role policy and shortcuts respect the same role scope", () => {
  const navStart = admin.indexOf('<nav id="adminNavigation"');
  const navEnd = admin.indexOf("</nav>", navStart);
  const nav = admin.slice(navStart, navEnd);
  const ids = [...nav.matchAll(/id="([^"]+Tab)"/g)].map(match => match[1]);
  const accessStart = admin.indexOf("const tabAccess=");
  const accessEnd = admin.indexOf("Object.entries(tabAccess)", accessStart);
  const access = admin.slice(accessStart, accessEnd);
  const mapped = new Set([...access.matchAll(/([A-Za-z0-9]+Tab):/g)].map(match => match[1]));
  assert.deepEqual(ids.filter(id => id !== "staffTab" && !mapped.has(id)), []);
  assert.match(admin, /adminSystemGroup[\s\S]{0,500}staffTab/);
  assert.match(admin, /quickProducts","quickCategories/);
  assert.match(admin, /quickOrders","allOrders/);
  assert.match(admin, /recentSection\.hidden=true/);
});


test("seller cheque workspace hides owner-only financial summaries and mutations", () => {
  assert.match(admin, /if \(currentStaff\?\.role === "SELLER"\) return;/);
  assert.match(admin, /currentStaff\?\.role !== "SELLER"/);
  assert.match(admin, /radinChequeExpenseReport[^\n]*currentStaff\?\.role==="SELLER"/);
  assert.match(admin, /radin-cheque-expense-form[^\n]*currentStaff\?\.role==="SELLER"/);
  assert.match(server, /app\.get\("\/admin\/cheques\/summary",[\s\S]{0,100}allowRoles\("OWNER", "ORDER_MANAGER"\)/);
  assert.match(server, /app\.get\("\/admin\/cheques\/:id\/expenses",[\s\S]{0,100}allowRoles\("OWNER", "SELLER", "ORDER_MANAGER"\)/);
});


test("order-manager and seller workspaces do not expose owner-only mutations", () => {
  assert.match(admin, /cashCreateAccountPanel[^\n]*currentStaff\?\.role==="OWNER"/);
  assert.match(admin, /cashTransferPanel[^\n]*currentStaff\?\.role==="OWNER"/);
  assert.match(admin, /cash-toggle/);
  assert.match(admin, /currentStaff\?\.role==="OWNER" \? `<button class="btn alt cash-toggle/);
  assert.match(admin, /chartCreateForm[^\n]*currentStaff\?\.role==="OWNER"/);
  assert.match(admin, /chartTrialBtn[^\n]*currentStaff\?\.role==="OWNER"/);
  assert.match(admin, /const canManageOrders=\["OWNER","ORDER_MANAGER"\]/);
  assert.match(admin, /canManageOrders && \["PREPARING","SHIPPED"\]/);
  assert.match(admin, /retailCreditPending && canManageOrders/);
  assert.match(server, /app\.post\("\/admin\/cash-accounts",[\s\S]{0,80}allowRoles\("OWNER"\)/);
  assert.match(server, /app\.post\("\/admin\/cash-ledger\/transfers",[\s\S]{0,100}allowRoles\("OWNER"\)/);
  assert.match(server, /app\.post\("\/admin\/cash-ledger",[\s\S]{0,100}allowRoles\("OWNER", "ORDER_MANAGER"\)/);
});


test("supplier workspace separates owner, warehouse, and read-only order-manager controls", () => {
  assert.match(admin, /const canManageSupplierDocs=\["OWNER","WAREHOUSE"\]/);
  assert.match(admin, /supplierPaymentForm[^\n]*isOwner/);
  assert.match(admin, /if \(isOwner && \(!item\.chequeNumber/);
  assert.match(admin, /canManageSupplierDocs \? `<button class="btn alt" data-return-edit/);
  assert.match(admin, /isOwner \? `<button class="btn alt" data-return-void/);
  assert.match(server, /app\.post\("\/admin\/supplier-invoices\/:id\/payments",[\s\S]{0,100}allowRoles\("OWNER"\)/);
  assert.match(server, /app\.patch\("\/admin\/supplier-payments\/:paymentId\/cheque-status",[\s\S]{0,100}allowRoles\("OWNER"\)/);
});


test("order managers can enter finance records but cannot approve or reconfigure owner-only controls", () => {
  assert.match(admin, /const isFinanceOwner = currentStaff\?\.role === "OWNER"/);
  assert.match(admin, /financeCategoryForm[^\n]*isFinanceOwner/);
  assert.match(admin, /isFinanceOwner \? `<button class="btn alt" data-income-post/);
  assert.match(admin, /isFinanceOwner \? `<button class="btn alt" data-expense-post/);
  assert.match(server, /app\.post\("\/admin\/finance\/incomes",[\s\S]{0,100}allowRoles\("OWNER", "ORDER_MANAGER"\)/);
  assert.match(server, /app\.post\("\/admin\/finance\/incomes\/:id\/post",[\s\S]{0,100}allowRoles\("OWNER"\)/);
  assert.match(server, /app\.post\("\/admin\/finance\/expenses\/:id\/post",[\s\S]{0,100}allowRoles\("OWNER"\)/);
});

test("service case controls and options endpoint match each staff role", () => {
  assert.match(admin, /const canAssessService=\["OWNER","ORDER_MANAGER","WAREHOUSE"\]/);
  assert.match(admin, /const canAssignService=\["OWNER","ORDER_MANAGER"\]/);
  assert.match(admin, /role==="SELLER"\?Promise\.resolve\(\{staff:\[\],variants:\[\]\}\)/);
  assert.match(admin, /!closed && canManageService/);
  assert.match(admin, /READY_FOR_DELIVERY" && canDeliverService/);
  assert.match(server, /app\.get\("\/admin\/service-case-options",[\s\S]{0,100}allowRoles\("OWNER","ORDER_MANAGER","WAREHOUSE"\)/);
});

test("every direct admin API route requires authentication and an explicit role policy", () => {
  const routes = [...server.matchAll(/app\\.(?:get|post|put|patch|delete)\\(\\s*["'`]([^"'`]+)["'`]/g)]
    .filter(match => match[1].startsWith("/admin"));
  assert.ok(routes.length >= 150, "expected the full admin API surface to be covered");
  for (const route of routes) {
    const middleware = server.slice(route.index, route.index + 320);
    assert.match(middleware, /requireAuth/, "missing authentication on " + route[1]);
    assert.match(middleware, /allowRoles\\(/, "missing role policy on " + route[1]);
  }
});

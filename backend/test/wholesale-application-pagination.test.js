import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("wholesale applications support bounded pagination while preserving legacy clients", () => {
  const start = server.indexOf('app.get("/admin/wholesale-applications"');
  const end = server.indexOf('app.patch("/admin/wholesale-applications/:id"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.ok(route.includes("paginationRequested"));
  assert.ok(route.includes("!/^\\d+$/.test(value)"));
  assert.ok(!route.includes("!/^\\\\d+$/.test(value)"));
  assert.ok(route.includes('parsePositiveInteger(req.query.page, 1)'));
  assert.ok(route.includes("Math.min(100, parsePositiveInteger(req.query.pageSize, 25))"));
  assert.ok(route.includes("prisma.wholesaleApplication.count({ where })"));
  assert.ok(route.includes("skip, take: pageSize"));
  assert.ok(route.includes('orderBy: [{ createdAt: "desc" }, { id: "desc" }]'));
  assert.ok(route.includes("if (!paginationRequested)"));
  assert.ok(route.includes("totalPages: Math.ceil(total / pageSize)"));
});

test("wholesale admin page navigates pages without losing the selected status filter", () => {
  assert.ok(admin.includes('async function wholesaleApplicationsPage(selectedStatus="",page=1)'));
  assert.ok(admin.includes("/admin/wholesale-applications?page="));
  assert.ok(admin.includes('id="wholesalePrev"'));
  assert.ok(admin.includes('id="wholesaleNext"'));
  assert.ok(admin.includes("wholesaleApplicationsPage(selectedStatus,page-1)"));
  assert.ok(admin.includes("wholesaleApplicationsPage(selectedStatus,page+1)"));
  assert.ok(admin.includes("wholesaleApplicationsPage(filter.value,1)"));
  assert.ok(admin.includes("pagination.total"));
});

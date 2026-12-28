import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("customer return history supports stable bounded pagination and full status totals", () => {
  const start = server.indexOf('" /admin/customer-returns"'.trim());
  const end = server.indexOf('app.post(\n  "/admin/customer-returns"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  assert.match(route, /pageSize: z\.coerce\.number\(\)\.int\(\)\.min\(1\)\.max\(100\)\.optional\(\)/);
  assert.match(route, /orderBy: \[\{ createdAt: "desc" \}, \{ id: "desc" \}\]/);
  assert.match(route, /prisma\.customerReturn\.count\(\{ where \}\)/);
  assert.match(route, /prisma\.customerReturn\.groupBy\(/);
  assert.match(route, /pagination:/);
  assert.match(route, /summary/);
});

test("customer return admin page displays server-wide totals and page navigation", () => {
  assert.match(admin, /\/admin\/customer-returns\?page=/);
  assert.match(admin, /returnSummary\.REQUESTED/);
  assert.match(admin, /returnSummary\.RECEIVED/);
  assert.match(admin, /data-return-action="previous-page"/);
  assert.match(admin, /data-return-action="next-page"/);
  assert.doesNotMatch(admin, /آخرین ۱۰۰ پرونده/);
});

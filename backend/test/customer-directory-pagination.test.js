import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("customer directory searches the actual fullName field and supports stable bounded pagination", () => {
  const start = server.indexOf('app.get("/admin/customers"');
  const end = server.indexOf('app.get("/admin/customers/:id/statement"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /fullName: \{ contains: q, mode: "insensitive" \}/);
  assert.doesNotMatch(route, /\{ name: \{ contains: q/);
  assert.match(route, /pageSize = Math\.min\(100, parsePositiveInteger\(req\.query\.pageSize, 50\)\)/);
  assert.match(route, /prisma\.customer\.count\(\{ where \}\)/);
  assert.match(route, /orderBy: \[\{ createdAt: "desc" \}, \{ id: "desc" \}\]/);
  assert.match(route, /name: customer\.fullName/);
});

test("customer directory UI exposes search and previous/next pagination", () => {
  assert.match(admin, /\/admin\/customers\?page=/);
  assert.match(admin, /data-customer-page=/);
  assert.match(admin, /loadCustomers\(1\)/);
  assert.match(admin, /c\.name \|\| c\.fullName/);
});

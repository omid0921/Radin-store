import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const server = await readFile(new URL("../src/server.js", import.meta.url), "utf8");
const admin = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");

test("Radin code directory supports stable pagination and complete counts", () => {
  const start = server.indexOf('app.get("/admin/radin-codes"');
  const end = server.indexOf('app.get("/public/radin/:token"', start);
  const route = server.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(route, /paginationRequested/);
  assert.match(route, /skip: \(page - 1\) \* pageSize, take: pageSize/);
  assert.match(route, /prisma\.productVariant\.count\(\{ where \}\)/);
  assert.match(route, /hasNextPage: page \* pageSize < total/);
  assert.match(route, /if \(!paginationRequested\) return res\.json\(\{ items \}\)/);
});

test("Radin code and unit history UI expose navigation beyond the former caps", () => {
  assert.match(admin, /pageSize:"50"/);
  assert.match(admin, /data-radin-codes-page=/);
  assert.doesNotMatch(admin, /نمایش حداکثر ۳۰۰ تنوع/);
  assert.match(admin, /history\?take=50&skip=/);
  assert.match(admin, /data-unit-history-page=/);
  assert.doesNotMatch(admin, /آخرین ۱۰۰ رویداد نمایش داده می‌شود/);
});


test("Radin label designer paginates variants and retains selected labels across pages", async () => {
  const app = await readFile(new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url), "utf8");
  const start = app.indexOf("async function radinLabelDesignerPage()");
  const end = app.indexOf("// ================= END RADIN LABEL DESIGNER =================", start);
  const page = app.slice(start, end);
  assert.notEqual(start, -1);
  assert.match(page, /PAGE_SIZE=50/);
  assert.match(page, /\/admin\/radin-codes\?/);
  assert.match(page, /pageSize:String\(PAGE_SIZE\)/);
  assert.match(page, /selectedProducts=new Map\(\)/);
  assert.match(page, /selectedProducts\.set\(id,item\)/);
  assert.match(page, /const chosen=\[\.\.\.selected\]\.map\(id=>selectedProducts\.get\(id\)\)/);
  assert.match(page, /data-label-page=/);
  assert.match(page, /انتخاب همه موارد این صفحه/);
  assert.match(page, /از تمام صفحه‌های انتخاب‌شده آماده شد/);
});

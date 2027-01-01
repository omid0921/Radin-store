import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const app = readFileSync(resolve(root, "Customer-pwa/admin/admin/app.js"), "utf8");
const server = readFileSync(resolve(root, "backend/src/server.js"), "utf8");

test("فهرست‌های باشگاه نام پارامتر صفحه و اندازه صفحه را مطابق API می‌فرستند", () => {
  for (const [path, prefix] of [
    ["/admin/club/content", "content"],
    ["/admin/club/polls", "polls"],
    ["/admin/club/contests", "contests"],
    ["/admin/club/feedback", "feedback"],
    ["/admin/club/news", "news"]
  ]) {
    assert.ok(server.includes(`parseClubAdminPagination(req.query, "${prefix}")`), path + " must parse its prefix");
    if (prefix === "news") {
      assert.ok(app.includes("newsPage: String(page)"));
      assert.ok(app.includes("newsPageSize: String(pageSize)"));
    } else {
      assert.ok(app.includes(path + "?" + prefix + "Page="), path + " must send its page prefix");
      assert.ok(app.includes(prefix + "PageSize="), path + " must send its page-size prefix");
    }
  }
});

test("صفحه‌بندی امتیازها و گزارش زمان‌بندی نیز نام‌گذاری مستقل خود را حفظ می‌کنند", () => {
  assert.ok(app.includes("requestsPage=") && app.includes("requestsPageSize="));
  assert.ok(app.includes("entriesPage=") && app.includes("entriesPageSize="));
  assert.ok(app.includes("runsPage=") && app.includes("runsPageSize="));
});

test("ویرایش محتوای زمان‌بندی‌شده، تاریخ نهایی را حتی بدون ارسال status اعتبارسنجی می‌کند", () => {
  const route = server.slice(
    server.indexOf('app.patch("/admin/club/content/:id"'),
    server.indexOf('app.use((err, _req, res, _next) =>')
  );
  assert.ok(route.includes('const nextStatus = input.status || current.status;'));
  assert.ok(route.includes('if (nextStatus === "SCHEDULED")'));
  assert.ok(route.includes('Object.hasOwn(data, "scheduledAt")'));
  assert.match(route, /\?\s*data\.scheduledAt\s*:\s*current\.scheduledAt/);
  assert.ok(route.includes('scheduled <= new Date()'));
});

test("محتوای خودکار باشگاه قابل ویرایش و بایگانی است", () => {
  assert.ok(server.includes("\"AUTO_NEWS\", \"AUTO_GADGET\", \"AUTO_TIP\""));
  assert.ok(server.includes("\"PUBLISHED\", \"ARCHIVED\"]).optional()"));
  assert.ok(app.includes('AUTO_NEWS:"خبر فناوری خودکار"'));
  assert.ok(app.includes('option.dataset.generatedType = "true"'));
});


test("club content rejects expiry before scheduled publication", () => {
  const helperStart = server.indexOf("const clubContentData = input =>");
  const helperEnd = server.indexOf("// گزارش و مدیریت امتیازها و جوایز باشگاه", helperStart);
  const helper = server.slice(helperStart, helperEnd);
  const routeStart = server.indexOf('app.patch("/admin/club/content/:id"');
  const routeEnd = server.indexOf('app.use((err, _req, res, _next) =>', routeStart);
  const route = server.slice(routeStart, routeEnd);

  assert.match(helper, /data\.expiresAt <= data\.scheduledAt/);
  assert.match(route, /expires && expires <= scheduled/);
  assert.match(route, /expires && expires <= new Date\(\)/);
});

test("club content PATCH uses updatedAt optimistic concurrency", () => {
  const routeStart = server.indexOf('app.patch("/admin/club/content/:id"');
  const routeEnd = server.indexOf('app.use((err, _req, res, _next) =>', routeStart);
  const route = server.slice(routeStart, routeEnd);

  assert.match(route, /updateMany\(\{\s*where:\s*\{\s*id:\s*req\.params\.id,\s*updatedAt:\s*current\.updatedAt\s*\}/);
  assert.match(route, /if \(changed\.count !== 1\)/);
  assert.match(route, /status: 409/);
  assert.ok(route.indexOf("changed.count !== 1") < route.indexOf("const updated = await tx.clubContent.findUnique"));
  assert.ok(route.includes("await prisma.$transaction(async tx =>"));
  assert.ok(route.includes("await tx.clubModerationAudit.create"));
});

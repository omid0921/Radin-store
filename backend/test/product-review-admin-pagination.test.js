import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const app = readFileSync(resolve(root, "Customer-pwa/admin/admin/app.js"), "utf8");
const server = readFileSync(resolve(root, "backend/src/server.js"), "utf8");

test("مدیریت نظرات محصولات همه صفحات را با فیلتر وضعیت دریافت می‌کند", () => {
  assert.ok(server.includes('parseClubAdminPagination(req.query, "reviews")'));
  assert.ok(server.includes("prisma.productReview.count({ where })"));
  assert.ok(server.includes("skip: pagination.skip"));
  assert.ok(server.includes("take: pagination.pageSize"));
  assert.ok(app.includes("reviewsPage: String(page)"));
  assert.ok(app.includes("reviewsPageSize: String(pageSize)"));
  assert.ok(app.includes("clubAdminPaginationMarkup(d.pagination)"));
});

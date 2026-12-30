import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const routes = readFileSync(new URL("backend/src/customer-routes.js", root), "utf8");
const admin = readFileSync(new URL("Customer-pwa/admin/admin/app.js", root), "utf8");
const customer = readFileSync(new URL("Customer-pwa/club.js", root), "utf8");

test("customer mission API counts current-week entries for MISSION_WEEKLY rules", () => {
  const start = routes.indexOf('router.get("/club/missions"');
  const end = routes.indexOf('router.post("/club/missions/:id/complete"', start);
  const route = routes.slice(start, end);
  assert.match(route, /getIranWeekStart\(now\)/);
  assert.match(route, /getIranDayStart\(now\)/);
  assert.match(route, /weekGroups/);
  assert.match(route, /submittedThisWeek/);
  assert.match(route, /getClubMissionLimitState\(rule/);
});

test("mission submission API enforces the weekly cap inside its transaction", () => {
  const start = routes.indexOf('router.post("/club/missions/:id/complete"');
  const end = routes.indexOf("// درخواست هدیه؛ امتیاز رزرو", start);
  const route = routes.slice(start, end);
  assert.match(route, /submittedThisWeek/);
  assert.match(route, /getIranWeekStart\(now\)/);
  assert.match(route, /getIranDayStart\(now\)/);
  assert.match(route, /limitState\.period === "WEEKLY"/);
  assert.match(route, /سقف هفتگی این ماموریت/);
  assert.match(route, /isolationLevel: "Serializable"/);
});

test("admin and member UI explain and display weekly mission quotas", () => {
  assert.match(admin, /MISSION_WEEKLY_/);
  assert.match(admin, /سقف هفتگی/);
  assert.match(customer, /m\.period === "WEEKLY"/);
  assert.match(customer, /این هفته:/);
  assert.match(customer, /missionProgressMarkup/);
  assert.match(customer, /club-mission-progress-track/);
});

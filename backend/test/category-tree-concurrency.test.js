import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

test("تغییرات درخت دسته‌بندی با قفل تراکنشی سریالی می‌شوند", () => {
  const source = readFileSync(new URL("../src/server.js", import.meta.url), "utf8");
  const route = source.split('app.patch("/admin/categories/:id"')[1]?.split('app.get("/public/categories"')[0] || "";

  assert.match(route, /prisma\.\$transaction\(async tx =>/);
  assert.match(route, /tx\.\$queryRaw`SELECT pg_advisory_xact_lock\(72831, 44102\)`/);
  assert.ok(route.indexOf("pg_advisory_xact_lock") < route.indexOf("tx.category.findUnique"));
  assert.match(route, /tx\.category\.findMany/);
  assert.match(route, /descendants\.has\(body\.parentId\)/);
  assert.match(route, /return tx\.category\.update/);
  assert.doesNotMatch(route, /prisma\.category\.(findUnique|findMany|findFirst|update)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const server = readFileSync(new URL("backend/src/server.js", root), "utf8");
const schema = readFileSync(new URL("backend/prisma/schema.prisma", root), "utf8");
const admin = readFileSync(new URL("Customer-pwa/admin/admin/app.js", root), "utf8");
const migration = readFileSync(new URL("backend/prisma/migrations/20261231010000_club_moderation_audit/migration.sql", root), "utf8");
const customerRoutes = readFileSync(new URL("backend/src/customer-routes.js", root), "utf8");

test("weekly moderation audit is additive and linked to the content and owner", () => {
  assert.match(schema, /model ClubModerationAudit\s*\{/);
  assert.match(schema, /clubModerationAudits ClubModerationAudit\[\]/);
  assert.match(schema, /moderationAudits ClubModerationAudit\[\]/);
  assert.match(schema, /consentConfirmed Boolean\s+@default\(false\)/);
  assert.match(schema, /giftConfirmed\s+Boolean\s+@default\(false\)/);
});

test("weekly content create and edit persist moderation approvals in the same transaction", () => {
  assert.match(server, /app\.get\("\/admin\/club\/content\/:id\/audit", requireAuth, allowRoles\("OWNER"\)/);
  assert.match(server, /tx\.clubModerationAudit\.create\(/);
  assert.match(server, /buildWeeklyModerationAuditData\(/);
  assert.match(server, /prisma\.clubModerationAudit\.findMany\(/);
  assert.match(server, /include: \{ staff: \{ select: \{ fullName: true \} \} \}/);
});

test("weekly appreciation admin can inspect who confirmed consent and gift checks", () => {
  assert.match(admin, /data-wa-audit=/);
  assert.match(admin, /\/admin\/club\/content\/\$\{encodeURIComponent\(contentId\)\}\/audit/);
  assert.match(admin, /entry\.staff\?\.fullName/);
  assert.match(admin, /entry\.consentConfirmed/);
  assert.match(admin, /entry\.giftConfirmed/);
  assert.match(admin, /entry\.giftDescription/);
});


test("weekly moderation audit records cannot be detached by deleting content or staff", () => {
  const contentConstraintStart = migration.indexOf('ADD CONSTRAINT "ClubModerationAudit_contentId_fkey"');
  const contentConstraintEnd = migration.indexOf(";", contentConstraintStart);
  const staffConstraintStart = migration.indexOf('ADD CONSTRAINT "ClubModerationAudit_staffId_fkey"');
  const staffConstraintEnd = migration.indexOf(";", staffConstraintStart);
  assert.ok(contentConstraintStart >= 0 && staffConstraintStart > contentConstraintStart);
  assert.match(migration.slice(contentConstraintStart, contentConstraintEnd), /ON DELETE RESTRICT/);
  assert.match(migration.slice(staffConstraintStart, staffConstraintEnd), /ON DELETE RESTRICT/);
});

test("weekly moderation audit is owner-only and is not exposed by public club content", () => {
  assert.ok(server.includes('app.get("/admin/club/content/:id/audit", requireAuth, allowRoles("OWNER")'));
  for (const method of ["post", "put", "patch", "delete"]) {
    assert.equal(server.includes(`app.${method}("/admin/club/content/:id/audit`), false);
  }
  const publicStart = customerRoutes.indexOf('router.get("/club/content"');
  const publicEnd = customerRoutes.indexOf('router.get("/club/referrals/me"', publicStart);
  const publicRoute = customerRoutes.slice(publicStart, publicEnd);
  assert.ok(publicStart >= 0 && publicEnd > publicStart);
  assert.doesNotMatch(publicRoute, /clubModerationAudit|consentConfirmed|giftConfirmed|staffId/);
});

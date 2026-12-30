import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../../Customer-pwa/", import.meta.url);
const club = readFileSync(new URL("club.js", root), "utf8");
const css = readFileSync(new URL("radin-club-experience.css", root), "utf8");
const html = readFileSync(new URL("index.html", root), "utf8");
const worker = readFileSync(new URL("sw.js", root), "utf8");

test("member journey uses configured reward thresholds and cumulative earned points", () => {
  assert.match(club, /const earnedTotal = Number\(balance\.earned \|\| 0\)/);
  assert.match(club, /const journeyRewards = rewards\.slice\(\)/);
  assert.match(club, /const journeyNextIndex = journeyRewards\.findIndex/);
  assert.match(club, /class="club-reward-journey"/);
  assert.match(club, /الان اینجایی/);
  assert.doesNotMatch(club, /journeyRewards\s*=\s*\[\s*\{[^}]*pointsCost\s*:/);
});

test("member journey has responsive milestone styling and refreshed PWA cache keys", () => {
  assert.match(css, /\.club-reward-journey/);
  assert.match(css, /\.club-journey-step\.is-current/);
  assert.match(css, /@media \(max-width: 760px\)/);
  const clubAssetVersion = html.match(/radin-club-experience\.css\?v=(["']?)([^"']+)\1/)?.[2];
  assert.ok(clubAssetVersion, "club stylesheet must have an explicit cache-busting version");
  assert.ok(html.includes(\`club.js?v=\${clubAssetVersion}\`));
  assert.ok(worker.includes(\`radin-club-experience.css?v=\${clubAssetVersion}\`));
  assert.ok(worker.includes(\`club.js?v=\${clubAssetVersion}\`));
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
});


test("member journey celebrates only a newly crossed real reward milestone", () => {
  assert.match(club, /crossedNewMilestone/);
  assert.match(club, /earnedTotal > Number\(previous\.earnedTotal\)/);
  assert.match(club, /reachedThreshold > Number\(previous\.reachedThreshold\)/);
  assert.match(club, /club-journey-celebration/);
  assert.match(club, /aria-live", "polite"/);
  assert.match(css, /@keyframes club-journey-celebration-in/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});

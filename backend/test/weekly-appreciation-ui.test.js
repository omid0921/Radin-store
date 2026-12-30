import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../../Customer-pwa/admin/admin/app.js", import.meta.url),
  "utf8"
);
const start = source.indexOf("async function weeklyAppreciationPage()");
const end = source.indexOf("async function clubContentPage()", start);
assert.ok(start >= 0 && end > start, "weekly appreciation admin page must exist");
const page = source.slice(start, end);

test("weekly appreciation candidate list uses server pagination", () => {
  assert.match(page, /feedbackPage=\$\{candidatePage\}&feedbackPageSize=\$\{candidatePageSize\}/);
  assert.match(page, /data-wa-page="prev"/);
  assert.match(page, /data-wa-page="next"/);
  assert.match(page, /currentCandidates = items/);
  assert.doesNotMatch(page, /feedbackPage=1&feedbackPageSize=100/);
});

test("weekly appreciation candidate selection is handled once by delegation", () => {
  assert.match(page, /el\("waCandidates"\)\.addEventListener\("click"/);
  assert.doesNotMatch(page, /querySelectorAll\("\[data-wa-select\]"\)/);
});

test("generic club content editor requires explicit consent for weekly spotlights", () => {
  assert.match(page, /id="ccWeeklyConsentWrap"/);
  assert.match(page, /id="ccWeeklyConsent" type="checkbox"/);
  assert.match(page, /consentConfirmed: el\("ccWeeklyConsent"\)\.checked/);
  assert.match(page, /syncWeeklyConsent\(\)/);
});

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
const contentStart = source.indexOf("async function clubContentPage()");
const contentEnd = source.indexOf("async function clubPointsPage()", contentStart);
assert.ok(contentStart >= 0 && contentEnd > contentStart, "club content editor must exist");
const contentPage = source.slice(contentStart, contentEnd);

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
  assert.match(contentPage, /id="ccWeeklyConsentWrap"/);
  assert.match(contentPage, /id="ccWeeklyConsent" type="checkbox"/);
  assert.match(contentPage, /consentConfirmed: el\("ccWeeklyConsent"\)\.checked/);
  assert.match(contentPage, /syncWeeklyConsent\(\)/);
  assert.match(contentPage, /giftConfirmed: el\("ccWeeklyGiftConfirmed"\)\.checked/);
});


test("weekly appreciation history is paginated so older spotlights remain reachable", () => {
  assert.match(page, /contentPage=\$\{previousPage\}&contentPageSize=\$\{previousPageSize\}/);
  assert.match(page, /data-wa-history-page="prev"/);
  assert.match(page, /data-wa-history-page="next"/);
  assert.match(page, /previousPage = Math\.max\(1,/);
});

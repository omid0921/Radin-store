import test from "node:test";
import assert from "node:assert/strict";
import { extractWeeklyGiftDescription, validateWeeklyAppreciation, validateWeeklySpotlightTypeChange } from "../src/club-weekly-appreciation.js";

test("requires explicit consent for weekly spotlight publication", () => {
  assert.throws(
    () => validateWeeklyAppreciation({ type: "WEEKLY_SPOTLIGHT", status: "DRAFT", requireConsent: true, consentConfirmed: false }),
    error => error.status === 403
  );
});

test("requires stock and budget confirmation when a gift is listed", () => {
  assert.throws(
    () => validateWeeklyAppreciation({
      type: "WEEKLY_SPOTLIGHT",
      status: "DRAFT", requireConsent: true,
      consentConfirmed: true,
      giftDescription: "هدیه واقعی",
      giftConfirmed: false
    }),
    error => error.status === 400
  );
});

test("allows a consented spotlight without a gift", () => {
  assert.equal(validateWeeklyAppreciation({
    type: "WEEKLY_SPOTLIGHT",
    status: "DRAFT", requireConsent: true,
    consentConfirmed: true
  }), true);
});

test("does not affect other club content types", () => {
  assert.equal(validateWeeklyAppreciation({ type: "ARTICLE" }), true);
});

test("requires renewed consent when editing a published weekly spotlight", () => {
  assert.throws(
    () => validateWeeklyAppreciation({ type: "WEEKLY_SPOTLIGHT", status: "PUBLISHED", consentConfirmed: false }),
    error => error.status === 403
  );
  assert.equal(validateWeeklyAppreciation({
    type: "WEEKLY_SPOTLIGHT", status: "PUBLISHED", consentConfirmed: true
  }), true);
});

test("does not require public consent when a weekly spotlight remains a draft", () => {
  assert.equal(validateWeeklyAppreciation({
    type: "WEEKLY_SPOTLIGHT", status: "DRAFT", consentConfirmed: false
  }), true);
});

test("allows archiving a spotlight without reconfirming a previously listed gift", () => {
  assert.equal(validateWeeklyAppreciation({
    type: "WEEKLY_SPOTLIGHT", status: "ARCHIVED",
    giftDescription: "هدیه قبلی", giftConfirmed: false
  }), true);
});

test("extracts a gift description from the public weekly spotlight format", () => {
  assert.equal(
    extractWeeklyGiftDescription("متن معرفی\n\n🎁 قدردانی رادین: کارت هدیه واقعی\n\nپایان"),
    "کارت هدیه واقعی"
  );
});

test("returns no gift description when the weekly spotlight has no gift marker", () => {
  assert.equal(extractWeeklyGiftDescription("یک متن تشکر ساده"), "");
});

test("prevents converting a weekly spotlight into another public content type", () => {
  assert.throws(
    () => validateWeeklySpotlightTypeChange("WEEKLY_SPOTLIGHT", "ARTICLE"),
    error => error.status === 400
  );
  assert.equal(validateWeeklySpotlightTypeChange("WEEKLY_SPOTLIGHT", "WEEKLY_SPOTLIGHT"), true);
  assert.equal(validateWeeklySpotlightTypeChange("ARTICLE", "WEEKLY_SPOTLIGHT"), true);
});

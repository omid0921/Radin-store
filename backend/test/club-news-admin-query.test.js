import test from "node:test";
import assert from "node:assert/strict";
import { buildClubNewsAdminWhere } from "../src/club-news-admin-query.js";

test("فیلتر وضعیت خبر مستقل از شمارش کلی قابل اعمال است", () => {
  assert.deepEqual(buildClubNewsAdminWhere({ status: "PENDING_APPROVAL" }), {
    status: "PENDING_APPROVAL"
  });
});

test("جست‌وجوی خبر عنوان، خلاصه و لینک را بدون حساسیت به بزرگی حروف می‌گردد", () => {
  assert.deepEqual(buildClubNewsAdminWhere({ q: "  radin  " }), {
    OR: [
      { title: { contains: "radin", mode: "insensitive" } },
      { excerpt: { contains: "radin", mode: "insensitive" } },
      { externalUrl: { contains: "radin", mode: "insensitive" } }
    ]
  });
});

test("فیلتر وضعیت و جست‌وجو با هم ترکیب می‌شوند و ورودی خالی بی‌اثر است", () => {
  assert.deepEqual(buildClubNewsAdminWhere({ status: "NEEDS_TRANSLATION", q: " " }), {
    status: "NEEDS_TRANSLATION"
  });
  assert.deepEqual(buildClubNewsAdminWhere({}), {});
});

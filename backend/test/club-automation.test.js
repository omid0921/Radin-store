import test from "node:test";
import assert from "node:assert/strict";
import { runClubAutomation } from "../src/club-automation.js";

test("انتشار و آرشیو خودکار محتوا و فعال‌سازی و بستن نظرسنجی‌ها", async () => {
  const calls = [];
  const makeModel = name => ({
    updateMany: async args => {
      calls.push({ name, args });
      return { count: 2 };
    }
  });
  const prisma = {
    clubAutomationSettings: { findUnique: async () => ({ enabled: true, contentEnabled: true, pollsEnabled: true, contestsEnabled: true, newsEnabled: false }) },
    clubContent: makeModel("content"),
    clubPoll: makeModel("poll"),
    clubContest: makeModel("contest")
  };
  const now = new Date("2026-12-19T10:00:00Z");
  const result = await runClubAutomation(prisma, now);

  assert.deepEqual(result, {
    contentPublished: 2,
    contentArchived: 2,
    pollsPublished: 2,
    pollsClosed: 2,
    contestsPublished: 2,
    contestsClosed: 2
  });
  assert.equal(calls.length, 6);
  assert.equal(calls[0].args.data.status, "PUBLISHED");
  assert.equal(calls[1].args.data.status, "ARCHIVED");
  assert.equal(calls[2].args.data.status, "PUBLISHED");
  assert.equal(calls[3].args.data.status, "CLOSED");
  assert.equal(calls[4].args.data.status, "PUBLISHED");
  assert.equal(calls[5].args.data.status, "CLOSED");
});

test("زمان‌بندی از تاریخ فعلی برای همه عملیات استفاده می‌کند", async () => {
  const calls = [];
  const model = { updateMany: async args => {
    calls.push(args);
    return { count: 0 };
  }};
  const prisma = { clubAutomationSettings: { findUnique: async () => ({ enabled: true, contentEnabled: true, pollsEnabled: true, contestsEnabled: true, newsEnabled: false }) },
    clubContent: model, clubPoll: model, clubContest: model };
  const now = new Date("2026-12-19T10:00:00Z");
  await runClubAutomation(prisma, now);
  assert.equal(calls.length, 6);
  for (const call of calls) {
    const dateFilter = Object.values(call.where).find(
      value => value && typeof value === "object" && "lte" in value
    );
    assert.equal(dateFilter.lte, now);
  }
});

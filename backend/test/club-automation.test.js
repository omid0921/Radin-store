import test from "node:test";
import assert from "node:assert/strict";
import { claimClubAutomationRun, runClubAutomation } from "../src/club-automation.js";

test("automation run claims are shared across API instances and prevent duplicates", async () => {
  const calls = [];
  const tx = {
    $queryRaw: async strings => { calls.push({ type: "lock", sql: strings.join("?") }); },
    clubAutomationSettings: {
      findUnique: async () => ({ id: "global", lastRunAt: null, intervalMinutes: 1 })
    },
    clubAutomationRun: {
      updateMany: async args => { calls.push({ type: "stale", args }); return { count: 0 }; },
      findFirst: async args => { calls.push({ type: "active", args }); return { id: "already-running" }; },
      create: async () => { calls.push({ type: "create" }); throw new Error("must not create a duplicate run"); }
    }
  };
  let transactionOptions;
  const prisma = { $transaction: (callback, options) => { transactionOptions = options; return callback(tx); } };
  const claimed = await claimClubAutomationRun(prisma, new Date("2026-12-27T10:00:00Z"));

  assert.equal(claimed, null);
  assert.equal(transactionOptions.maxWait, 10000);
  assert.equal(transactionOptions.timeout, 10000);
  assert.equal(calls[0].type, "lock");
  assert.match(calls[0].sql, /pg_advisory_xact_lock/);
  assert.match(calls[0].sql, /IS NULL AS lock_result_is_null/);
  assert.ok(calls.some(call => call.type === "active"));
  assert.equal(calls.some(call => call.type === "create"), false);
});

test("automation run claim creates a run when no other instance owns one", async () => {
  const calls = [];
  const startedAt = new Date("2026-12-27T10:00:00Z");
  const tx = {
    $queryRaw: async () => {},
    clubAutomationSettings: { findUnique: async () => ({ id: "global", lastRunAt: null, intervalMinutes: 1 }) },
    clubAutomationRun: {
      updateMany: async () => ({ count: 0 }),
      findFirst: async () => null,
      create: async args => { calls.push(args); return { id: "claimed-run" }; }
    }
  };
  const prisma = { $transaction: callback => callback(tx) };
  const claimed = await claimClubAutomationRun(prisma, startedAt);

  assert.equal(claimed.id, "claimed-run");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].data.status, "RUNNING");
  assert.equal(calls[0].data.startedAt, startedAt);
});

test("automation run claim respects the configured completion interval", async () => {
  let activeCheckCalled = false;
  const startedAt = new Date("2026-12-27T10:00:00Z");
  const tx = {
    $queryRaw: async () => {},
    clubAutomationSettings: {
      findUnique: async () => ({
        id: "global",
        lastRunAt: new Date(startedAt.getTime() - 30_000),
        intervalMinutes: 5
      })
    },
    clubAutomationRun: {
      updateMany: async () => ({ count: 0 }),
      findFirst: async () => { activeCheckCalled = true; return null; },
      create: async () => { throw new Error("must respect the interval"); }
    }
  };
  const prisma = { $transaction: callback => callback(tx) };
  const claimed = await claimClubAutomationRun(prisma, startedAt);

  assert.equal(claimed, null);
  assert.equal(activeCheckCalled, false);
});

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

test("حداقل فاصله اجرای باشگاه یک ساعت است و تنظیم قدیمی اصلاح می‌شود", async () => {
  const startedAt = new Date("2026-12-27T12:00:00Z");
  let updated = null;
  let activeCheckCalled = false;
  const tx = {
    $queryRaw: async () => {},
    clubAutomationSettings: {
      findUnique: async () => ({
        id: "global",
        lastRunAt: new Date(startedAt.getTime() - 30 * 60_000),
        intervalMinutes: 1
      }),
      update: async args => { updated = args; return {}; }
    },
    clubAutomationRun: {
      updateMany: async () => ({ count: 0 }),
      findFirst: async () => { activeCheckCalled = true; return null; },
      create: async () => { throw new Error("نباید پیش از یک ساعت اجرای جدید ساخته شود."); }
    }
  };
  const prisma = { $transaction: callback => callback(tx) };
  const claimed = await claimClubAutomationRun(prisma, startedAt);
  assert.equal(claimed, null);
  assert.equal(activeCheckCalled, false);
  assert.deepEqual(updated, {
    where: { id: "global" },
    data: { intervalMinutes: 60 }
  });
});

test("قوانین پیش‌فرض فعالیت پیش از رد اجرای زودهنگام ساخته می‌شوند", async () => {
  const startedAt = new Date("2026-12-29T12:00:00Z");
  const upserts = [];
  const tx = {
    $queryRaw: async () => {},
    clubAutomationSettings: {
      findUnique: async () => ({
        id: "global",
        lastRunAt: new Date(startedAt.getTime() - 10 * 60_000),
        intervalMinutes: 60
      }),
      update: async () => ({})
    },
    clubAutomationRun: {
      updateMany: async () => ({ count: 0 }),
      findFirst: async () => null,
      create: async () => { throw new Error("اجرای جدید نباید ساخته شود."); }
    }
  };
  const prisma = {
    $transaction: callback => callback(tx),
    clubPointRule: {
      findMany: async () => [],
      upsert: async args => { upserts.push(args); return args.create; }
    },
    staff: { findFirst: async () => ({ id: "owner-1" }) }
  };
  const claimed = await claimClubAutomationRun(prisma, startedAt);
  assert.equal(claimed, null);
  assert.equal(upserts.length, 3);
  assert.ok(upserts.every(item => item.create.enabled === true));
});

test("در صورت خالی بودن بخش‌های اصلی باشگاه، اجرای اولیه از محدودیت یک‌ساعته عبور می‌کند", async () => {
  const startedAt = new Date("2026-12-29T12:00:00Z");
  const tx = {
    $queryRaw: async () => {},
    clubAutomationSettings: {
      findUnique: async () => ({
        id: "global", enabled: true, contentEnabled: true,
        pollsEnabled: true, contestsEnabled: true,
        lastRunAt: new Date(startedAt.getTime() - 10 * 60_000),
        intervalMinutes: 60
      })
    },
    clubContent: { count: async () => 0 },
    clubPoll: { count: async () => 0 },
    clubContest: { count: async () => 0 },
    clubAutomationRun: {
      updateMany: async () => ({ count: 0 }),
      findFirst: async () => null,
      create: async () => ({ id: "bootstrap-run" })
    }
  };
  const prisma = { $transaction: callback => callback(tx) };
  const claimed = await claimClubAutomationRun(prisma, startedAt);
  assert.equal(claimed.id, "bootstrap-run");
});

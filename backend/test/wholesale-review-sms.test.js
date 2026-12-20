import test from "node:test";
import assert from "node:assert/strict";
import { createWholesaleReviewSmsWorker } from "../src/wholesale-review-sms.js";

const fixedNow = new Date("2026-12-15T18:00:00.000Z");

function makeHarness(initialRows, sendSms = async () => ({ id: "sms-123" }), claimAllowed = true) {
  const rows = structuredClone(initialRows);
  const sent = [];
  const errors = [];

  const prisma = {
    wholesaleApplication: {
      async findMany(args) {
        assert.equal(args.where.reviewSmsStatus, "PENDING");
        assert.deepEqual(args.where.status.in, ["APPROVED", "REJECTED"]);
        assert.equal(args.take, 50);
        assert.equal(args.select.adminNote, undefined);
        return rows.map(row => ({ ...row }));
      },

      async updateMany(args) {
        const row = rows.find(item => item.id === args.where.id);
        if (!row) return { count: 0 };

        if (args.data.reviewSmsAttempts?.increment) {
          if (!claimAllowed ||
              row.status !== args.where.status ||
              row.reviewSmsStatus !== "PENDING" ||
              row.reviewSmsAttempts !== args.where.reviewSmsAttempts) {
            return { count: 0 };
          }

          row.reviewSmsAttempts += args.data.reviewSmsAttempts.increment;
          row.reviewSmsNextAttemptAt = args.data.reviewSmsNextAttemptAt;
          return { count: 1 };
        }

        if (row.reviewSmsStatus !== args.where.reviewSmsStatus ||
            row.reviewSmsAttempts !== args.where.reviewSmsAttempts) {
          return { count: 0 };
        }

        Object.assign(row, args.data);
        return { count: 1 };
      }
    }
  };

  const worker = createWholesaleReviewSmsWorker({
    prisma,
    sendSms: async (...args) => {
      sent.push(args);
      return sendSms(...args);
    },
    logger: { error: (...args) => errors.push(args) },
    clock: () => new Date(fixedNow)
  });

  return { worker, rows, sent, errors };
}

function application(overrides = {}) {
  return {
    id: "app-1",
    mobile: "09123456789",
    fullName: "آزمایش مشتری",
    type: "CASH",
    status: "APPROVED",
    reviewSmsAttempts: 0,
    reviewSmsStatus: "PENDING",
    reviewSmsNextAttemptAt: fixedNow,
    ...overrides
  };
}

test("approval sends SMS and stores provider result", async () => {
  const h = makeHarness([application()]);
  await h.worker();

  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0][0], "+989123456789");
  assert.match(h.sent[0][1], /تأیید شد/);
  assert.equal(h.rows[0].reviewSmsStatus, "SENT");
  assert.equal(h.rows[0].reviewSmsProviderId, "sms-123");
  assert.equal(h.rows[0].reviewSmsNextAttemptAt, null);
});

test("credit approval clearly says cheque and credit privileges are not activated", async () => {
  const h = makeHarness([application({ type: "CREDIT" })]);
  await h.worker();

  assert.match(h.sent[0][1], /به‌معنای فعال‌شدن اعتبار یا مجوز خرید چکی نیست/);
});

test("rejection sends a neutral message without internal admin notes", async () => {
  const h = makeHarness([
    application({ status: "REJECTED", adminNote: "یادداشت محرمانه مدیریت" })
  ]);
  await h.worker();

  assert.equal(h.sent.length, 1);
  assert.match(h.sent[0][1], /تأیید نشد/);
  assert.doesNotMatch(h.sent[0][1], /یادداشت محرمانه مدیریت/);
  assert.equal(h.rows[0].reviewSmsStatus, "SENT");
});

test("failed send remains pending and schedules retry after 15 minutes", async () => {
  const h = makeHarness(
    [application()],
    async () => { throw new Error("gateway unavailable\nretry"); }
  );
  await h.worker();

  assert.equal(h.rows[0].reviewSmsStatus, "PENDING");
  assert.equal(h.rows[0].reviewSmsAttempts, 1);
  assert.equal(
    h.rows[0].reviewSmsNextAttemptAt.getTime(),
    fixedNow.getTime() + 15 * 60 * 1000
  );
  assert.equal(
    h.rows[0].reviewSmsLastError,
    "ارسال پیامک ناموفق بود؛ جزئیات فنی ذخیره نشده است."
  );
  assert.doesNotMatch(
    h.rows[0].reviewSmsLastError,
    /gateway unavailable|retry/
  );
});

test("eighth failed attempt becomes FAILED and stops automatic retries", async () => {
  const h = makeHarness(
    [application({ reviewSmsAttempts: 7 })],
    async () => { throw new Error("gateway unavailable"); }
  );
  await h.worker();

  assert.equal(h.rows[0].reviewSmsAttempts, 8);
  assert.equal(h.rows[0].reviewSmsStatus, "FAILED");
  assert.equal(h.rows[0].reviewSmsNextAttemptAt, null);
});

test("invalid mobile is marked FAILED without calling SMS gateway", async () => {
  const h = makeHarness([application({ mobile: "12345" })]);
  await h.worker();

  assert.equal(h.sent.length, 0);
  assert.equal(h.rows[0].reviewSmsStatus, "FAILED");
  assert.equal(h.rows[0].reviewSmsNextAttemptAt, null);
});

test("application is not sent when atomic claim fails", async () => {
  const h = makeHarness([application()], async () => ({ id: "unused" }), false);
  await h.worker();

  assert.equal(h.sent.length, 0);
  assert.equal(h.rows[0].reviewSmsAttempts, 0);
  assert.equal(h.rows[0].reviewSmsStatus, "PENDING");
});

test("failure for one application does not stop processing the next", async () => {
  let calls = 0;

  const h = makeHarness(
    [
      application({ id: "app-1" }),
      application({ id: "app-2", mobile: "09123456780" })
    ],
    async () => {
      calls++;
      if (calls === 1) throw new Error("temporary gateway failure");
      return { id: "sms-second" };
    }
  );

  await h.worker();

  assert.equal(calls, 2);
  assert.equal(h.rows[0].reviewSmsStatus, "PENDING");
  assert.equal(h.rows[1].reviewSmsStatus, "SENT");
  assert.equal(h.rows[1].reviewSmsProviderId, "sms-second");
});

test("two concurrent workers send only one SMS for the same application", async () => {
  let calls = 0;
  const h = makeHarness(
    [application()],
    async () => {
      calls++;
      await new Promise(resolve => setTimeout(resolve, 20));
      return { id: "sms-concurrent" };
    }
  );

  await Promise.all([h.worker(), h.worker()]);

  assert.equal(calls, 1);
  assert.equal(h.sent.length, 1);
  assert.equal(h.rows[0].reviewSmsAttempts, 1);
  assert.equal(h.rows[0].reviewSmsStatus, "SENT");
  assert.equal(h.rows[0].reviewSmsProviderId, "sms-concurrent");
});

test("database persistence failure after SMS delivery is logged safely", async () => {
  const row = application();
  let updates = 0;
  let sends = 0;
  const errors = [];

  const prisma = {
    wholesaleApplication: {
      async findMany() {
        return [{ ...row }];
      },
      async updateMany(args) {
        updates++;

        if (updates === 1) {
          row.reviewSmsAttempts++;
          row.reviewSmsNextAttemptAt = args.data.reviewSmsNextAttemptAt;
          return { count: 1 };
        }

        throw new Error("simulated database failure");
      }
    }
  };

  const worker = createWholesaleReviewSmsWorker({
    prisma,
    sendSms: async () => {
      sends++;
      return { id: "sms-delivered" };
    },
    logger: { error: (...args) => errors.push(args) },
    clock: () => new Date(fixedNow)
  });

  await worker();

  assert.equal(sends, 1);
  assert.equal(row.reviewSmsStatus, "PENDING");
  assert.equal(row.reviewSmsAttempts, 1);
  assert.equal(errors.length, 1);
  assert.match(errors[0][0], /احتمال ارسال تکراری/);
  assert.doesNotMatch(JSON.stringify(errors), /sms-delivered/);
});

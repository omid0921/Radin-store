import test from "node:test";
import assert from "node:assert/strict";
import {
  archiveClubNewsItem,
  publishClubNewsItem,
  rejectClubNewsItem,
  saveClubNewsTranslation
} from "../src/club-news-workflow.js";

const now = new Date("2026-12-29T10:00:00Z");
const baseItem = (status = "PENDING_APPROVAL") => ({
  id: "news-1",
  status,
  updatedAt: now,
  externalUrl: "https://news.example/item-1",
  translatedTitle: "عنوان فارسی خبر",
  translatedSummary: "خلاصه فارسی و دقیق خبر",
  translatedBody: "متن فارسی بازنویسی‌شده و دقیق خبر با توضیح کافی.",
  imageUrl: null,
  source: { name: "منبع خبری" }
});

test("انتشار خبر، وضعیت را شرطی تغییر می‌دهد و محتوا را فقط یک بار می‌سازد", async () => {
  const item = baseItem();
  let created;
  const tx = {
    clubNewsItem: {
      findUnique: async () => item,
      updateMany: async args => {
        assert.equal(args.where.status, "PENDING_APPROVAL");
        assert.equal(args.where.updatedAt, now);
        assert.equal(args.data.status, "PUBLISHED");
        return { count: 1 };
      }
    },
    clubContent: {
      findFirst: async () => null,
      create: async args => { created = args.data; return args.data; }
    }
  };
  const prisma = {
    $transaction: async (callback, options) => {
      assert.equal(options.isolationLevel, "Serializable");
      return callback(tx);
    }
  };
  const result = await publishClubNewsItem(prisma, item.id, "owner-1", now);
  assert.equal(result.type, "AUTO_NEWS");
  assert.equal(result.status, "PUBLISHED");
  assert.equal(result.createdById, "owner-1");
  assert.equal(created.sourceUrl, item.externalUrl);
});

test("انتشار هم‌زمان یا خبر تکراری، محتوای دوم ایجاد نمی‌کند", async () => {
  const item = baseItem();
  let createCalls = 0;
  const tx = {
    clubNewsItem: {
      findUnique: async () => item,
      updateMany: async () => ({ count: 0 })
    },
    clubContent: {
      findFirst: async () => null,
      create: async () => { createCalls++; }
    }
  };
  const prisma = { $transaction: async callback => callback(tx) };
  await assert.rejects(
    () => publishClubNewsItem(prisma, item.id, "owner-1", now),
    error => error.status === 409
  );
  assert.equal(createCalls, 0);

  tx.clubNewsItem.updateMany = async () => ({ count: 1 });
  tx.clubContent.findFirst = async () => ({ id: "already-published" });
  await assert.rejects(
    () => publishClubNewsItem(prisma, item.id, "owner-1", now),
    error => error.status === 409
  );
  assert.equal(createCalls, 0);
});

test("خبر منتشرشده یا تغییرکرده قابل رد کردن نیست", async () => {
  let updateCalls = 0;
  const prisma = {
    clubNewsItem: {
      findUnique: async () => baseItem("PUBLISHED"),
      updateMany: async () => { updateCalls++; return { count: 1 }; }
    }
  };
  await assert.rejects(
    () => rejectClubNewsItem(prisma, "news-1", now),
    error => error.status === 409
  );
  assert.equal(updateCalls, 0);
});

test("بایگانی خبر، هم خبر و هم محتوای منتشرشده را در یک تراکنش بایگانی می‌کند", async () => {
  const item = baseItem("PUBLISHED");
  let newsUpdate;
  let contentUpdate;
  const tx = {
    clubNewsItem: {
      findUnique: async () => ({ ...item, status: newsUpdate?.data.status || item.status }),
      updateMany: async args => { newsUpdate = args; return { count: 1 }; }
    },
    clubContent: {
      updateMany: async args => { contentUpdate = args; return { count: 1 }; }
    }
  };
  const prisma = {
    $transaction: async (callback, options) => {
      assert.equal(options.isolationLevel, "Serializable");
      return callback(tx);
    }
  };
  const result = await archiveClubNewsItem(prisma, item.id, now);
  assert.equal(newsUpdate.data.status, "ARCHIVED");
  assert.equal(contentUpdate.where.type, "AUTO_NEWS");
  assert.equal(contentUpdate.data.status, "ARCHIVED");
  assert.equal(result.status, "ARCHIVED");
});

test("ویرایش ترجمه در صورت تغییر هم‌زمان، به‌جای بازنویسی خبر متوقف می‌شود", async () => {
  const prisma = {
    clubNewsItem: {
      findUnique: async () => baseItem(),
      updateMany: async () => ({ count: 0 })
    }
  };
  await assert.rejects(
    () => saveClubNewsTranslation(prisma, "news-1", {
      translatedTitle: "عنوان فارسی خبر",
      translatedSummary: "خلاصه فارسی و دقیق خبر",
      translatedBody: "متن فارسی بازنویسی‌شده و دقیق خبر با توضیح کافی."
    }),
    error => error.status === 409
  );
});

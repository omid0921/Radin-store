import test from "node:test";
import assert from "node:assert/strict";
import { collectClubNews } from "../src/club-news-service.js";

function fakePrisma() {
  const sources = new Map();
  const stored = new Map();
  let nextId = 1;

  return {
    sources,
    stored,
    clubNewsSource: {
      async upsert({ where, create, update }) {
        let row = sources.get(where.key);
        if (!row) {
          row = { id: `source-${nextId++}`, ...create };
          sources.set(where.key, row);
        } else {
          Object.assign(row, update);
        }
        return row;
      },
      async update({ where, data }) {
        const row = [...sources.values()].find(x => x.id === where.id);
        for (const [key, value] of Object.entries(data)) {
          if (value && typeof value === "object" && "increment" in value) {
            row[key] = (row[key] || 0) + value.increment;
          } else {
            row[key] = value;
          }
        }
        return row;
      }
    },
    clubNewsItem: {
      async createMany({ data }) {
        let count = 0;
        for (const item of data) {
          if (stored.has(item.externalUrl)) continue;
          stored.set(item.externalUrl, item);
          count++;
        }
        return { count };
      },
      async updateMany({ where, data }) {
        const row = stored.get(where.externalUrl);
        if (!row || row.sourceId !== where.sourceId || row.imageUrl !== null) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }
    }
  };
}

test("خبرهای دریافت‌شده ذخیره و منبع به‌روزرسانی می‌شود", async () => {
  const prisma = fakePrisma();
  const source = {
    key: "test",
    name: "منبع آزمایشی",
    url: "https://example.com/rss",
    host: "example.com",
    enabled: true
  };

  const report = await collectClubNews(prisma, {
    sources: [source],
    async fetchItems() {
      return [
        {
          url: "https://example.com/a",
          title: "خبر آزمایشی",
          excerpt: "متن خبر",
          imageUrl: null,
          publishedAt: null
        }
      ];
    }
  });

  assert.equal(report.inserted, 1);
  assert.equal(prisma.stored.size, 1);
  assert.equal([...prisma.stored.values()][0].status, "NEEDS_TRANSLATION");
  assert.ok(prisma.sources.get("test").lastSuccessAt);
});

test("اجرای دوباره خبر تکراری را دوباره ذخیره نمی‌کند", async () => {
  const prisma = fakePrisma();
  const source = {
    key: "test",
    name: "منبع آزمایشی",
    url: "https://example.com/rss",
    host: "example.com",
    enabled: true
  };

  const options = {
    sources: [source],
    async fetchItems() {
      return [{
        url: "https://example.com/a",
        title: "خبر",
        excerpt: "",
        imageUrl: null,
        publishedAt: null
      }];
    }
  };

  await collectClubNews(prisma, options);
  const second = await collectClubNews(prisma, options);

  assert.equal(prisma.stored.size, 1);
  assert.equal(second.inserted, 0);
});

test("خرابی یک منبع مانع ثبت خطای آن نمی‌شود", async () => {
  const prisma = fakePrisma();
  const report = await collectClubNews(prisma, {
    sources: [{
      key: "broken",
      name: "منبع قطع‌شده",
      url: "https://example.com/rss",
      host: "example.com",
      enabled: true
    }],
    async fetchItems() {
      throw new Error("اتصال برقرار نشد");
    }
  });

  assert.equal(report.sourcesFailed, 1);
  assert.match(prisma.sources.get("broken").lastError, /اتصال/);
  assert.equal(prisma.sources.get("broken").consecutiveFailures, 1);
});

test("منابع غیرفعال دریافت نمی‌شوند", async () => {
  const prisma = fakePrisma();
  const report = await collectClubNews(prisma, {
    sources: [{
      key: "off",
      name: "غیرفعال",
      url: "https://example.com/rss",
      host: "example.com",
      enabled: false
    }]
  });

  assert.equal(report.sourcesChecked, 0);
  assert.equal(prisma.sources.size, 0);
});

test("منبعی که در پنل مدیریت غیرفعال شده دریافت نمی‌شود", async () => {
  const prisma = fakePrisma();
  prisma.sources.set("off", {
    id: "source-off",
    key: "off",
    name: "منبع خاموش",
    url: "https://example.com/rss",
    host: "example.com",
    enabled: false
  });

  let fetched = false;
  const report = await collectClubNews(prisma, {
    sources: [{
      key: "off",
      name: "منبع خاموش",
      url: "https://example.com/rss",
      host: "example.com",
      enabled: true
    }],
    async fetchItems() {
      fetched = true;
      return [];
    }
  });

  assert.equal(fetched, false);
  assert.equal(report.sourcesChecked, 1);
  assert.equal(report.sourcesSucceeded, 0);
  assert.equal(prisma.sources.get("off").enabled, false);
});


test("تصویر خبرهای قدیمیِ بدون عکس در دریافت بعدی تکمیل می‌شود", async () => {
  const prisma = fakePrisma();
  const source = {
    key: "test",
    name: "منبع آزمایشی",
    url: "https://example.com/rss",
    host: "example.com",
    enabled: true
  };
  let imageUrl = null;
  const options = {
    sources: [source],
    minIntervalMs: 0,
    async fetchItems() {
      return [{
        url: "https://example.com/with-image",
        title: "خبر قدیمی",
        excerpt: "متن خبر",
        imageUrl,
        publishedAt: null
      }];
    }
  };

  await collectClubNews(prisma, options);
  imageUrl = "https://images.examplecdn.com/old-story.webp";
  const report = await collectClubNews(prisma, options);

  assert.equal(report.inserted, 0);
  assert.equal(report.imagesBackfilled, 1);
  assert.equal(prisma.stored.get("https://example.com/with-image").imageUrl, imageUrl);
});

import test from "node:test";
import assert from "node:assert/strict";
import { parseClubNewsTranslationOutput, translateClubNewsBatch } from "../src/club-news-translation.js";

test("خروجی JSON ترجمه با قالب کد و فقط شناسه‌های درخواستی پذیرفته می‌شود", () => {
  const result = parseClubNewsTranslationOutput(
    '```json\n{"items":[{"id":"a","translatedTitle":"عنوان فارسی خبر","translatedSummary":"خلاصه فارسی و دقیق خبر","translatedBody":"متن فارسی بازنویسی‌شده و دقیق خبر با توضیح کافی."},{"id":"extra","translatedTitle":"عنوان فارسی","translatedSummary":"خلاصه فارسی","translatedBody":"متن فارسی کافی و کامل."}]}\n```',
    ["a"]
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "a");
});

test("ترجمه ناقص یا فاقد متن فارسی منتشرشدنی نیست", () => {
  const result = parseClubNewsTranslationOutput({
    items: [
      { id:"a", translatedTitle:"English title", translatedSummary:"خلاصه فارسی کافی", translatedBody:"متن فارسی کافی برای خبر" },
      { id:"b", translatedTitle:"عنوان فارسی", translatedSummary:"کوتاه", translatedBody:"متن فارسی کافی برای خبر" },
      { id:"c", translatedTitle:"عنوان فارسی خبر", translatedSummary:"خلاصه فارسی مناسب خبر", translatedBody:"متن فارسی بازنویسی‌شده و دقیق خبر با توضیح کافی." }
    ]
  }, ["a","b","c"]);
  assert.deepEqual(result.map(item => item.id), ["c"]);
});

test("پاسخ بدون JSON یا فهرست ترجمه‌ها رد می‌شود", () => {
  assert.throws(() => parseClubNewsTranslationOutput("ترجمه آماده است", ["a"]));
  assert.throws(() => parseClubNewsTranslationOutput('{"data":[]}', ["a"]));
});

test("ترجمه دسته‌ای فقط خبرهای نیازمند ترجمه را برای تأیید ذخیره می‌کند", async () => {
  const previous = {
    base: process.env.NEON_AI_GATEWAY_BASE_URL,
    token: process.env.NEON_AI_GATEWAY_TOKEN,
    model: process.env.RADIN_AI_MODEL
  };
  process.env.NEON_AI_GATEWAY_BASE_URL = "https://gateway.example";
  process.env.NEON_AI_GATEWAY_TOKEN = "test-token";
  process.env.RADIN_AI_MODEL = "test-model";
  const updates = [];
  const prisma = {
    clubNewsItem: {
      findMany: async args => {
        assert.equal(args.where.status, "NEEDS_TRANSLATION");
        assert.equal(args.take, 5);
        return [{ id:"a", title:"Source title", excerpt:"Source excerpt" }];
      },
      updateMany: async args => { updates.push(args); return { count: 1 }; },
      count: async () => 4
    }
  };
  try {
    const result = await translateClubNewsBatch(prisma, {
      limit: 50,
      fetchImpl: async (url, options) => {
        assert.equal(url, "https://gateway.example/v1/chat/completions");
        assert.equal(options.headers.Authorization, "Bearer test-token");
        const body = JSON.parse(options.body);
        assert.equal(body.model, "test-model");
        assert.equal(body.max_completion_tokens, 3500);
        return new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ items: [{
            id:"a",
            translatedTitle:"عنوان فارسی خبر",
            translatedSummary:"خلاصه فارسی و دقیق خبر",
            translatedBody:"متن فارسی بازنویسی‌شده و دقیق خبر با توضیح کافی."
          }] }) } }]
        }), { status: 200, headers: { "Content-Type":"application/json" } });
      }
    });
    assert.equal(result.translated, 1);
    assert.equal(result.remaining, 4);
    assert.equal(updates[0].where.status, "NEEDS_TRANSLATION");
    assert.equal(updates[0].data.status, "PENDING_APPROVAL");
  } finally {
    if (previous.base === undefined) delete process.env.NEON_AI_GATEWAY_BASE_URL;
    else process.env.NEON_AI_GATEWAY_BASE_URL = previous.base;
    if (previous.token === undefined) delete process.env.NEON_AI_GATEWAY_TOKEN;
    else process.env.NEON_AI_GATEWAY_TOKEN = previous.token;
    if (previous.model === undefined) delete process.env.RADIN_AI_MODEL;
    else process.env.RADIN_AI_MODEL = previous.model;
  }
});

test("درگاه بدون اعتبار، خطای روشن می‌دهد و هیچ خبر را تغییر نمی‌دهد", async () => {
  const previous = {
    base: process.env.NEON_AI_GATEWAY_BASE_URL,
    token: process.env.NEON_AI_GATEWAY_TOKEN,
    model: process.env.RADIN_AI_MODEL
  };
  process.env.NEON_AI_GATEWAY_BASE_URL = "https://gateway.example";
  process.env.NEON_AI_GATEWAY_TOKEN = "test-token";
  delete process.env.RADIN_AI_MODEL;
  const updates = [];
  const prisma = {
    clubNewsItem: {
      findMany: async () => [{ id:"a", title:"عنوان", excerpt:"خلاصه" }],
      updateMany: async args => { updates.push(args); return { count: 1 }; },
      count: async () => 1
    }
  };
  try {
    await assert.rejects(() => translateClubNewsBatch(prisma, {
      fetchImpl: async (_url, options) => {
        const body = JSON.parse(options.body);
        assert.equal(body.model, "gpt-5-mini");
        assert.equal(body.max_completion_tokens, 3500);
        return new Response(JSON.stringify({
        error: { unavailable_reason: "paid_plan_required" }
      }), { status: 403, headers: { "Content-Type":"application/json" } });
      }
    }), /اعتبار درگاه هوش مصنوعی فعال نیست/);
    assert.equal(updates.length, 0);
  } finally {
    if (previous.base === undefined) delete process.env.NEON_AI_GATEWAY_BASE_URL;
    else process.env.NEON_AI_GATEWAY_BASE_URL = previous.base;
    if (previous.token === undefined) delete process.env.NEON_AI_GATEWAY_TOKEN;
    else process.env.NEON_AI_GATEWAY_TOKEN = previous.token;
    if (previous.model === undefined) delete process.env.RADIN_AI_MODEL;
    else process.env.RADIN_AI_MODEL = previous.model;
  }
});

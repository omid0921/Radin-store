import { collectClubNews } from "./club-news-service.js";
import { ensureDefaultClubActivityRules } from "./club-activity-rules.js";
import { chooseClubContest, buildClubContest } from "./club-contest-bank.js";
import { chooseClubPoll, buildClubPoll } from "./club-poll-bank.js";
import { chooseClubProduct, buildClubProductContent } from "./club-product-content.js";
import { dailyClubContent, clubContentDayRange } from "./club-content-bank.js";
export async function runClubAutomation(prisma, now = new Date()) {
  const settings = await prisma.clubAutomationSettings?.findUnique?.({
    where: { id: "global" }
  });
  const config = settings || {
    enabled: true, contentEnabled: true,
    pollsEnabled: true, contestsEnabled: true, newsEnabled: true
  };

  if (!config.enabled) return { skipped: true };

  const result = {};
  if (config.contentEnabled) {
    // معرفی روزانه یک محصول فعال و دارای موجودی واقعی
    if (prisma.product?.findMany && prisma.clubContent?.findMany && prisma.clubContent?.create) {
      const range = clubContentDayRange(now);
      const existingGadget = await prisma.clubContent.findFirst({
        where: { type: "AUTO_GADGET", createdAt: range }
      });
      if (!existingGadget) {
        const owner = await prisma.staff.findFirst({
          where: { role: "OWNER", isActive: true },
          select: { id: true }
        });
        if (owner) {
          const recent = await prisma.clubContent.findMany({
            where: {
              type: "AUTO_GADGET",
              createdAt: { gte: new Date(now.getTime() - 14 * 86400000) }
            },
            select: { title: true }
          });
          const products = await prisma.product.findMany({
            where: {
              isActive: true,
              variants: { some: { isActive: true, stockQuantity: { gt: 0 } } }
            },
            orderBy: { updatedAt: "desc" },
            take: 100,
            select: {
              id: true, name: true, brand: true, description: true,
              imageUrl: true, images: true, isActive: true,
              variants: {
                where: { isActive: true, stockQuantity: { gt: 0 } },
                select: { title: true, stockQuantity: true, isActive: true }
              }
            }
          });
          const product = chooseClubProduct(products, recent.map(x => x.title), now);
          if (product) {
            const content = buildClubProductContent(product);
            await prisma.clubContent.create({
              data: {
                ...content,
                status: "PUBLISHED",
                publishedAt: now,
                audience: "ALL",
                featured: false,
                sourceName: "موجودی فروشگاه رادین",
                expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
                createdById: owner.id
              }
            });
            result.autoGadgetCreated = 1;
          }
        }
      }
    }

    // انتشار یک محتوای آموزشی در روز، فقط با حساب مالک فعال
    if (prisma.staff?.findFirst && prisma.clubContent?.findFirst && prisma.clubContent?.create) {
      const range = clubContentDayRange(now);
      const existing = await prisma.clubContent.findFirst({
        where: { type: "AUTO_TIP", createdAt: range }
      });
      if (!existing) {
        const owner = await prisma.staff.findFirst({
          where: { role: "OWNER", isActive: true },
          select: { id: true }
        });
        if (owner) {
          const article = dailyClubContent(now);
          await prisma.clubContent.create({
            data: {
              title: article.title,
              summary: article.summary,
              body: article.body,
              type: "AUTO_TIP",
              status: "PUBLISHED",
              publishedAt: now,
              audience: "ALL",
              featured: false,
              sourceName: "بانک آموزشی رادین",
              createdById: owner.id
            }
          });
          result.autoContentCreated = 1;
        }
      }
    }
    const published = await prisma.clubContent.updateMany({
      where: { status: "SCHEDULED", scheduledAt: { not: null, lte: now } },
      data: { status: "PUBLISHED", publishedAt: now }
    });
    const archived = await prisma.clubContent.updateMany({
      where: { status: "PUBLISHED", expiresAt: { not: null, lte: now } },
      data: { status: "ARCHIVED" }
    });
    result.contentPublished = published.count || 0;
    result.contentArchived = archived.count || 0;
  }

  if (config.pollsEnabled) {
    // ایجاد خودکار نظرسنجی دوره‌ای؛ در صورت تکراری بودن، انتشار انجام نمی‌شود.
    if (prisma.clubPoll?.findFirst && prisma.clubPoll?.findMany && prisma.clubPoll?.create) {
      const day = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000);
      const range = clubContentDayRange(now);
      const existingPoll = await prisma.clubPoll.findFirst({
        where: { createdAt: range }
      });
      const pollCount = prisma.clubPoll.count ? await prisma.clubPoll.count() : 0;
      if (!existingPoll && (pollCount === 0 || day % 3 === 0)) {
        const recent = await prisma.clubPoll.findMany({
          where: { createdAt: { gte: new Date(now.getTime() - 30 * 86400000) } },
          select: { title: true }
        });
        const poll = chooseClubPoll(recent.map(x => x.title), now);
        if (poll) {
          const data = buildClubPoll(poll);
          await prisma.clubPoll.create({
            data: {
              ...data,
              startsAt: now,
              endsAt: new Date(now.getTime() + 48 * 60 * 60 * 1000)
            }
          });
          result.autoPollCreated = 1;
        }
      }
    }

    const published = await prisma.clubPoll.updateMany({
      where: { status: "DRAFT", startsAt: { not: null, lte: now } },
      data: { status: "PUBLISHED" }
    });
    const closed = await prisma.clubPoll.updateMany({
      where: { status: "PUBLISHED", endsAt: { not: null, lte: now } },
      data: { status: "CLOSED" }
    });
    result.pollsPublished = published.count || 0;
    result.pollsClosed = closed.count || 0;
  }

  if (config.contestsEnabled) {
    // ساخت خودکار مسابقه دوره‌ای از بانک سؤال
    if (prisma.clubContest?.findFirst && prisma.clubContest?.findMany && prisma.clubContest?.create) {
      const day = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000);
      const range = clubContentDayRange(now);
      const existingContest = await prisma.clubContest.findFirst({
        where: { createdAt: range }
      });
      const contestCount = prisma.clubContest.count ? await prisma.clubContest.count() : 0;
      if (!existingContest && (contestCount === 0 || day % 3 === 1)) {
        const recent = await prisma.clubContest.findMany({
          where: { createdAt: { gte: new Date(now.getTime() - 30 * 86400000) } },
          select: { title: true }
        });
        const contest = chooseClubContest(recent.map(x => x.title), now);
        if (contest) {
          await prisma.clubContest.create({
            data: {
              ...buildClubContest(contest),
              startsAt: now,
              endsAt: new Date(now.getTime() + 24 * 60 * 60 * 1000)
            }
          });
          result.autoContestCreated = 1;
        }
      }
    }

    const published = await prisma.clubContest.updateMany({
      where: { status: "DRAFT", startsAt: { not: null, lte: now } },
      data: { status: "PUBLISHED" }
    });
    const closed = await prisma.clubContest.updateMany({
      where: { status: "PUBLISHED", endsAt: { not: null, lte: now } },
      data: { status: "CLOSED" }
    });
    result.contestsPublished = published.count || 0;
    result.contestsClosed = closed.count || 0;
  }

  if (config.newsEnabled !== false) {
    try {
      result.newsCollection = await collectClubNews(prisma, {
        minIntervalMs: 6 * 60 * 60 * 1000,
        timeoutMs: 12000,
        maxItems: 30,
        freshnessFilter: true,
        maxAgeDays: 14,
        maxFutureHours: 24
      });
    } catch (error) {
      result.newsCollectionError = String(error?.message || "خطای دریافت خبر").slice(0, 500);
      console.error("[Radin Club] خطای دریافت خبر:", result.newsCollectionError);
    }
  }

  return result;
}

const CLUB_AUTOMATION_STALE_RUN_MS = 30 * 60 * 1000;

export async function claimClubAutomationRun(prisma, startedAt = new Date()) {
  if (prisma.clubPointRule?.findMany && prisma.staff?.findFirst) {
    await ensureDefaultClubActivityRules(prisma);
  }
  return prisma.$transaction(async tx => {
    // The transaction-scoped lock serializes claims across every API instance.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('radin-club-automation'), hashtext('global')) IS NULL AS lock_result_is_null`;

    const staleBefore = new Date(startedAt.getTime() - CLUB_AUTOMATION_STALE_RUN_MS);
    await tx.clubAutomationRun.updateMany({
      where: { status: "RUNNING", startedAt: { lt: staleBefore } },
      data: {
        status: "FAILED",
        finishedAt: startedAt,
        error: "اجرای قبلی بدون ثبت نتیجه متوقف شده بود."
      }
    });

    const settings = await tx.clubAutomationSettings.findUnique({
      where: { id: "global" }
    });
    const config = settings || {
      enabled: true, contentEnabled: true, pollsEnabled: true, contestsEnabled: true
    };
    const [contentCount, pollCount, contestCount] = await Promise.all([
      tx.clubContent?.count ? tx.clubContent.count() : 1,
      tx.clubPoll?.count ? tx.clubPoll.count() : 1,
      tx.clubContest?.count ? tx.clubContest.count() : 1
    ]);
    const needsBootstrap = config.enabled !== false && (
      (config.contentEnabled !== false && contentCount === 0) ||
      (config.pollsEnabled !== false && pollCount === 0) ||
      (config.contestsEnabled !== false && contestCount === 0)
    );
    const configuredInterval = Number(settings?.intervalMinutes) || 60;
    const intervalMinutes = Math.max(60, configuredInterval);
    if (settings && configuredInterval < 60 && tx.clubAutomationSettings.update) {
      await tx.clubAutomationSettings.update({
        where: { id: "global" },
        data: { intervalMinutes: 60 }
      });
    }
    if (settings?.lastRunAt && !needsBootstrap) {
      const wait = intervalMinutes * 60_000;
      if (startedAt.getTime() - new Date(settings.lastRunAt).getTime() < wait) return null;
    }

    const activeRun = await tx.clubAutomationRun.findFirst({
      where: { status: "RUNNING", startedAt: { gte: staleBefore } },
      select: { id: true }
    });
    if (activeRun) return null;

    return tx.clubAutomationRun.create({
      data: { status: "RUNNING", startedAt }
    });
  }, { maxWait: 10000, timeout: 10000 });
}

export function startClubAutomation(prisma, options = {}) {
  const intervalMs = options.intervalMs ?? 5 * 60_000;
  let stopped = false;
  let running = false;

  const tick = async () => {
    if (stopped || running) return;
    running = true;
    const startedAt = new Date();
    let runId = null;

    try {
      const run = await claimClubAutomationRun(prisma, startedAt);
      if (!run) return;
      runId = run.id;

      const result = await runClubAutomation(prisma, startedAt);
      await prisma.clubAutomationSettings.upsert({
        where: { id: "global" },
        create: { id: "global", lastRunAt: startedAt, intervalMinutes: 60 },
        update: { lastRunAt: startedAt }
      });
      await prisma.clubAutomationRun.update({
        where: { id: runId },
        data: { status: "SUCCESS", finishedAt: new Date(), result }
      });

      const total = Object.values(result).filter(Number.isFinite)
        .reduce((sum, value) => sum + value, 0);
      if (total) console.log("[Radin Club] زمان‌بندی اجرا شد:", result);
    } catch (error) {
      console.error("[Radin Club] خطا در زمان‌بندی:", error.message);
      if (runId) {
        await prisma.clubAutomationRun.update({
          where: { id: runId },
          data: { status: "FAILED", finishedAt: new Date(), error: String(error.message).slice(0, 1000) }
        }).catch(() => {});
      }
    } finally {
      running = false;
    }
  };

  void tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

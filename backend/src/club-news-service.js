import { CLUB_NEWS_SOURCES } from "./club-news-sources.js";
import { fetchClubRss } from "./club-rss.js";

export async function collectClubNews(prisma, options = {}) {
  const sources = options.sources || CLUB_NEWS_SOURCES;
  const report = {
    sourcesChecked: 0,
    sourcesSucceeded: 0,
    sourcesFailed: 0,
    received: 0,
    inserted: 0,
    imagesBackfilled: 0,
    errors: []
  };

  for (const source of sources) {
    if (!source.enabled) continue;
    report.sourcesChecked++;

    const record = await prisma.clubNewsSource.upsert({
      where: { key: source.key },
      create: {
        key: source.key,
        name: source.name,
        url: source.url,
        host: source.host,
        enabled: true
      },
      update: {
        name: source.name,
        url: source.url,
        host: source.host
      }
    });

    // وضعیت فعال یا غیرفعال منبع در دیتابیس مرجع نهایی است.
    if (!record.enabled) continue;

    const minIntervalMs = options.minIntervalMs ?? 6 * 60 * 60 * 1000;
    if (
      record.lastFetchedAt &&
      Date.now() - new Date(record.lastFetchedAt).getTime() < minIntervalMs
    ) {
      continue;
    }

    try {
      const items = options.fetchItems
        ? await options.fetchItems(source)
        : await fetchClubRss(source, options);
      report.received += items.length;

      if (items.length) {
        const result = await prisma.clubNewsItem.createMany({
          data: items.map(item => ({
            sourceId: record.id,
            externalUrl: item.url,
            title: item.title,
            excerpt: item.excerpt,
            imageUrl: item.imageUrl,
            sourcePublishedAt: item.publishedAt
              ? new Date(item.publishedAt)
              : null,
            status: "NEEDS_TRANSLATION"
          })),
          skipDuplicates: true
        });
        report.inserted += result.count;
      }

      const imageUpdates = await Promise.all(items
        .filter(item => item.imageUrl)
        .map(item => prisma.clubNewsItem.updateMany({
          where: { sourceId: record.id, externalUrl: item.url, imageUrl: null },
          data: { imageUrl: item.imageUrl }
        })));
      report.imagesBackfilled += imageUpdates.reduce((sum, result) => sum + result.count, 0);

      await prisma.clubNewsSource.update({
        where: { id: record.id },
        data: {
          lastFetchedAt: new Date(),
          lastSuccessAt: new Date(),
          lastError: null,
          consecutiveFailures: 0
        }
      });

      report.sourcesSucceeded++;
    } catch (error) {
      const message = String(error?.message || "خطای نامشخص").slice(0, 500);

      await prisma.clubNewsSource.update({
        where: { id: record.id },
        data: {
          lastFetchedAt: new Date(),
          lastError: message,
          consecutiveFailures: { increment: 1 }
        }
      });

      report.sourcesFailed++;
      report.errors.push({
        source: source.name,
        message
      });
    }
  }

  return report;
}

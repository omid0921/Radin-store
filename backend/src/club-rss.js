const decode = value => String(value || "")
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
  .replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&quot;/gi, '"')
  .replace(/&#39;|&apos;/gi, "'")
  .replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
    String.fromCodePoint(parseInt(n, 16)));

const plainText = value => decode(value)
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]*>/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function tag(block, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(
    `<(?:[\\w.-]+:)?${escaped}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${escaped}\\s*>`,
    "i"
  ));
  return match?.[1] || "";
}

function attribute(block, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return block.match(new RegExp(
    `\\b${escaped}\\s*=\\s*["']([^"']+)["']`, "i"
  ))?.[1] || "";
}

function safeArticleUrl(value, allowedHost) {
  try {
    const url = new URL(decode(value).trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    const allowed = allowedHost.toLowerCase();
    if (host !== allowed && !host.endsWith("." + allowed)) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function safeArticleImageUrl(value, source) {
  try {
    const url = new URL(decode(value).trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    const allowedHosts = [source.host, ...(source.imageHosts || [])]
      .filter(Boolean)
      .map(value => String(value).toLowerCase());
    if (!allowedHosts.some(allowed => host === allowed || host.endsWith("." + allowed))) return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}


function persianReady(text) {
  return /[\u0600-\u06FF]/.test(text);
}

export function isFreshClubNewsDate(value, options = {}) {
  if (!value) return false;

  const published = new Date(value);
  const now = new Date(options.now ?? Date.now());

  if (Number.isNaN(published.getTime()) || Number.isNaN(now.getTime())) {
    return false;
  }

  const ageMs = now.getTime() - published.getTime();
  const maxAgeMs = (options.maxAgeDays ?? 14) * 24 * 60 * 60 * 1000;
  const maxFutureMs = (options.maxFutureHours ?? 24) * 60 * 60 * 1000;

  return ageMs <= maxAgeMs && ageMs >= -maxFutureMs;
}

export function parseClubRss(xml, source, options = {}) {
  if (typeof xml !== "string" || xml.length > 2_000_000) {
    throw new Error("حجم یا قالب خوراک خبری معتبر نیست.");
  }
  if (!source?.host || !source?.name) {
    throw new Error("مشخصات منبع خبری ناقص است.");
  }

  const blocks = [
    ...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item\s*>/gi)
  ].map(m => ({ type: "rss", body: m[1] }));

  if (!blocks.length) {
    blocks.push(...[
      ...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry\s*>/gi)
    ].map(m => ({ type: "atom", body: m[1] })));
  }

  const maxItems = Math.min(100, Math.max(1, options.maxItems || 30));
  const results = [];
  const seen = new Set();

  for (const item of blocks) {
    const body = item.body;
    const title = plainText(tag(body, "title"));
    const description = plainText(
      tag(body, "description") ||
      tag(body, "summary") ||
      tag(body, "content")
    );

    let rawUrl = tag(body, "link");

    if (item.type === "atom") {
      const links = [...body.matchAll(/<link\b([^>]*)\/?>/gi)];
      const alternate = links.find(m =>
        !attribute(m[1], "rel") ||
        attribute(m[1], "rel") === "alternate"
      );
      rawUrl = alternate ? attribute(alternate[1], "href") : rawUrl;
    }

    if (item.type === "rss") {
      rawUrl = rawUrl || tag(body, "guid");
    }

    const url = safeArticleUrl(rawUrl, source.host);
    if (!title || !url || seen.has(url)) continue;

    const rawDate = tag(body, "pubDate") ||
      tag(body, "published") ||
      tag(body, "updated");

    const parsedDate = rawDate ? new Date(plainText(rawDate)) : null;
    const publishedAt = parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toISOString()
      : null;

    if (
      options.freshnessFilter === true &&
      !isFreshClubNewsDate(publishedAt, options)
    ) continue;

    const imageBlock = body.match(
      /<(?:enclosure|media:content|media:thumbnail|itunes:image)\b[^>]*>/i
    )?.[0] || "";

    const imageUrl = safeArticleImageUrl(
      attribute(imageBlock, "url") || attribute(imageBlock, "href"),
      source
    );

    seen.add(url);
    results.push({
      sourceKey: source.key || null,
      sourceName: source.name,
      title: title.slice(0, 250),
      excerpt: description.slice(0, 1200),
      url,
      imageUrl,
      publishedAt,
      language: persianReady(title) ? "fa" : "unknown",
      needsPersianTranslation: !persianReady(title),
      status: "NEEDS_TRANSLATION"
    });

    if (results.length >= maxItems) break;
  }

  return results;
}

export async function fetchClubRss(source, options = {}) {
  if (!source?.enabled) return [];

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs || 12000
  );

  try {
    const response = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml",
        "User-Agent": "RadinClubNewsBot/1.0"
      }
    });

    if (!response.ok) {
      throw new Error(`خطای دریافت منبع: ${response.status}`);
    }

    const xml = await response.text();
    return parseClubRss(xml, source, options);
  } finally {
    clearTimeout(timeout);
  }
}

import test from "node:test";
import assert from "node:assert/strict";
import { parseClubRss } from "../src/club-rss.js";
import { CLUB_NEWS_SOURCES } from "../src/club-news-sources.js";

const source = {
  key: "example",
  name: "Example Tech",
  host: "example.com"
};

test("پنج منبع خبری اولیه تعریف شده‌اند", () => {
  assert.equal(CLUB_NEWS_SOURCES.length, 5);
  assert.ok(CLUB_NEWS_SOURCES.every(s => s.enabled && s.url.startsWith("https://")));
});

test("خبر RSS را دریافت و برای ترجمه فارسی علامت‌گذاری می‌کند", () => {
  const xml = `<rss><channel><item>
    <title>New technology announced</title>
    <description><![CDATA[<p>A new device is coming.</p>]]></description>
    <link>https://example.com/news/1</link>
    <pubDate>Sat, 19 Dec 2026 08:00:00 GMT</pubDate>
  </item></channel></rss>`;

  const items = parseClubRss(xml, source);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "New technology announced");
  assert.equal(items[0].excerpt, "A new device is coming.");
  assert.equal(items[0].needsPersianTranslation, true);
  assert.equal(items[0].status, "NEEDS_TRANSLATION");
});

test("خوراک Atom و نشانی لینک آن پشتیبانی می‌شود", () => {
  const xml = `<feed><entry>
    <title>خبر فناوری فارسی</title>
    <link rel="alternate" href="https://example.com/story/2"/>
    <summary>توضیحات خبر</summary>
    <updated>2026-12-19T08:00:00Z</updated>
  </entry></feed>`;

  const items = parseClubRss(xml, source);
  assert.equal(items.length, 1);
  assert.equal(items[0].needsPersianTranslation, false);
  assert.equal(items[0].url, "https://example.com/story/2");
});

test("لینک خارجی و ناامن رد می‌شود", () => {
  const xml = `<rss><item>
    <title>Unsafe article</title>
    <link>http://example.com/story</link>
  </item><item>
    <title>External article</title>
    <link>https://evil.example.net/story</link>
  </item></rss>`;

  assert.equal(parseClubRss(xml, source).length, 0);
});

test("خبر تکراری دوباره وارد فهرست نمی‌شود", () => {
  const xml = `<rss>
    <item><title>خبر اول</title><link>https://example.com/a</link></item>
    <item><title>خبر تکراری</title><link>https://example.com/a</link></item>
  </rss>`;

  const items = parseClubRss(xml, source);
  assert.equal(items.length, 1);
});

test("متن HTML و کدهای مخرب پاک‌سازی می‌شوند", () => {
  const xml = `<rss><item>
    <title><![CDATA[خبر <b>مهم</b>]]></title>
    <description><![CDATA[<script>alert(1)</script><p>متن خبر</p>]]></description>
    <link>https://example.com/safe</link>
  </item></rss>`;

  const items = parseClubRss(xml, source);
  assert.equal(items[0].title, "خبر مهم");
  assert.equal(items[0].excerpt, "متن خبر");
});

test("ورودی بیش از حد بزرگ پذیرفته نمی‌شود", () => {
  assert.throws(
    () => parseClubRss("x".repeat(2_000_001), source),
    /حجم/
  );
});

test("تصویر خبر از CDN معتبر HTTPS پذیرفته می‌شود", () => {
  const xml = `<rss><item>
    <title>خبر فناوری</title>
    <link>https://example.com/story</link>
    <media:content url="https://images.examplecdn.com/story.webp" medium="image"/>
  </item></rss>`;
  const items = parseClubRss(xml, {...source, imageHosts:["images.examplecdn.com"]});
  assert.equal(items[0].imageUrl, "https://images.examplecdn.com/story.webp");
});

test("تصویر از میزبان ناشناس یا HTTP رد می‌شود", () => {
  const xml = `<rss><item>
    <title>خبر فناوری</title>
    <link>https://example.com/story</link>
    <enclosure url="https://untrusted.example.net/story.webp" type="image/webp"/>
  </item><item>
    <title>خبر دوم</title>
    <link>https://example.com/story-2</link>
    <enclosure url="http://images.examplecdn.com/story.webp" type="image/webp"/>
  </item></rss>`;
  const items = parseClubRss(xml, {...source, imageHosts:["images.examplecdn.com"]});
  assert.equal(items.length, 2);
  assert.equal(items[0].imageUrl, null);
  assert.equal(items[1].imageUrl, null);
});

test("تصویر Atom با تگ media thumbnail هم پشتیبانی می‌شود", () => {
  const xml = `<feed><entry>
    <title>خبر فناوری فارسی</title>
    <link rel="alternate" href="https://example.com/story/3"/>
    <media:thumbnail url="https://images.examplecdn.com/thumb.jpg"/>
  </entry></feed>`;
  const items = parseClubRss(xml, {...source, imageHosts:["images.examplecdn.com"]});
  assert.equal(items[0].imageUrl, "https://images.examplecdn.com/thumb.jpg");
});

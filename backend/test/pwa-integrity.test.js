import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const pwaRoot = resolve(repoRoot, "Customer-pwa");

function assertLocalFile(base, relativePath, label, allowedRoot = base) {
  const cleanPath = relativePath.split(/[?#]/, 1)[0];
  const target = resolve(base, cleanPath);
  assert.ok(target === allowedRoot || target.startsWith(allowedRoot + sep), `${label} escapes its expected directory: ${relativePath}`);
  assert.ok(existsSync(target), `${label} does not exist: ${relativePath}`);
}

function assertHtmlReferences(base, html, label, allowedRoot = base) {
  for (const match of html.matchAll(/<(?:script|link)[^>]+(?:src|href)=["']([^"']+)["']/gi)) {
    const value = match[1];
    if (value.startsWith("http://") || value.startsWith("https://") ||
        value.startsWith("//") || value.startsWith("#") || value.startsWith("data:")) continue;
    assertLocalFile(base, value, label, allowedRoot);
  }
}

test("customer PWA HTML references existing local assets", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  assertHtmlReferences(pwaRoot, html, "PWA asset");
});

test("admin PWA entry references existing local assets", () => {
  const adminRoot = resolve(pwaRoot, "admin");
  const html = readFileSync(resolve(adminRoot, "index.html"), "utf8");
  assertHtmlReferences(adminRoot, html, "Admin asset", pwaRoot);
});

test("service-worker core files all exist", () => {
  const source = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const start = source.indexOf("const CORE = [");
  const end = source.indexOf("\n];", start);
  assert.ok(start >= 0 && end > start, "Service worker CORE list was not found");
  const coreSource = source.slice(start, end);
  const paths = [...coreSource.matchAll(/["']([^"']+)["']/g)].map(item => item[1]);
  assert.ok(paths.length > 0, "Service worker CORE list is empty");
  for (const path of paths) assertLocalFile(pwaRoot, path, "Service worker core asset");
});

test("PWA manifest and Pages function routing config are valid JSON", () => {
  const manifest = JSON.parse(readFileSync(resolve(pwaRoot, "manifest.webmanifest"), "utf8"));
  const routes = JSON.parse(readFileSync(resolve(pwaRoot, "_routes.json"), "utf8"));
  assert.equal(manifest.lang, "fa");
  assert.equal(manifest.dir, "rtl");
  assert.ok(routes.include.includes("/api/*"));
  assert.ok(existsSync(resolve(pwaRoot, "functions/api/[[path]].js")));
});


test("storefront SEO metadata and local business structured data are valid", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const marker = '<script type="application/ld+json">';
  const start = html.indexOf(marker);
  const end = html.indexOf("</script>", start);
  assert.ok(start >= 0 && end > start, "Storefront LocalBusiness JSON-LD was not found");
  const store = JSON.parse(html.slice(start + marker.length, end));
  assert.equal(store["@type"], "Store");
  assert.equal(store.name, "موبایل رادین");
  assert.equal(store.telephone, "+989215742196");
  assert.ok(store.openingHoursSpecification?.length);
  assert.ok(html.includes('property="og:title"'));
  assert.ok(html.includes('name="twitter:card"'));

  const robots = readFileSync(resolve(pwaRoot, "robots.txt"), "utf8");
  const sitemap = readFileSync(resolve(pwaRoot, "sitemap.xml"), "utf8");
  assert.ok(robots.includes("Disallow: /api/"));
  assert.ok(robots.includes("Sitemap: https://radin-store.pages.dev/sitemap.xml"));
  assert.ok(sitemap.includes("<loc>https://radin-store.pages.dev/</loc>"));
});

test("mobile header brand and quick actions keep a visible, touch-friendly identity", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  assert.ok(html.includes("RADIN HEADER — expressive quick actions"));
  assert.ok(html.includes("min-height:82px!important"));
  assert.ok(html.includes("display:block!important;font-size:11.5px!important"));
  assert.ok(html.includes("انتخاب هوشمندانه، خرید مطمئن"));
});

test("Radin live monitor assigns topic images and has a local image fallback", () => {
  const source = readFileSync(resolve(pwaRoot, "live-monitor.js"), "utf8");
  assert.ok(source.includes("function contentFallbackImage(item)"));
  assert.ok(source.includes("imageMarkup(item.imageUrl, item.title, fallbackImage)"));
  assert.ok(source.includes("./assets/club/hero-gadgets.svg"));
  assert.ok(source.includes("data-radin-fallback"));
});


test("partnership entry and category tiles have a photographic storefront treatment", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "radin-partnership-category-showcase.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes('class="partnership-top-link"'));
  assert.ok(html.includes("همکاری تجاری با رادین"));
  assert.ok(html.includes("ویژه فروشگاه‌ها و همکاران"));
  assert.ok(html.includes("partnership-link-copy"));
  assert.ok(html.includes('radin-partnership-category-showcase.css'));
  assert.ok(app.includes("function categoryPhoto(name='')"));
  assert.ok(app.includes("categoryPhoto(x.name)"));
  const photoFunction = app.match(/function categoryPhoto\(name=''\)\{([\s\S]*?)\n\}/)?.[1] || "";
  const categoryPhotoUrls = [...photoFunction.matchAll(/return '(https:\/\/[^']+)'/g)].map(match => match[1]);
  assert.ok(categoryPhotoUrls.length >= 13, "Each product family should have a dedicated photo");
  assert.equal(new Set(categoryPhotoUrls).size, categoryPhotoUrls.length, "Category photo URLs must be unique");
  assert.ok(app.includes("تجهیزات شبکه|شبکه|مودم|روتر|اینترنت"));
  assert.ok(app.includes("تجهیزات تولید محتوا و استریم"));
  assert.ok(app.includes("https://cloudfront-us-east-1.images.arcpublishing.com/metroworldnews/HVMWRIUMKZAITHWFF3BS65PZ4Y.jpg"));
  assert.ok(app.includes("تجهیزات دزدگیر و اعلام سرقت"));
  assert.ok(app.includes("Optocare-fiber-tele-och-datanat-installation"));
  assert.ok(app.includes("tp-link-archer-vr600"));
  assert.ok(app.includes("admin_1_1757925910216_g9m244tyr1.jpg"));
  assert.ok(app.includes("Ldc-Screentouch-Keypad-Wired-Wireless-GSM-Burgular-Alarm-System.jpg"));
  const streamRule = app.indexOf("تجهیزات تولید محتوا و استریم");
  const alarmRule = app.indexOf("تجهیزات دزدگیر و اعلام سرقت");
  const networkRule = app.indexOf("/^تجهیزات شبکه$/");
  const modemRule = app.indexOf("/^مودم$/");
  const generalNetworkRule = app.indexOf("تجهیزات شبکه|شبکه|مودم|روتر|اینترنت");
  assert.ok(streamRule < generalNetworkRule && alarmRule < generalNetworkRule && networkRule < generalNetworkRule && modemRule < generalNetworkRule,
    "Specific network subcategory photos must be matched before the general network fallback");
  assert.ok(app.includes("تجهیزات نظارتی|نظارتی|امنیتی|دوربین|مداربسته"));
  assert.ok(app.includes("لوازم\\s*جانبی\\s*(?:کنسول|گیم)"));
  assert.ok(app.includes("لوازم\\s*جانبی\\s*(?:موبایل|گوشی)"));
  assert.ok(app.includes("photo-1789530012404-ae9d6285fc3e"));
  assert.ok(app.includes("photo-1752832902114-825ca9c530d7"));
  assert.ok(app.includes("لوازم\\s*جانبی\\s*(?:کامپیوتر|رایانه|پی.?سی)"));
  assert.ok(app.includes("photo-1586745370973-343d1ba81ed2"));
  assert.ok(app.includes("photo-1712701815718-29f5fe510c0e"));
  assert.ok(app.includes("کاور|قاب گوشی|محافظ صفحه|گلس"));
  assert.ok(app.includes("ماوس|موس"));
  assert.ok(app.includes("category-photo-unavailable"));
  assert.ok(app.includes('loading="lazy" decoding="async"'));
  assert.ok(app.includes("category-icon-fallback"));
  assert.ok(styles.includes(".partnership-top-link"));
  assert.ok(styles.includes(".category-tile"));
  assert.ok(styles.includes(".category-icon img"));
  assert.ok(styles.includes("min-height:184px!important"));
  assert.ok(styles.includes(".category-photo-unavailable"));
  assert.ok(worker.includes("radin-customer-v87-streaming-photo-fix"));
  assert.ok(worker.includes("./radin-partnership-category-showcase.css"));
});

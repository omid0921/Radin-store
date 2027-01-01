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

test("service-worker precaches the exact versioned stylesheet URLs used by the storefront", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const source = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes('radin-2026-photo-editorial.css?v=160'));
  assert.ok(html.includes('radin-search-refinement.css?v=137'));
  assert.ok(source.includes("'./radin-2026-photo-editorial.css?v=160'"));
  assert.ok(source.includes("'./radin-search-refinement.css?v=137'"));
});

test("versioned storefront styles are included in the offline shell cache", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const source = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes('radin-2026-photo-editorial.css?v=160'));
  assert.ok(html.includes('radin-search-refinement.css?v=137'));
  assert.ok(source.includes("'./radin-2026-photo-editorial.css?v=160'"));
  assert.ok(source.includes("'./radin-search-refinement.css?v=137'"));
});

test("corrupt or malformed saved carts cannot stop storefront startup", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  assert.ok(app.includes("function readStoredCart(){"));
  assert.ok(app.includes("cart: readStoredCart()"));
  assert.ok(app.includes("if(!Array.isArray(saved))return [];"));
  assert.ok(app.includes("localStorage.removeItem('radin-cart')"));
  assert.ok(!app.includes("cart: JSON.parse(localStorage.getItem('radin-cart')"));
});

test("customer account sessions survive temporary API failures", () => {
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  const start = account.indexOf("  async function loadProfile()");
  const end = account.indexOf("  async function loadOrders(", start);
  const profile = account.slice(start, end);
  assert.ok(profile.includes("response.status === 401"));
  assert.ok(profile.includes("Keep the saved session on network/server failures"));
  assert.equal((profile.match(/localStorage.removeItem\('radin-customer-token'\)/g) || []).length, 1);
});

test("customer OTP request shows a server-aligned resend countdown", () => {
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "styles.css"), "utf8");
  assert.ok(account.includes("function startOtpCountdown(seconds, mobile)"));
  assert.ok(account.includes("data.retryAfterSeconds"));
  assert.ok(account.includes("درخواست دوباره کد تا "));
  assert.ok(html.includes('id="otpCountdown"'));
  assert.ok(styles.includes(".account-otp-countdown"));
});

test("customer logout distinguishes local sign-out from server session revocation", () => {
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  const start = account.indexOf("  async function logout()");
  const end = account.indexOf("  $('accountOpen').addEventListener", start);
  const logout = account.slice(start, end);
  assert.ok(logout.includes("serverRevoked = response.ok || response.status === 401"));
  assert.ok(logout.includes("لغو نشست در سرور تأیید نشد"));
  assert.ok(logout.includes("localStorage.removeItem('radin-customer-token')"));
});

test("bottom navigation closes both drawers and tracks their open state", () => {
  const navigation = readFileSync(resolve(pwaRoot, "radin-bottom-navigation.js"), "utf8");
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  assert.ok(navigation.includes("document.getElementById('cartClose')?.click();"));
  assert.ok(navigation.includes("radin:cart-opened"));
  assert.ok(navigation.includes("radin:cart-closed"));
  assert.ok(navigation.includes("radin:account-opened"));
  assert.ok(app.includes("new Event(open?'radin:cart-opened':'radin:cart-closed')"));
  assert.ok(account.includes("new Event('radin:account-opened')"));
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

test("cart and account drawers support Escape and return keyboard focus", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  assert.ok(app.includes("event.key==='Escape'&&!$('#cartPanel').classList.contains('hidden')"));
  assert.ok(app.includes("lastCartTrigger=document.activeElement"));
  assert.ok(app.includes("lastCartTrigger.focus()"));
  assert.ok(account.includes("lastAccountTrigger = document.activeElement"));
  assert.ok(account.includes("lastAccountTrigger.focus()"));
  assert.ok(account.includes("$('accountClose').focus()"));
});

test("customer contact actions open the correct communication and feedback workflows", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const feedback = readFileSync(resolve(pwaRoot, "club-feedback.js"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "styles.css"), "utf8");
  assert.ok(html.includes('href="https://wa.me/989215742196?text=سلام%20رادین"'));
  assert.ok(html.includes('href="tel:+989215742196">می‌خوام صحبت کنم'));
  assert.ok(html.includes('data-radin-feedback-category="SUGGESTION">یه پیشنهاد دارم'));
  assert.ok(html.includes('data-radin-feedback-category="OTHER">می‌خوام نظرم رو بگم'));
  assert.ok(html.includes('data-radin-feedback-mine>پیگیری درخواست من'));
  assert.ok(!html.includes("گپ با دستیار رادین"));
  assert.ok(!html.includes("نسخه آزمایشی ویترین مشتریان"));
  assert.ok(html.includes("فروشگاه آنلاین موبایل و لوازم دیجیتال"));
  assert.ok(feedback.includes("category: button.dataset.radinFeedbackCategory"));
  assert.ok(feedback.includes('mine: button.hasAttribute("data-radin-feedback-mine")'));
  assert.ok(feedback.includes('if(options.mine) el("rfMineLoad").click();'));
  assert.ok(styles.includes(".radin-contact-quick-actions"));
});

test("storefront declares a canonical URL and baseline browser security headers", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const headers = readFileSync(resolve(pwaRoot, "_headers"), "utf8");
  const robots = readFileSync(resolve(pwaRoot, "robots.txt"), "utf8");
  assert.ok(html.includes('<link rel="canonical" href="https://radin-store.pages.dev/">'));
  assert.ok(headers.includes("X-Content-Type-Options: nosniff"));
  assert.ok(headers.includes("Referrer-Policy: strict-origin-when-cross-origin"));
  assert.ok(headers.includes("X-Frame-Options: DENY"));
  assert.ok(headers.includes("Permissions-Policy: camera=(), microphone=(self), geolocation=()"));
  assert.ok(robots.includes("Disallow: /admin/"));
});

test("mobile header brand and quick actions keep a visible, touch-friendly identity", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const header = readFileSync(resolve(pwaRoot, "radin-header-refinement.css"), "utf8");
  assert.ok(html.includes('href="radin-header-refinement.css"'));
  assert.ok(html.includes("انتخاب هوشمندانه، خرید مطمئن"));
  assert.ok(header.includes("min-height:82px"));
  assert.ok(header.includes(".radin-site-header .topbar-actions"));
  assert.ok(header.includes(".radin-site-header .account-button"));
});

test("Radin live monitor uses editorial content imagery with a local visual fallback", () => {
  const source = readFileSync(resolve(pwaRoot, "live-monitor.js"), "utf8");
  assert.ok(source.includes("function fallbackImage(kind,alt)"));
  assert.ok(source.includes("function image(v,alt,kind)"));
  assert.ok(source.includes('return "/assets/club/hero-gadgets.svg"'));
  assert.ok(source.includes('data-fallback='));
  assert.ok(source.includes('onerror="this.onerror=null;this.src=this.dataset.fallback"'));
  assert.ok(source.includes('loading="lazy"'));
  assert.ok(source.includes('decoding="async"'));
});

test("club news and guide photos fall back to locally cached editorial artwork", () => {
  const source = readFileSync(resolve(pwaRoot, "club-content.js"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  assert.ok(source.includes("const localClubImage"));
  assert.ok(source.includes('"/assets/club/hero-gadgets.svg"'));
  assert.ok(source.includes('"/assets/club/guide-battery.svg"'));
  assert.ok(source.includes('"/assets/club/guide-cable.svg"'));
  assert.ok(source.includes('"/assets/club/guide-audio.svg"'));
  assert.ok(source.includes("image.dataset.fallbackAttempted"));
  assert.ok(source.includes("bindStaticContentCards"));
  assert.ok(source.includes("image?.complete && image.naturalWidth === 0"));
  assert.ok(source.includes("data-static-open"));
  assert.ok(source.includes("data-open-radin-content"));
  assert.ok(source.includes("card.addEventListener(\"keydown\""));
  assert.ok(source.includes("if (items.length) grid.querySelectorAll"));
  assert.ok(source.includes("card.addEventListener(\"click\""));
  assert.ok(source.includes("articleImage.getAttribute(\"src\")!==fallback"));
  assert.ok(html.includes("club-content.js?v=20261231-club-photo-fallback-04"));
  assert.ok(worker.includes("./club-content.js?v=20261231-club-photo-fallback-04"));
  for (const asset of ["hero-gadgets.svg","guide-battery.svg","guide-cable.svg","guide-audio.svg"]) {
    assert.ok(worker.includes("./assets/club/" + asset));
    assert.ok(existsSync(resolve(pwaRoot, "assets/club", asset)));
  }
});



test("partnership entry and category tiles have a photographic storefront treatment", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "radin-partnership-category-showcase.css"), "utf8");
  const editorialStyles = readFileSync(resolve(pwaRoot, "radin-2026-photo-editorial.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes('class="partnership-top-link"'));
  assert.ok(html.includes("<span>نصب برنامه</span>"));
  assert.ok(html.includes("<span>ثبت‌نام و ورود</span>"));
  assert.ok(editorialStyles.includes(".radin-site-header .topbar-actions > button span"));
  assert.ok(editorialStyles.includes("display: block !important;"));
  assert.ok(html.includes("photos/4195335/pexels-photo-4195335.jpeg"));
  assert.ok(html.includes("photos/11297769/pexels-photo-11297769.jpeg"));
  for (const id of ["1557597774-9d273605dfa9","1591488320449-011701bb6704","1605236453806-6ff36851218e","1527864550417-7fd91fc51a46","1592840496694-26d035b52b48","1496181133206-80ce9b88a853","1606144042614-b2417e99c4e3","1558494949-ef010cbdcc31"]) {
    assert.ok(app.includes("photo-"+id), "Missing curated real main-category photo: "+id);
  }
  for (const id of ["9709852","17330220","5050305"]) {
    assert.ok(app.includes("photos/"+id+"/pexels-photo-"+id+".jpeg"), "Missing curated real category photo: "+id);
  }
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
  const normalizeCategoryPhotoName = name => String(name).toLocaleLowerCase("fa")
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[\u200c\u200f\u200e]/g, " ")
    .replace(/\s+/g, " ").trim();
  const dedicatedPhotoRules = [...photoFunction.matchAll(/\[\/((?:\\.|[^/])+)\/,'https?:\/\/[^']+'\]/g)]
    .map(match => new RegExp(match[1]));
  for (const name of ["تجهیزات بلوتوث و وای‌فای", "مادربرد", "کابل‌ها"]) {
    const normalized = normalizeCategoryPhotoName(name);
    assert.ok(dedicatedPhotoRules.some(pattern => pattern.test(normalized)),
      `Missing exact category photo mapping for production category: ${name}`);
  }
  assert.ok(app.includes("تجهیزات شبکه|شبکه|مودم|روتر|اینترنت"));
  assert.ok(app.includes("تجهیزات تولید محتوا و استریم"));
  assert.ok(app.includes("https://ai-tool.ai/blog/img/how-to-start-a-youtube-channel.png"));
  assert.ok(app.includes("تجهیزات دزدگیر و اعلام سرقت"));
  assert.ok(app.includes("https://microelettronicasnc.it/cdn/shop/files/d551bf2f8c5b7d955b343eede61d1dae.jpg?v=1747233329&width=1946"), "Combined network category keeps its dedicated current photo");
  assert.ok(app.includes("https://laptopclinic.co.ke/cdn/shop/articles/Omada_Overview.jpg?v=1694010845&width=1024"), "Network equipment category keeps its dedicated current photo");
  assert.ok(app.includes("seguritechnology.com/img/sistemas%20de%20alarma.webp"));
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
  assert.ok(app.includes("photo-1586745370973-343d1ba81ed2"), "Computer accessories keep their dedicated photo");
  assert.ok(app.includes("photo-1752832902114-825ca9c530d7"), "Mobile accessories keep their dedicated photo");
  const mobileAccessoryBlock = app.match(/const mobileAccessoryPhotos=\[([\s\S]*?)\n \];/)?.[1] || "";
  const mobileAccessoryPhotoUrls = [...mobileAccessoryBlock.matchAll(/'(https:\/\/[^']+)'/g)].map(match => match[1]);
  assert.equal(mobileAccessoryPhotoUrls.length, 12, "All 12 mobile-accessory subcategories have dedicated photos");
  assert.equal(new Set(mobileAccessoryPhotoUrls).size, 12, "Mobile-accessory photo URLs must be unique");
  for (const categoryPattern of [
    "^اسپیکر$", "^اکسسوری و لوازم تزئینی$", "^ایرپاد و هندزفری گردنی$",
    "^سایر لوازم جانبی$", "^شارژر و (?:اداپتور|آداپتور)$", "^فلش و مموری$",
    "^قاب و گلس$", "^هدفون و هدست گیمینگ$", "^هندزفری سیم دار$", "^هولدر$",
    "^پاور\\s*بانک$", "^کابل$"
  ]) assert.ok(mobileAccessoryBlock.includes(categoryPattern), `Missing mobile-accessory category rule: ${categoryPattern}`);
  assert.ok(app.includes("^خنک کننده پردازنده(?: \\(cpu cooler\\)| cpu cooler| cpu)?$"), "PC cooler photo matches corrected category spelling");
  assert.ok(app.includes("^سو(?:ییچ|ئیچ) poe دوربین مدار\\s*بسته$"), "CCTV switch photo matches corrected category spelling");
  assert.ok(app.includes("مدار\\s*بسته"), "CCTV photos match the normalized مداربسته spelling");
  assert.ok(app.includes("^دستگاه ضبط \\( ?dvr\\)$"), "DVR photo matches normalized spacing");
  assert.ok(app.includes("^دستگاه ضبط \\( ?nvr\\)$"), "NVR photo matches normalized spacing");
  assert.ok(app.includes("Consoles-playstation-new"), "Console category keeps its dedicated photo");
  assert.ok(app.includes("photo-1566476927456-446189d7b1ca"), "Laptop category keeps its dedicated photo");
  const cctvPhotoUrls = [
    "https://cdn.dedeman.ro/media/catalog/product/1/0/1094080_1.jpg",
    "https://images.nexusapp.co/assets/91/70/92/9799834.jpg",
    "https://ueevii.com/cdn/shop/files/453_94447462-87a3-4969-ad9e-b3139b9c255f.jpg?v=1748311440",
    "https://www.montersi.pl/118206-medium_default/ds-k1t502-terminal-kontroli-dostepu-.jpg",
    "https://imgaz.staticbg.com/thumb/large/oaupload/banggood/images/AC/0A/e67d8d2b-e79b-49a5-8751-9126dbbdaed2.jpg.webp",
    "https://oossxx.com/cdn/shop/files/3_7441f905-2e14-4ea8-ac16-717c00d596d2.jpg?v=1723094352",
    "https://www.sannce.de/cdn/shop/files/DN81BRV2.1.jpg?v=1722493321",
    "https://assets.umart.com.au/newsite/images/202309/source_img/Network-Video-Recorders-TP-Link-VIGI-NVR1008H-8P-8-Channel-PoE-Network-Video-Recorder-3.webp",
    "https://images.unsplash.com/photo-1715869618915-a7bf6608d4c3?auto=format&fit=crop&w=720&q=84",
    "https://down-ph.img.susercontent.com/file/ph-11134207-7r991-lxl5pl4gp1epda",
    "https://toko.nale.co.id/wp-content/uploads/2024/09/DS-3E1510P-EI-M.jpg",
    "https://cpcireland.farnell.com/productimages/large/en_GB/SR11448-40.jpg",
    "https://tritekexpress.com/cdn/shop/products/DB-12VDC-9-10A__55580.1562949974.1280.1280.jpg?v=1705604965",
    "https://image.made-in-china.com/202f0j00dDWUFJYElNqv/Wdm-Specialize-Ultraclear-Original-Sound-Low-Noise-Processing-CCTV-Monitor-Sound-Pickup.webp",
    "https://cdn11.bigcommerce.com/s-zbabt7ht4y/images/stencil/590x590/products/54425/85544/WD101PURZ__72987.1705581085.jpg?c=2",
    "https://m.media-amazon.com/images/I/21-amotRnbS._AC_US1000_.jpg",
    "https://www.kenable.co.uk/media/catalog/product/9/7/97680_3471.jpg",
    "https://down-id.img.susercontent.com/file/sg-11134201-7repe-m2nes7sbdn9ice",
    "https://cdn11.bigcommerce.com/s-xzfjt4oy/images/stencil/1280x1280/products/13541/113574/HardwarePartImage__70438.1726156390.jpg?c=2"
  ];
  for (const url of cctvPhotoUrls) assert.ok(app.includes(url), `Missing dedicated CCTV category photo: ${url}`);
  assert.ok(app.includes("لوازم\\s*جانبی\\s*(?:کامپیوتر|رایانه|پی.?سی)"));
  assert.ok(app.includes("https://www.tecnologiamayorista.com/cdn/shop/collections/Parlantes_PC.png?v=1779385209&width=1080"), "Computer speaker category keeps its current dedicated photo");
  assert.ok(app.includes("https://www.tecnologiamayorista.com/cdn/shop/collections/Parlantes_PC.png?v=1779385209&width=1080"), "Computer speaker category keeps its current dedicated photo");
  assert.ok(app.includes("لوازم.?جانبی|جانبی|پایه|نگهدارنده"));
  assert.ok(app.includes("ماوس|موس"));
  assert.ok(app.includes("category-photo-unavailable"));
  assert.ok(app.includes('loading="eager" decoding="async" fetchpriority="high"'));
  assert.ok(app.includes("category-photo-unavailable"));
  assert.ok(!app.includes("category-icon-fallback"));
  for (const categoryName of [
    "تجهیزات شبکه، نظارتی و تولید محتوا", "مودم", "تجهیزات شبکه", "اکسس پوینت", "تجهیزات فیبر نوری",
    "قطعات و سخت افزار کامپیوتر", "ایرپاد و هندزفری گردنی", "هندزفری سیم دار",
    "لوازم جانبی کامپیوتر", "کابل ها", "کابل برق", "هدست گیمینگ",
    "سایر لوازم جانبی لپ تاپ", "قطعات و لوازم تعمیراتی لپ تاپ"
  ]) assert.ok(app.includes(categoryName), `Missing requested category photo rule: ${categoryName}`);
  assert.ok(app.includes("پاور\\s*بانک"), "Power-bank photo rule is present");
  assert.ok(app.includes("کابل (?:vga|وی جی ای)"), "VGA cable supports Persian and Latin spelling");
  assert.ok(app.includes("^پلی استیشن \\(playstation\\)$"), "PlayStation photo rule matches the current exact category label");
  assert.ok(app.includes("کنسول(?: های)? بازی کلاسیک و چند ?کاره"), "Classic console photo supports category name variants");
  assert.ok(styles.includes(".partnership-top-link"));
  assert.ok(styles.includes(".category-tile"));
  assert.ok(styles.includes(".category-icon img"));
  assert.ok(styles.includes("min-height:184px!important"));
  assert.ok(styles.includes(".category-photo-unavailable"));
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
  assert.ok(worker.includes("./radin-partnership-category-showcase.css"));
});


test("mobile quick-action icons stay visible and category navigation tolerates numeric or string IDs", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const editorial = readFileSync(resolve(pwaRoot, "radin-2026-photo-editorial.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  for (const id of ["installBtn", "accountOpen", "cartOpen"]) {
    const button = html.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</button>'));
    assert.ok(button, "Missing quick action: " + id);
    assert.match(button[1], /<svg[^>]*stroke="currentColor"/, "Quick-action icon needs an explicit visible stroke: " + id);
  }
  assert.ok(app.includes("$('#installBtn').classList.remove('hidden')"));
  assert.ok(app.includes("tile.addEventListener('click',()=>openCategory(tile.getAttribute('data-category-open')))"));
  assert.ok(app.includes("navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})"));
  assert.ok(app.includes('.then(registration=>registration.update())'));
  assert.ok(app.includes("navigator.serviceWorker.addEventListener('controllerchange'"));
  assert.ok(worker.includes("const RUNTIME = 'radin-customer-runtime-v37';"));
  assert.ok(worker.includes("fetchWithTimeout(request, { cache: 'reload' })"));
  assert.ok(worker.includes('...options, signal: controller.signal'));
  assert.ok(app.includes("productsShowcase.hidden=!showResults"));
  assert.ok(app.includes("document.body.classList.toggle('radin-category-view-active',Boolean(state.categoryViewId))"));
  assert.ok(!app.includes("customBasketSection.parentNode.insertBefore(productsShowcase,customBasketSection)"));
  assert.ok(!app.includes("comboBasketsSection.parentNode.insertBefore(productsShowcase,comboBasketsSection.nextSibling)"));
  assert.ok(!app.includes("productsHost?.parentNode?.insertBefore(productsHost,customBasketSection)"));
  assert.ok(app.includes("String(x.id)===target"));
  assert.ok(app.includes("String(x.parentId??'')===parent"));
  assert.ok(app.includes("String(p.category?.id)===String(cat)"));
  assert.ok(editorial.includes('.product-category-row[aria-label*="کابل"] .product-gallery-open'));
  assert.ok(editorial.includes('.product-category-row[aria-label*="کابل"] .product-gallery-open .product-image'));
  assert.ok(editorial.includes("min-height: 118px !important") && editorial.includes("max-height: 118px !important"));
  assert.ok(editorial.includes("object-fit: cover !important"));
  assert.ok(editorial.includes("height: 118px !important") && editorial.includes("max-height: 118px !important"));
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
});


test("homepage voice search performs live Persian product search with clear permission feedback", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "radin-search-refinement.css"), "utf8");
  const smartSearch = readFileSync(resolve(pwaRoot, "radin-smart-search.css"), "utf8");
  assert.match(html, /id="voiceSearch"[^>]*aria-label="شروع جست‌وجوی صوتی"/);
  assert.match(html, /id="voiceSearchStatus" role="status" aria-live="polite"/);
  assert.ok(html.includes("radin-search-refinement.css?v=137"));
  assert.ok(html.includes("radin-smart-search.css?v=164-voice-search-results"));
  assert.ok(html.includes("دنبال چی می‌گردی؟"));
  assert.ok(smartSearch.includes(".radin-search-panel"));
  assert.ok(smartSearch.includes(".radin-voice-search.is-fallback"));
  assert.ok(app.includes("recognition.lang='fa-IR'"));
  assert.ok(app.includes("recognition.interimResults=true"));
  assert.ok(app.includes("searchInput.dispatchEvent(new Event('input',{bubbles:true}))"));
  assert.ok(app.includes("const hasQuery=Boolean(normalizeSearchText($('#search').value))"));
  assert.ok(app.includes("productsShowcase.hidden=!showResults"));
  assert.ok(app.includes("if(isFinal)requestAnimationFrame(()=>setTimeout(scrollToSearchResults,120))"));
  assert.ok(app.includes("function scrollToSearchResults()"));
  assert.ok(html.includes('id="searchResultsJump"'));
  assert.ok(app.includes("searchResultsJump.addEventListener('click',scrollToSearchResults)"));
  assert.ok(app.includes("'not-allowed':'اجازهٔ میکروفون داده نشد"));
  assert.ok(app.includes("recognition.continuous=false"));
  assert.ok(app.includes("let voiceFallbackMode=!SpeechRecognition"));
  assert.ok(app.includes("میکروفون صفحه‌کلید گوشی"));
  assert.ok(app.includes("voiceFallbackMode=true"));
  assert.ok(app.includes("comboBasketPhotoUsage.clear()"));
  assert.ok(app.includes("resolveComboBasketPhoto(name,item.imageUrl)"));
  assert.ok(worker.includes("'./radin-search-refinement.css'"));
  assert.ok(styles.includes(".radin-voice-search.is-listening"));
  assert.ok(smartSearch.includes(".radin-voice-search.is-fallback"));
});

test("storefront category counts include all active products and zero-stock products remain visible", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  assert.ok(app.includes("const count=state.products.filter(p=>branch.has(String(p.category?.id))).length;"));
  assert.ok(app.includes("const meta=moneyCount(count)+' کالا'"));
  assert.ok(app.includes(".filter(p=>Array.isArray(p.variants)&&p.variants.length>0)"));
  assert.ok(!app.includes("variants.some(v=>Number(v.stockQuantity)>0)"));
  assert.ok(app.includes("const variantHtml=p.variants.map(v=>{"));
  assert.ok(app.includes("const inStock=Number(v.stockQuantity)>0;"));
  assert.ok(app.includes("const addButton="));
  assert.ok(app.includes("(inStock?'موجودی: '+moneyCount(v.stockQuantity)+' عدد':'ناموجود — موجودی: ۰ عدد')"));
  assert.ok(app.includes("(inStock?'':'disabled')"));
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
});


test("ready-made basket cards show a composite image for every component", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "styles.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  assert.ok(app.includes("function renderComboBasketImage(b)"));
  assert.ok(app.includes("const components=Array.isArray(b.items)?b.items:[]"));
  assert.ok(app.includes("components.map(item=>"));
  assert.ok(app.includes("item.imageUrl"));
  assert.ok(app.includes("resolveComboBasketPhoto(name,item.imageUrl)"));
  assert.ok(app.includes("data-fallback"));
  assert.ok(app.includes("تصویر در دسترس نیست"));
  assert.ok(app.includes("combo-basket-image-tile"));
  assert.ok(app.includes("combo-basket-tile-name"));
  assert.ok(app.includes("combo-basket-image-grid"));
  assert.ok(styles.includes(".combo-basket-image-grid"));
  assert.ok(styles.includes(".combo-basket-image-grid.is-many"));
  assert.ok(styles.includes(".combo-basket-image-tile"));
  assert.ok(app.includes("همراه خانواده"));
  assert.ok(app.includes("شارژ و انرژی"));
  assert.ok(app.includes("موسیقی و سرگرمی"));
  assert.ok(app.includes("کامپیوتر و میزکار"));
  assert.ok(app.includes("لوازم جانبی کنسول"));
  assert.ok(app.includes("combo-collection-grid"));
  const collectionUrls = [...app.matchAll(/key:"(family|power|audio|value|gift|wholesale|workspace|gaming|console)"[^}]*image:"(https:\/\/images\.pexels\.com\/photos\/[^"]+)"/g)];
  assert.equal(collectionUrls.length, 9, "All nine curated collections need a photographic asset");
  assert.equal(new Set(collectionUrls.map(match=>match[1])).size, 9, "Each collection key must appear once");
  assert.equal(new Set(collectionUrls.map(match=>match[2])).size, 9, "Each collection needs a distinct photograph");
  assert.ok(!collectionUrls.some(match=>match[2].endsWith(".svg")), "Collection art must be photographic, not vector illustration");
  for (const file of [
    "photos/4032362/pexels-photo-4032362.jpeg",
    "photos/4195335/pexels-photo-4195335.jpeg",
    "photos/6322654/pexels-photo-6322654.jpeg",
    "photos/11297769/pexels-photo-11297769.jpeg"
  ]) assert.ok(html.includes("images.pexels.com/"+file), "Homepage slide missing photographic asset: "+file);
  assert.ok(worker.includes("./radin-2026-photo-editorial.css"));
  assert.ok(app.includes("combo-collection-image-frame"));
  assert.ok(app.includes("combo-collection-image"));
  assert.ok(app.includes("combo-collection-image-fallback"));
  assert.ok(!app.includes("const productPhotos=related.flatMap"));
  assert.ok(app.includes("combo-collection-basket-section"));
  assert.ok(app.includes("item.imageUrl"));
  assert.ok(!app.includes("const photos=group.photos.map((name,index)=>({name,url:categoryPhoto(name),index}));"));
  assert.ok(!app.includes("combo-collection-icon"));
  assert.ok(app.includes("combo-folder-grid"));

  assert.ok(app.includes("function comboRootPhoto(folder={})"));
  const comboRootPhotoStart = app.indexOf("function comboRootPhoto(folder={})");
  const comboRootPhotoEnd = app.indexOf("\n}", comboRootPhotoStart);
  const comboRootPhotoBlock = app.slice(comboRootPhotoStart, comboRootPhotoEnd);
  const comboRootPhotoUrls = comboRootPhotoBlock.match(/"https:[^"]+"/g) || [];
  assert.equal(comboRootPhotoUrls.length, 6, "All six root categories need dedicated photos");
  assert.equal(new Set(comboRootPhotoUrls).size, 6, "Every root category needs a distinct photo");
  assert.ok(app.includes('class="combo-root-photo"'));
  assert.ok(styles.includes(".combo-root-photo img"));

  assert.ok(app.includes("function comboFolderPhoto(folder={})"));
  const comboFolderPhotoBlock = app.match(/function comboFolderPhoto\(folder=\{\}\)\{([\s\S]*?)\n\}/)?.[1] || "";
  const comboFolderPhotoUrls = [...comboFolderPhotoBlock.matchAll(/^\s*"[a-z-]+":\s*"(https:\/\/[^"]+)"/gm)].map(match=>match[1]);
  assert.equal(comboFolderPhotoUrls.length, 30, "All 30 combo-basket subfolders need a dedicated photo");
  assert.equal(new Set(comboFolderPhotoUrls).size, 30, "Every combo-basket subfolder needs a distinct photo");
  assert.ok(comboFolderPhotoUrls.every(url=>url.includes("images.pexels.com/photos/")), "Subfolder images must use the curated Pexels photo source");
  assert.ok(app.includes('class="combo-folder-photo"'));
  assert.ok(styles.includes(".combo-folder-photo img"));

  assert.ok(styles.includes(".combo-collection-card"));
  assert.ok(styles.includes(".combo-collection-photo-art"));
  assert.ok(styles.includes(".combo-collection-image-frame"));
  assert.ok(styles.includes(".combo-collection-image{display:block;width:100%;height:100%;object-fit:cover"));
  assert.ok(styles.includes(".combo-collection-image-fallback"));
  assert.ok(styles.includes(".combo-root-section"));
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
});


test("customer-built basket selection is enabled for every in-stock product variant", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(app.includes("customBasketSettings: { enabled: true }"));
  assert.ok(app.includes("state.customBasketSettings={enabled:true};"));
  assert.ok(app.includes("const customButton=state.customBasketSettings.enabled"));
  assert.ok(app.includes('data-custom-select="'));

  assert.ok(app.includes("const variantHtml=p.variants.map(v=>{"));
  assert.ok(app.includes("(inStock?'':'disabled')"));
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
});


test("customer-built baskets enforce 5 to 15 distinct models and at most 10 units per model", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const server = readFileSync(resolve(repoRoot, "backend/src/server.js"), "utf8");
  assert.ok(app.includes("state.customBasketSelections.length>=15"));
  assert.ok(app.includes("حداقل ۵ و حداکثر ۱۵ مدل متفاوت"));
  assert.ok(server.includes(".max(15).default([])"));
  assert.ok(server.includes("maxDistinctProducts: 15"));
});

test("custom basket model cap is enforced in the storefront and checkout API", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const server = readFileSync(resolve(repoRoot, "backend/src/server.js"), "utf8");
  assert.ok(app.includes("state.customBasketSelections.length>=15"));
  assert.ok(app.includes("حداقل ۵ و حداکثر ۱۵ مدل متفاوت"));
  assert.ok(server.includes(".max(15).default([])"));
  assert.ok(server.includes("maxDistinctProducts: 15"));
});

test("admin pricing settings expose the approved 17 percent real-profit share", () => {
  const admin = readFileSync(resolve(pwaRoot, "admin/admin/app.js"), "utf8");
  const pricing = readFileSync(resolve(repoRoot, "backend/src/pricing-service.js"), "utf8");
  assert.ok(admin.includes('name="customBasketProfitShare"'));
  assert.ok(admin.includes("customBasketProfitShareBps:percentToBps(\"customBasketProfitShare\")"));
  assert.ok(pricing.includes("customBasketProfitShareBps: 1700"));
});

test("custom basket live preview is calculated server-side from current FIFO landed cost", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const server = readFileSync(resolve(repoRoot, "backend/src/server.js"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  assert.ok(app.includes("/public/custom-basket-preview"));
  assert.ok(app.includes("data-custom-basket-preview"));
  assert.ok(server.includes('app.post("/public/custom-basket-preview"'));
  assert.ok(server.includes("calculateCustomBasketLinePricing"));
  assert.ok(server.includes("lots,"));
  const previewStart = server.indexOf('app.post("/public/custom-basket-preview"');
  const previewEnd = server.indexOf("\napp.", previewStart + 1);
  const previewRoute = server.slice(previewStart, previewEnd);
  assert.ok(previewStart >= 0 && previewEnd > previewStart);
  assert.ok(previewRoute.includes("salesTotal: calculation.salesTotal"));
  assert.ok(previewRoute.includes("costAvailable: calculation.costAvailable"));
  assert.ok(!previewRoute.includes("...calculation"));
  assert.ok(!previewRoute.includes("totalCost"));
  assert.ok(server.includes("profitShareBps"));
  assert.ok(html.includes("app.js?v=20270101-custom-basket-live-01"));
  assert.ok(worker.includes("./app.js?v=20270101-custom-basket-live-01"));
  assert.ok(worker.includes("radin-customer-v173-radin-full-experience-polls-20270102"));
});


test("mobile action grid uses the consolidated header styles and cable photos fill their frame", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const header = readFileSync(resolve(pwaRoot, "radin-header-refinement.css"), "utf8");
  const editorial = readFileSync(resolve(pwaRoot, "radin-2026-photo-editorial.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes('href="radin-header-refinement.css"'));
  assert.ok(!html.includes('grid-template-areas:"install account cart"'));
  assert.ok(!html.includes('id="radin-mobile-header-final-recovery"'));
  assert.ok(header.includes('grid-template-areas:"brand partner actions"'));
  assert.ok(header.includes(".radin-site-header .topbar-actions"));
  assert.ok(editorial.includes("RADIN STOREFRONT — consolidated editorial system"));
  assert.ok(editorial.includes("object-fit: cover !important") && editorial.includes("object-position: center 42% !important"));
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
  assert.ok(worker.includes("radin-customer-runtime-v37"));
});

test("consolidated editorial CSS retains accessible category shortcuts without the conflicting overlay", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const editorial = readFileSync(resolve(pwaRoot, "radin-2026-photo-editorial.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes('radin-2026-photo-editorial.css?v=160'));
  assert.ok(html.includes('radin-2026-experience-layer.css?v=20261231-reference-storefront-01'));
  assert.ok(html.includes('app.js?v=20270101-custom-basket-live-01'));
  assert.match(worker, /radin-customer-v173-radin-full-experience-polls-20270102/);
  assert.ok(worker.includes("'./app.js?v=20270101-custom-basket-live-01'"));
  assert.ok(html.includes('radin-storefront-story-sections.css?v=20261231-story-02'));
  assert.ok(worker.includes("'./radin-storefront-story-sections.css?v=20261231-story-02'"));
  assert.ok(editorial.includes('.product-category-open'));
  assert.ok(editorial.includes('.category-home'));
});


test("homepage explains real customer-club benefits instead of presenting the club as an image-only promo", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "radin-club-discovery.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes('class="radin-club-discovery"'));
  assert.ok(html.includes('href="#club"'));
  assert.ok(html.includes("ماموریت و امتیاز"));
  assert.ok(html.includes("هدیه‌های قابل دریافت"));
  assert.ok(html.includes("دعوت از دوستان"));
  assert.ok(html.includes("مسیر پیشرفت تو"));
  assert.ok(styles.includes(".radin-club-discovery"));
  assert.ok(worker.includes("'./radin-club-discovery.css?v=20261231-club-discovery-01'"));
});

test("final storefront styles load after search refinements so later CSS cannot silently override the visual release", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const search = html.indexOf('radin-search-refinement.css?v=137');
  const editorial = html.indexOf('radin-2026-photo-editorial.css?v=160');
  const club = html.indexOf('radin-club-discovery.css?v=20261231-club-discovery-01');
  assert.ok(search >= 0 && editorial > search && club > editorial);
});

test("cable image framing targets each product rather than its parent category row", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const editorial = readFileSync(resolve(pwaRoot, "radin-2026-photo-editorial.css"), "utf8");
  assert.ok(app.includes('data-product-category=') && app.includes('data-product-name='));
  assert.ok(editorial.includes('.product[data-product-category*="کابل"] .product-gallery-open'));
  assert.ok(editorial.includes('.product[data-product-name*="کابل"] .product-gallery-open'));
  assert.ok(editorial.includes(".product[data-product-category*=\"کابل\"] .product-gallery-open") && editorial.includes("min-height: 118px !important"));
  assert.ok(editorial.includes("object-fit: cover !important") && editorial.includes("object-position: center 42% !important"));
});


test("mobile bottom navigation can leave the account drawer and keeps touch targets accessible", () => {
  const navigation = readFileSync(resolve(pwaRoot, "radin-bottom-navigation.js"), "utf8");
  const navigationStyles = readFileSync(resolve(pwaRoot, "radin-bottom-navigation.css"), "utf8");
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  assert.ok(navigation.includes("window.RadinCustomerAuth?.closeAccount?.();"));
  assert.ok(navigation.includes("document.getElementById('cartOpen')?.click();"));
  assert.ok(navigation.includes("radin:account-closed"));
  assert.ok(account.includes("window.dispatchEvent(new Event('radin:account-closed'));"));
  assert.ok(navigationStyles.includes("position:fixed;z-index:90"));
  assert.ok(navigationStyles.includes("min-height:58px"));
});


test("empty curated collections stay as complete photo cards without duplicate empty panels", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const editorial = readFileSync(resolve(pwaRoot, "radin-2026-photo-editorial.css"), "utf8");
  assert.ok(app.includes("const collectionAction=related.length"));
  assert.ok(app.includes("if(!related.length)return '';"));
  assert.ok(app.includes("combo-collection-empty-note"));
  assert.ok(!app.includes("هنوز سبد واقعی به این مجموعه متصل نشده است"));
  assert.ok(editorial.includes("grid-template-columns: repeat(2, minmax(0, 1fr)) !important;"));
  assert.ok(editorial.includes(".combo-collection-card:last-child:nth-child(odd)"));
  assert.ok(editorial.includes(".combo-collection-photo-art {") && editorial.includes("height: 210px !important;"));
});


test("production deploy verification matches the current PWA cache and editorial stylesheet versions", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const workflow = readFileSync(resolve(pwaRoot, "../.github/workflows/radin-cloudflare-pages-deploy.yml"), "utf8");
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
  assert.ok(html.includes("radin-2026-photo-editorial.css?v=160"));
  assert.ok(workflow.includes('EXPECTED_CACHE="$(sed -n'));
  assert.ok(workflow.includes("radin-2026-photo-editorial.css?v=160"));
  assert.ok(workflow.includes("x-content-type-options: *nosniff"));
  assert.ok(workflow.includes("referrer-policy: *strict-origin-when-cross-origin"));
  assert.ok(workflow.includes("permissions-policy:.*microphone="));
  assert.ok(workflow.includes("/api/health?radin_verify=$GITHUB_SHA"));
  assert.ok(workflow.includes('"database":"connected"'));
  assert.ok(workflow.includes('rel="canonical"'));
});


test("v143 mobile bottom navigation uses refined icon tiles and preserves touch targets", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "radin-bottom-navigation.css"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const workflow = readFileSync(resolve(pwaRoot, "../.github/workflows/radin-cloudflare-pages-deploy.yml"), "utf8");
  assert.equal((html.match(/data-bottom-nav="(?:home|categories|cart|account)"/g) || []).length, 4);
  assert.equal((html.match(/class="radin-bottom-icon"/g) || []).length, 4);
  assert.ok(styles.includes(".radin-bottom-item.is-active .radin-bottom-icon"));
  assert.ok(styles.includes("min-height:58px"));
  assert.ok(styles.includes("prefers-reduced-motion:reduce"));
  assert.match(worker, /const CACHE = 'radin-customer-v\d+-[a-z0-9-]+';/);
  assert.ok(workflow.includes('EXPECTED_CACHE="$(sed -n'));
});


test("Club fallback contests clearly disclose that practice questions award no points or prizes", () => {
  const source = readFileSync(resolve(pwaRoot, "club-contests.js"), "utf8");
  assert.match(source, /localOnly:true/);
  assert.match(source, /امتیاز یا جایزه‌ای ثبت نمی‌کنند/);
  assert.match(source, /host\.innerHTML = practiceNotice \+ [\'"]<div class="radin-contest-grid">[\'"] \+ result\.items\.map/);
});

test("product detail and image gallery use a clear premium purchase layout", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const detail = readFileSync(resolve(pwaRoot, "detail.js"), "utf8");
  const editorial = readFileSync(resolve(pwaRoot, "radin-2026-photo-editorial.css"), "utf8");
  assert.ok(html.includes('id="productDetail"'));
  assert.ok(detail.includes('class="detail-layout"'));
  assert.ok(detail.includes('class="detail-main-image"'));
  assert.ok(detail.includes('class="detail-variant'));
  assert.ok(editorial.includes("#productDetail .detail-layout"));
  assert.ok(editorial.includes("#productDetail .detail-add"));
  assert.ok(editorial.includes("#productGallery.product-gallery:not(.hidden)"));
  assert.ok(editorial.includes("grid-template-columns: minmax(0, 1fr)"));
});


test("storefront home stays a visual category landing page and products open in isolated category pages", () => {
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const story = readFileSync(resolve(pwaRoot, "radin-storefront-story-sections.css"), "utf8");
  assert.ok(app.includes("document.body.classList.toggle('radin-category-view-active',Boolean(state.categoryViewId))"));
  assert.ok(app.includes("productsShowcase.hidden=!showResults"));
  assert.ok(app.includes("String(p.category?.id)===String(cat)"));
  assert.ok(app.includes("productsHost.innerHTML=''"));
  assert.ok(readFileSync(resolve(pwaRoot, "index.html"), "utf8").includes('id="radinCategoryDirectory"'));
  assert.ok(story.includes("body.radin-category-view-active main> :not(#radinCategoryDirectory):not(.radin-products-showcase)"));
  assert.ok(story.includes(".radin-products-showcase[hidden]{display:none!important}"));
});

test("six homepage shortcut cards use six distinct photos and club benefit cards use four distinct editorial photos", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const story = readFileSync(resolve(pwaRoot, "radin-storefront-story-sections.css"), "utf8");
  const start = html.indexOf('<nav class="radin-journey-nav"');
  const end = html.indexOf("</nav>", start);
  const nav = html.slice(start, end);
  const images = [...nav.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
  assert.equal(images.length, 6);
  assert.equal(new Set(images).size, 6);
  const clubImages = [
    "https://images.pexels.com/photos/5685890/pexels-photo-5685890.jpeg?auto=compress&cs=tinysrgb&w=900",
    "https://images.pexels.com/photos/7561034/pexels-photo-7561034.jpeg?auto=compress&cs=tinysrgb&w=900",
    "https://images.pexels.com/photos/6140959/pexels-photo-6140959.jpeg?auto=compress&cs=tinysrgb&w=900",
    "https://images.pexels.com/photos/5717258/pexels-photo-5717258.jpeg?auto=compress&cs=tinysrgb&w=900"
  ];
  assert.equal(new Set(clubImages).size, 4);
  for (const url of clubImages) assert.ok(story.includes(url));
  assert.ok(html.includes("ماموریت‌های کوتاه و مشخص"));
  assert.ok(html.includes("اعتبار معرفی‌های تأییدشده"));
});


test("Radin live pulse rotates eligible real destinations on a configurable ten-second autonomous schedule", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const live = readFileSync(resolve(pwaRoot, "live-monitor.js"), "utf8");
  const detail = readFileSync(resolve(pwaRoot, "detail.js"), "utf8");
  const styles = readFileSync(resolve(pwaRoot, "radin-live-pulse-autopilot.css"), "utf8");
  const admin = readFileSync(resolve(pwaRoot, "admin/admin/app.js"), "utf8");
  const server = readFileSync(resolve(pwaRoot, "../backend/src/server.js"), "utf8");
  const customerRoutes = readFileSync(resolve(pwaRoot, "../backend/src/customer-routes.js"), "utf8");
  const schema = readFileSync(resolve(pwaRoot, "../backend/prisma/schema.prisma"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  assert.ok(html.includes("radin-live-pulse-autopilot.css?v=20261231-live-pulse-01"));
  assert.ok(html.includes("live-monitor.js?v=20261231-live-pulse-02"));
  assert.ok(live.includes("setInterval(()=>show(index+1)"));
  assert.ok(live.includes('get("/public/live-pulse/settings")'));
  assert.ok(live.includes('data-pulse-product='));
  assert.ok(live.includes("RadinOpenProductDetail"));
  assert.ok(!live.includes("input.value=item.title"));
  assert.ok(detail.includes("window.RadinOpenProductDetail"));
  assert.ok(detail.includes("state.products.push(productData)"));
  assert.ok(live.includes("data-pulse-content="));
  assert.ok(live.includes("data-pulse-basket"));
  assert.ok(live.includes("data-pulse-content"));
  assert.ok(live.includes("86400000"));
  assert.ok(admin.includes("livePulseIntervalSeconds"));
  assert.ok(admin.includes("livePulseNewsPerDay"));
  assert.ok(server.includes("/public/live-pulse/settings"));
  assert.ok(server.includes("livePulseDiscountsPerDay"));
  assert.ok(customerRoutes.includes("prisma.clubNewsItem.findMany"));
  assert.ok(customerRoutes.includes('status: "PUBLISHED", source: { is: { enabled: true } }'));
  assert.ok(customerRoutes.includes("translatedTitle || item.title"));
  assert.ok(schema.includes("livePulseBasketsPerDay"));
  assert.ok(styles.includes(".radin-pulse-card"));
  assert.ok(styles.includes(".radin-pulse-dialog"));
  assert.ok(worker.includes("radin-customer-v173-radin-full-experience-polls-20270102"));
});

test("live pulse product, basket, and club actions open their real destinations", () => {
  const live = readFileSync(resolve(pwaRoot, "live-monitor.js"), "utf8");
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const detail = readFileSync(resolve(pwaRoot, "detail.js"), "utf8");
  const club = readFileSync(resolve(pwaRoot, "club-content.js"), "utf8");

  // Product cards open the actual product detail view, including product data
  // when the product is not already present in the storefront's loaded list.
  assert.match(live, /window\.RadinOpenProductDetail\(item\.product\?\.id\|\|item\.id\.slice\(8\),item\.product\)/);
  assert.match(detail, /window\.RadinOpenProductDetail = \(id, productData\) => openProduct\(id, productData\)/);
  assert.match(detail, /state\.products\.push\(productData\)/);

  // Ready-basket details and the add-to-cart action must reach the same real
  // basket/cart handlers used by the storefront product listing.
  assert.match(live, /function openBasket\(id\)/);
  assert.match(live, /data-pulse-add=/);
  assert.match(live, /querySelector\('\[data-add-combo=/);
  assert.match(app, /data-add-combo=/);
  assert.match(app, /function addComboToCart\(id\)/);

  // Both static and dynamic club content cards expose a working detail action.
  assert.match(live, /window\.RadinOpenClubContent/);
  assert.match(club, /data-open-radin-content/);
  assert.match(club, /card\.querySelector\("\[data-open-radin-content\]"\)\.addEventListener\("click", open\)/);
  assert.match(club, /card\.addEventListener\("keydown"/);
});


test("customer order history is scoped to the authenticated customer and paginated", () => {
  const server = readFileSync(resolve(repoRoot, "backend/src/customer-routes.js"), "utf8");
  const start = server.indexOf('router.get("/orders", requireCustomerAuth');
  const end = server.indexOf('router.get("/products"', start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);
  assert.match(route, /where: \{ customerId: req\.customer\.id \}/);
  assert.match(route, /prisma\.order\.count\(/);
  assert.match(route, /skip: \(page - 1\) \* limit/);
  assert.match(route, /take: limit/);
  assert.match(route, /totalPages/);
  assert.match(route, /hasPrevious: page > 1/);
  assert.match(route, /hasNext: page < totalPages/);
  assert.match(route, /\{ createdAt: "desc" \},\s*\{ id: "desc" \}/);
});

test("customer account can navigate older and newer order-history pages accessibly", () => {
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  assert.match(html, /id="accountOrders"/);
  assert.match(html, /id="accountOrderList"/);
  assert.match(account, /\/orders\?page=\$\{/);
  assert.match(account, /data-account-order-page/);
  assert.match(account, /صفحه‌بندی سفارش‌ها/);
  assert.match(account, /aria-live', 'polite'/);
  assert.match(account, /سفارش‌های قدیمی‌تر/);
  assert.match(account, /سفارش‌های جدیدتر/);
});


test("customer order history exposes only the authenticated customer's return-case tracking details", () => {
  const server = readFileSync(resolve(repoRoot, "backend/src/customer-routes.js"), "utf8");
  const start = server.indexOf('router.get("/orders", requireCustomerAuth');
  const end = server.indexOf('router.get("/products"', start);
  assert.ok(start >= 0 && end > start);
  const route = server.slice(start, end);
  assert.match(route, /where: \{ customerId: req\.customer\.id \}/);
  assert.match(route, /customerReturns: \{/);
  assert.match(route, /returnNumber: true/);
  assert.match(route, /status: true/);
  assert.match(route, /decision: true/);
  assert.match(route, /refundAmount: true/);
  assert.match(route, /storeCreditAmount: true/);
  assert.match(route, /customerReturns: \(order\.customerReturns \|\| \[\]\)\.map/);
});

test("customer account displays return-case status and recorded financial outcome without direct refund controls", () => {
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  assert.match(account, /پیگیری مرجوعی‌های این سفارش/);
  assert.match(account, /درخواست ثبت شده و در انتظار بررسی/);
  assert.match(account, /در حال بررسی کالا/);
  assert.match(account, /نتیجه بررسی/);
  assert.match(account, /مبلغ بازپرداخت ثبت‌شده/);
  assert.match(account, /اعتبار خرید ثبت‌شده/);
  assert.doesNotMatch(account, /data-customer-return-submit/);
});


test("customer return tracking does not expose staff-only internal notes", () => {
  const server = readFileSync(resolve(repoRoot, "backend/src/customer-routes.js"), "utf8");
  const start = server.indexOf('router.get("/orders", requireCustomerAuth');
  const end = server.indexOf('router.get("/products"', start);
  const route = server.slice(start, end);
  assert.doesNotMatch(route, /note: true/);
  assert.doesNotMatch(route, /note: row\.note/);
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  assert.doesNotMatch(account, /returnCase\.note/);
});


test("customer can submit a return-review intake tied to an order item without creating a formal return or refund", () => {
  const account = readFileSync(resolve(pwaRoot, "account.js"), "utf8");
  const routes = readFileSync(resolve(repoRoot, "backend/src/customer-routes.js"), "utf8");
  assert.match(account, /account-order-return-request/);
  assert.match(account, /\/club\/feedback\/mine/);
  assert.match(account, /\/club\/feedback/);
  assert.match(account, /شناسه سفارش:/);
  assert.match(account, /تعداد درخواستی:/);
  assert.match(account, /این ثبت به معنی تأیید مرجوعی یا بازپرداخت نیست/);
  assert.match(routes, /router\.post\("\/club\/feedback", requireCustomerAuth/);
  assert.match(routes, /data:\{customerId:req\.customer\.id,category,title,body,wantsPublic\}/);
  assert.doesNotMatch(account, /customerReturn\.create|\/customer-returns/);
});


test("admin return workspace reviews customer intake and creates a formal return only after staff item verification", () => {
  const admin = readFileSync(resolve(pwaRoot, "admin/admin/app.js"), "utf8");
  const start = admin.indexOf("async function customerReturnsPage()");
  const end = admin.indexOf("\nfunction radinBrandQrDataUrl(", start);
  assert.ok(start >= 0 && end > start);
  const page = admin.slice(start, end);
  assert.match(page, /درخواست‌های مرجوعی مشتریان/);
  assert.match(page, /currentStaff\?\.role!=="OWNER"/);
  assert.match(page, /action==="review-intake"/);
  assert.match(page, /readLine\("شماره سفارش:"\)/);
  assert.match(page, /loadReturnOrders\(1,orderNumber\)/);
  assert.match(page, /لطفاً قلم و تعداد را با اقلام واقعی سفارش تطبیق دهید/);
  assert.match(page, /api\("\/admin\/customer-returns"/);
  assert.match(page, /status:"ANSWERED"/);
});

test("customer return intake conversion still uses delivered orders and existing formal return safeguards", () => {
  const server = readFileSync(resolve(repoRoot, "backend/src/server.js"), "utf8");
  const ordersStart = server.indexOf('app.get("/admin/orders"');
  const ordersEnd = server.indexOf('app.post("/admin/orders/:id/payments"', ordersStart);
  const ordersRoute = server.slice(ordersStart, ordersEnd);
  assert.match(ordersRoute, /picker \? \{ status: "DELIVERED" \}/);
  const createStart = server.indexOf('app.post(\n  "/admin/customer-returns"');
  assert.ok(createStart >= 0);
  const createEnd = server.indexOf('app.patch(\n  "/admin/customer-returns/:id/receive"', createStart);
  const createRoute = server.slice(createStart, createEnd);
  assert.match(createRoute, /allowRoles\("OWNER", "ORDER_MANAGER"\)/);
  assert.match(createRoute, /orderId: z\.string\(\)\.trim\(\)\.min\(1\)/);
  assert.match(createRoute, /items: z\.array/);
});


test("admin product image removal detaches only the selected product reference and protects shared or legacy static files", () => {
  const server = readFileSync(resolve(repoRoot, "backend/src/server.js"), "utf8");
  const admin = readFileSync(resolve(pwaRoot, "admin/admin/app.js"), "utf8");
  const start = server.indexOf('app.delete("/admin/products/:id/images"');
  const end = server.indexOf('app.patch("/admin/products/:id"', start);
  assert.ok(start >= 0 && end > start, "product image removal route was not found");
  const route = server.slice(start, end);
  assert.match(route, /allowRoles\("OWNER", "WAREHOUSE"\)/);
  assert.match(route, /currentImages\.includes\(url\)/);
  assert.match(route, /images:\s*\{\s*has:\s*url\s*\}/);
  assert.match(route, /sharedCount\s*>\s*0/);
  assert.match(route, /getProductImageObjectKeyFromPublicUrl\(url\)/);
  assert.match(route, /deleteProductImageObject\(neonStorageKey\)/);
  assert.match(route, /radin-store.*assets.*products/);
  assert.match(route, /فایل قدیمی در مخزن ثابت سایت باقی می‌ماند/);
  assert.doesNotMatch(route, /api\.github\.com/);
  assert.match(admin, /data-delete-image=/);
  assert.match(admin, /method:"DELETE"/);
  assert.match(admin, /اگر محصول دیگری از آن استفاده کند، فایل اصلی محفوظ می‌ماند/);
});


test("unified storefront includes all 11 linked Club experiences and wholesale editorial journeys", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const clubCss = readFileSync(resolve(pwaRoot, "radin-club-editorial.css"), "utf8");
  const wholesaleCss = readFileSync(resolve(pwaRoot, "radin-wholesale-editorial.css"), "utf8");
  const cards = [...html.matchAll(/class="radin-club-experiences-card/g)];
  const clubStart = html.indexOf('<section class="radin-club-experiences"');
  const clubEnd = html.indexOf('<div class="club-footer">', clubStart);
  const club = html.slice(clubStart, clubEnd);
  const imageUrls = [...club.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
  assert.equal(cards.length, 11);
  assert.equal(new Set(imageUrls).size, 11);
  assert.ok(html.includes("۱۱ راه برای همراهی، یادگیری و جایزه گرفتن"));
  assert.ok(html.includes("RADIN · CASH PARTNERSHIP"));
  assert.ok(html.includes("RADIN · CREDIT PARTNERSHIP"));
  assert.ok(html.includes("radin-club-editorial.css?v=20270101-eleven-experiences-01"));
  assert.ok(html.includes("radin-wholesale-editorial.css?v=20270101-editorial-03"));
  assert.ok(clubCss.includes(".radin-club-experiences-grid"));
  assert.ok(wholesaleCss.includes("#radinPartnership .radin-partnership-card.credit"));
  assert.ok(worker.includes("radin-customer-v173-radin-full-experience-polls-20270102"));
  assert.ok(worker.includes("radin-club-editorial.css?v=20270101-eleven-experiences-01"));
  assert.ok(worker.includes("radin-wholesale-editorial.css?v=20270101-editorial-03"));
});

test("analytics and weekly appreciation interfaces are wired to their actual handlers", () => {
  const html = readFileSync(resolve(pwaRoot, "index.html"), "utf8");
  const worker = readFileSync(resolve(pwaRoot, "sw.js"), "utf8");
  const app = readFileSync(resolve(pwaRoot, "app.js"), "utf8");
  const admin = readFileSync(resolve(pwaRoot, "admin/admin/app.js"), "utf8");
  const club = readFileSync(resolve(pwaRoot, "club.js"), "utf8");
  const polls = readFileSync(resolve(pwaRoot, "club-polls.js"), "utf8");
  assert.ok(app.includes("sendRadinAnalytics('PAGE_VIEW')"));
  assert.ok(app.includes("loadProductReactionData"));
  assert.ok(app.includes("data-product-reaction"));
  assert.ok(admin.includes("async function analyticsPage"));
  assert.ok(admin.includes('document.getElementById("analyticsTab").onclick'));
  assert.ok(admin.includes("async function weeklyAppreciationPage"));
  assert.ok(admin.includes('document.getElementById("weeklyAppreciationTab").onclick'));
  assert.ok(club.includes("club-reward-journey"));
  assert.ok(polls.includes("data-club-open-polls"));
  assert.ok(polls.includes("/customer/club/polls/"));
  assert.ok(html.includes("club-polls.js?v=20270102-polls-01"));
  assert.ok(html.includes("radin-club-polls.css?v=20270102-polls-01"));
  assert.ok(worker.includes("radin-customer-v173-radin-full-experience-polls-20270102"));
  assert.ok(worker.includes("club-polls.js?v=20270102-polls-01"));
  assert.ok(worker.includes("radin-club-polls.css?v=20270102-polls-01"));
});

const CACHE = 'radin-customer-v174-playground-visual-refresh';
const RUNTIME = 'radin-customer-runtime-v37';

const CORE = [
  './',
  './index.html',
  './styles.css',
  './radin-photo-banners.css',
  './radin-visual-redesign.css',
  './radin-2026-photo-editorial.css',
  './radin-2026-photo-editorial.css?v=160',
  './radin-club-discovery.css?v=20261231-club-discovery-01',
  './radin-club-world.css?v=20270102-playground-02',
  './radin-2026-experience-layer.css?v=20261231-storefront-grid-01',
  './radin-2026-experience-layer.css?v=20261231-reference-storefront-01',
  './radin-storefront-story-sections.css?v=20261231-story-02',
  './radin-club-world.js?v=20270102-playground-02',
  './radin-storefront-unified.css?v=20261231-radin-unified-02',
  './radin-homepage-journey.css?v=20270102-journey-03',
  './radin-search-refinement.css',
  './radin-search-refinement.css?v=137',
  './radin-smart-search.css',
  './radin-smart-search.css?v=164-voice-search-results',
  './assets/radin-homepage-atmosphere.svg',
  './assets/radin-categories-art.svg',
  './assets/radin-search-art.svg',
  './assets/radin-products-art.svg',
  './assets/radin-baskets-art.svg',
  './assets/radin-club-art.svg',
  './assets/radin-partners-art.svg',
  './assets/radin-memory-art.svg',
  './assets/radin-reaction-art.svg',
  './assets/radin-quiz-art.svg',
  './assets/radin-guess-art.svg',
  './mobile-layout-correction.css',
  './radin-brand-identity.css',
  './radin-bottom-navigation.css',
  './radin-header-refinement.css',
  './live-monitor-refinement.css',
  './radin-catalog-showcase.css',
  './club-image-fallbacks.css',
  './radin-club-editorial.css?v=20270102-club-discovery-02',
  './radin-wholesale-editorial.css?v=20270101-editorial-03',
  './radin-club-experience.css?v=20261231-club-editorial-02',
  './radin-partnership-category-showcase.css',
  './assets/radin-live-monitor-art.svg',
  './storefront-redesign.css',
  './storefront-experience.css',
  './config.js',
  './locale.js',
  './search.js',
  './app.js',
  './app.js?v=20270101-custom-basket-live-01',
  './radin-bottom-navigation.js',
  './account.js',
  './partnership.js',
  './detail.js',
  './gallery.js',
  './carousel.js', './live-monitor.js?v=20261231-live-pulse-02', './radin-live-pulse-autopilot.css?v=20261231-live-pulse-01', './club.js?v=20261231-club-editorial-02',
  './club-feedback.js', './club-reviews.js',
  './club-contests.js',
  './assets/banners/radin-storefront.svg',
  './assets/banners/radin-bundles.svg',
  './assets/banners/radin-club.svg',
  './assets/banners/radin-business.svg',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/radin-symbol.svg',"./assets/club/hero-gadgets.svg",
  "./assets/club/guide-cable.svg",
  "./assets/club/guide-battery.svg",
  "./assets/club/guide-audio.svg",
  "./club-content.js?v=20270102-discovery-order-02"
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const responses = await Promise.all(
      CORE.map(file => fetch(file, { cache: 'reload' }))
    );

    if (responses.some(response => !response.ok || response.type !== 'basic')) {
      throw new Error('هسته آفلاین کامل دریافت نشد؛ نسخه قبلی حفظ می‌شود.');
    }

    const cache = await caches.open(CACHE);
    await Promise.all(
      CORE.map((file, index) => cache.put(file, responses[index]))
    );

    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key =>
        key.startsWith('radin-customer-') &&
        key !== CACHE &&
        key !== RUNTIME
      )
      .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

async function fetchWithTimeout(request, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    return await fetch(request, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (url.pathname.startsWith('/admin/')) return;

  if (request.method === 'GET' && request.destination === 'image' && ['images.unsplash.com','images.pexels.com'].includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetchWithTimeout(request);
        if (response && (response.ok || response.type === 'opaque')) await cache.put(request, response.clone());
        return response;
      } catch (_) {
        return new Response('', { status: 504, statusText: 'Image unavailable offline' });
      }
    })());
    return;
  }

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    request.headers.has('authorization')
  ) return;

  const navigation = request.mode === 'navigate';
  const staticAsset =
    ['script', 'style', 'image', 'font', 'manifest'].includes(request.destination) ||
    /\.(?:js|css|png|jpe?g|webp|svg|ico|woff2?|webmanifest)$/i.test(url.pathname);

  if (!navigation && !staticAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(navigation ? CACHE : RUNTIME);

    try {
      const response = await fetchWithTimeout(request, { cache: 'reload' });

      if (
        response &&
        response.ok &&
        response.type === 'basic' &&
        response.headers.get('Cache-Control') !== 'no-store'
      ) {
        await cache.put(request, response.clone());
      }

      return response;
    } catch (_) {
      const saved = await cache.match(request);
      if (saved) return saved;

      if (navigation) {
        const shell = await caches.open(CACHE);
        const home = await shell.match('./index.html');
        if (home) return home;
      }

      return new Response(
        'اتصال اینترنت برقرار نیست. پس از اتصال دوباره تلاش کنید.',
        {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }
      );
    }
  })());
});

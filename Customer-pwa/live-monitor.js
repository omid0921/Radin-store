(() => {
  const root = document.getElementById("radinLiveMonitor");
  const track = document.getElementById("radinMonitorTrack");
  const dotsBox = document.getElementById("radinMonitorDots");
  const status = document.getElementById("radinMonitorStatus");
  const previous = document.getElementById("radinMonitorPrev");
  const next = document.getElementById("radinMonitorNext");
  const api = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
  if (!root || !track || !dotsBox || !api) return;

  let slides = [];
  let current = 0;
  let timer = null;
  let refreshTimer = null;
  let paused = false;
  let loading = false;
  let startX = 0;

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const safeImage = value => {
    if (!value) return "";
    try {
      const url = new URL(String(value), window.location.origin);
      return url.protocol === "https:" || url.origin === window.location.origin ? url.href : "";
    } catch { return ""; }
  };

  const money = value => {
    const amount = Number(value || 0);
    return Number.isFinite(amount) && amount > 0 ? window.RadinLocale.formatMoney(amount) : "";
  };

  const listFrom = (data, keys = []) => {
    if (Array.isArray(data)) return data;
    for (const key of keys) if (Array.isArray(data?.[key])) return data[key];
    return [];
  };

  async function getJson(path) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(api + path, {
        method: "GET", cache: "no-store", signal: controller.signal
      });
      if (!response.ok) return null;
      return await response.json();
    } catch { return null; }
    finally { clearTimeout(timeout); }
  }

  function clubTypeLabel(value) {
    const type = String(value || "").trim();
    if (!type) return "مطلب باشگاه";
    if (/[\u0600-\u06FF]/.test(type)) return type;
    const labels = {
      NEWS: "خبر", ARTICLE: "مطلب", GUIDE: "راهنما", POLL: "نظرسنجی",
      CONTEST: "مسابقه", OFFER: "پیشنهاد ویژه", EVENT: "رویداد",
      VIDEO: "ویدئو", TIP: "نکته آموزشی", ANNOUNCEMENT: "اطلاعیه"
    };
    return labels[type.toUpperCase()] || "مطلب باشگاه";
  }

  function imageMarkup(value, alt, fallback) {
    const original = safeImage(value);
    const backup = safeImage(fallback);
    const src = original || backup;
    if (!src) return '<div class="radin-monitor-placeholder" aria-hidden="true">ر</div>';
    const localFallback = './assets/club/hero-gadgets.svg';
    const firstFallback = original && backup && original !== backup ? backup : localFallback;
    const secondFallback = original && backup && original !== backup ? localFallback : '';
    return '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) +
      '" loading="lazy" decoding="async" data-radin-fallback="' + escapeHtml(firstFallback) +
      '" data-radin-local-fallback="' + escapeHtml(secondFallback) + '">';
  }

  function contentFallbackImage(item) {
    const title = String(item?.title || '').replace(/[يى]/g,'ی').replace(/ك/g,'ک').toLowerCase();
    const text = title + ' ' + String(item?.summary || '').toLowerCase();
    if (/باتری|شارژ|power|battery/.test(text))
      return 'https://images.pexels.com/photos/4526407/pexels-photo-4526407.jpeg?auto=compress&cs=tinysrgb&w=1000';
    if (/امنیت|حریم|محافظت|رمز|اطلاعات|backup|بک.?آپ|پشتیبان/.test(text))
      return 'https://images.pexels.com/photos/5380642/pexels-photo-5380642.jpeg?auto=compress&cs=tinysrgb&w=1000';
    if (/لپ.?تاپ|کامپیوتر|کیبورد|ماوس|دما|حرارت/.test(text))
      return 'https://images.pexels.com/photos/7974/pexels-photo.jpg?auto=compress&cs=tinysrgb&w=1000';
    if (/گوشی|موبایل|اندروید|ios|اپلیکیشن|نرم.?افزار/.test(text))
      return 'https://images.pexels.com/photos/607812/pexels-photo-607812.jpeg?auto=compress&cs=tinysrgb&w=1000';
    if (/هدفون|هندزفری|صدا|بلوتوث|اسپیکر|لوازم جانبی/.test(text))
      return 'https://images.pexels.com/photos/3394665/pexels-photo-3394665.jpeg?auto=compress&cs=tinysrgb&w=1000';
    return 'https://images.pexels.com/photos/4195332/pexels-photo-4195332.jpeg?auto=compress&cs=tinysrgb&w=1000';
  }

  function productSlide(product) {
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const variant = variants.find(item =>
      Number(item.stockQuantity ?? item.availableQuantity ?? item.quantity) > 0
    );
    if (!variant) return null;
    const image = product.imageUrl || (Array.isArray(product.images) ? product.images[0] : "");
    const price = variant.retailPrice || variant.displayPrice || variant.price;
    return {
      kind: "product",
      html: '<article class="radin-monitor-card">' +
        '<div class="radin-monitor-image">' + imageMarkup(image, product.name) + '</div>' +
        '<div class="radin-monitor-copy"><span class="radin-monitor-kicker">تازه‌های ویترین رادین</span>' +
        '<h3>' + escapeHtml(product.name) + '</h3>' +
        '<p>' + escapeHtml([product.brand, product.category?.name].filter(Boolean).join(" · ") || "محصول موجود در فروشگاه") + '</p>' +
        '<div class="radin-monitor-meta">' +
        (money(price) ? '<strong>' + money(price) + '</strong>' : "") +
        '<button type="button" class="radin-monitor-action" data-detail-product="' + escapeHtml(product.id) + '">مشاهده محصول</button>' +
        '</div></div></article>'
    };
  }

  function basketSlide(basket) {
    return {
      kind: "basket",
      html: '<article class="radin-monitor-card">' +
        '<div class="radin-monitor-image">' + imageMarkup(basket.imageUrl, basket.title) + '</div>' +
        '<div class="radin-monitor-copy"><span class="radin-monitor-kicker">سبد آماده رادین</span>' +
        '<h3>' + escapeHtml(basket.title) + '</h3>' +
        '<p>' + escapeHtml(basket.description || "ترکیبی از کالاهای کاربردی با قیمت یک‌جا") + '</p>' +
        '<div class="radin-monitor-meta">' +
        (money(basket.finalPrice) ? '<strong>' + money(basket.finalPrice) + '</strong>' : "") +
        '<a class="radin-monitor-action" href="#comboBasketsSection">دیدن سبدها</a>' +
        '</div></div></article>'
    };
  }

  function contentSlide(item) {
    const fallbackImage = contentFallbackImage(item);
    return {
      kind: "club",
      html: '<article class="radin-monitor-card">' +
        '<div class="radin-monitor-image">' + imageMarkup(item.imageUrl, item.title, fallbackImage) + '</div>' +
        '<div class="radin-monitor-copy"><span class="radin-monitor-kicker">تازه‌های باشگاه مشتریان</span>' +
        '<h3>' + escapeHtml(item.title) + '</h3>' +
        '<p>' + escapeHtml(item.summary || "مطالب و رویدادهای تازه باشگاه مشتریان رادین") + '</p>' +
        '<div class="radin-monitor-meta"><span class="radin-monitor-note">' + escapeHtml(clubTypeLabel(item.type)) + '</span>' +
        '<a class="radin-monitor-action" href="#club">ورود به باشگاه</a>' +
        '</div></div></article>'
    };
  }

  function updateControls() {
    const canMove = slides.length > 1;
    if (previous) previous.disabled = !canMove;
    if (next) next.disabled = !canMove;
    if (status) {
      status.textContent = slides.length
        ? window.RadinLocale.formatNumber(current + 1) + " از " + window.RadinLocale.formatNumber(slides.length) + " تازه"
        : "در انتظار محتوای تازه";
    }
  }

  function showSlide(index) {
    if (!slides.length) return;
    current = (index + slides.length) % slides.length;
    track.style.transform = "translateX(-" + (current * 100) + "%)";
    [...track.children].forEach((slide, i) => {
      slide.setAttribute("aria-hidden", String(i !== current));
      slide.inert = i !== current;
    });
    [...dotsBox.children].forEach((dot, i) => {
      dot.classList.toggle("is-active", i === current);
      if (i === current) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    updateControls();
  }

  function stopAuto() {
    clearInterval(timer);
    timer = null;
  }

  function startAuto() {
    stopAuto();
    if (paused || slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer = setInterval(() => showSlide(current + 1), 6500);
  }

  function render(nextSlides) {
    slides = nextSlides.filter(Boolean).slice(0, 12);
    if (!slides.length) {
      root.classList.add("hidden");
      status.textContent = "مورد تازه‌ای برای نمایش نیست";
      if (previous) previous.disabled = true;
      if (next) next.disabled = true;
      stopAuto();
      return;
    }

    track.innerHTML = slides.map((slide, index) =>
      '<div class="radin-monitor-slide" data-kind="' + slide.kind + '" aria-hidden="' + String(index !== 0) + '">' + slide.html + '</div>'
    ).join("");
    track.querySelectorAll("img[data-radin-fallback]").forEach(image => {
      image.addEventListener("error", () => {
        if (!image.dataset.fallbackAttempted) {
          image.dataset.fallbackAttempted = "1";
          image.src = image.dataset.radinFallback;
          return;
        }
        if (image.dataset.radinLocalFallback && !image.dataset.localFallbackAttempted) {
          image.dataset.localFallbackAttempted = "1";
          image.src = image.dataset.radinLocalFallback;
          return;
        }
        image.hidden = true;
        const frame = image.closest(".radin-monitor-image");
        if (frame) {
          frame.classList.add("radin-monitor-image-unavailable");
          if (!frame.querySelector(".radin-monitor-placeholder")) {
            const placeholder = document.createElement("div");
            placeholder.className = "radin-monitor-placeholder";
            placeholder.setAttribute("aria-hidden", "true");
            placeholder.textContent = "ر";
            frame.appendChild(placeholder);
          }
        }
      });
    });
    dotsBox.innerHTML = slides.map((_, index) =>
      '<button type="button" class="' + (index === 0 ? "is-active" : "") + '" data-monitor-slide="' + index +
      '" aria-label="نمایش مورد ' + window.RadinLocale.formatNumber(index + 1) + '"' +
      (index === 0 ? ' aria-current="true"' : "") + '></button>'
    ).join("");
    current = 0;
    root.classList.remove("hidden");
    showSlide(0);
    startAuto();
  }

  async function refresh() {
    if (loading) return;
    loading = true;
    try {
      const [productsData, basketsData, contentData] = await Promise.all([
        getJson("/public/products"),
        getJson("/public/combo-baskets"),
        getJson("/customer/club/content")
      ]);
      const productSlides = listFrom(productsData, ["items", "products", "data"])
        .map(productSlide).filter(Boolean).slice(0, 4);
      const basketSlides = listFrom(basketsData, ["items", "baskets", "data"])
        .filter(basket => Number(basket.availableQuantity) > 0 && Number(basket.finalPrice) > 0)
        .map(basketSlide).slice(0, 4);
      const contentSlides = listFrom(contentData, ["items", "content", "data"])
        .map(contentSlide).slice(0, 4);
      const balancedSlides = [];
      for (let index = 0; index < 4; index++) {
        if (productSlides[index]) balancedSlides.push(productSlides[index]);
        if (basketSlides[index]) balancedSlides.push(basketSlides[index]);
        if (contentSlides[index]) balancedSlides.push(contentSlides[index]);
      }
      render(balancedSlides);
    } finally { loading = false; }
  }

  previous?.addEventListener("click", () => { showSlide(current - 1); startAuto(); });
  next?.addEventListener("click", () => { showSlide(current + 1); startAuto(); });
  dotsBox.addEventListener("click", event => {
    const button = event.target.closest("[data-monitor-slide]");
    if (!button) return;
    showSlide(Number(button.dataset.monitorSlide));
    startAuto();
  });

  root.addEventListener("mouseenter", () => { paused = true; stopAuto(); });
  root.addEventListener("mouseleave", () => { paused = false; startAuto(); });
  root.addEventListener("focusin", stopAuto);
  root.addEventListener("focusout", () => {
    if (!root.contains(document.activeElement)) startAuto();
  });
  root.addEventListener("touchstart", event => {
    startX = event.changedTouches[0].clientX;
  }, { passive: true });
  root.addEventListener("touchend", event => {
    const distance = event.changedTouches[0].clientX - startX;
    if (Math.abs(distance) < 45 || slides.length < 2) return;
    showSlide(current + (distance < 0 ? 1 : -1));
    startAuto();
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAuto();
    else startAuto();
  });

  refresh();
  refreshTimer = setInterval(() => {
    if (!document.hidden) refresh();
  }, 180000);
  window.addEventListener("pagehide", () => {
    stopAuto();
    clearInterval(refreshTimer);
  }, { once: true });
})();
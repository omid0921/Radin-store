
(() => {
  "use strict";

  if (window.__radinPricingPreviewLoaded) return;
  window.__radinPricingPreviewLoaded = true;

  const money = value => {
    const n = Math.round(Number(value) || 0);
    return new Intl.NumberFormat("fa-IR").format(n) + " تومان";
  };

  const numberValue = input => {
    if (!input) return 0;
    const raw = String(input.value || "").replace(/[^\d]/g, "");
    return Number(raw) || 0;
  };

  const cheque = (cash, months) =>
    Math.round(cash * Math.pow(1.04, months));

  function priceRow(label, value, note = "") {
    return `
      <div class="radin-price-row">
        <div class="radin-price-label">
          <span>${label}</span>
          ${note ? `<small>${note}</small>` : ""}
        </div>
        <strong>${money(value)}</strong>
      </div>
    `;
  }

  function group(title, subtitle, rows, icon) {
    return `
      <section class="radin-price-group">
        <header class="radin-price-group-head">
          <span class="radin-price-icon">${icon}</span>
          <div>
            <h4>${title}</h4>
            <small>${subtitle}</small>
          </div>
        </header>
        <div class="radin-price-rows">${rows.join("")}</div>
      </section>
    `;
  }

  function render(form, panel) {
    const retailInput = form.querySelector('[name="retailPrice"]');
    const wholesaleInput = form.querySelector('[name="wholesalePrice"]');
    const purchaseInput = form.querySelector('[name="purchasePrice"]');

    if (!retailInput || !wholesaleInput) return;

    const retail = numberValue(retailInput);
    const base = numberValue(wholesaleInput);
    const purchase = numberValue(purchaseInput);

    const cash = {
      base,
      tier1: base,
      tier2: base,
      tier3: base
    };

    const labels = [
      ["قیمت پایه", "مبنای عمده نقدی"],
      ["۱ تا ۹ عدد", "پله اول"],
      ["۱۰ تا ۹۹ عدد", "پله دوم"],
      ["۱۰۰ عدد به بالا", "پله سوم"]
    ];

    const cashRows = [
      priceRow(labels[0][0], cash.base, labels[0][1]),
      priceRow(labels[1][0], cash.tier1, labels[1][1]),
      priceRow(labels[2][0], cash.tier2, labels[2][1]),
      priceRow(labels[3][0], cash.tier3, labels[3][1])
    ];

    const groups = [];

    groups.push(group(
      "قیمت خرده‌فروشی",
      "قیمت مستقل فروش تکی",
      [priceRow("قیمت مصرف‌کننده", retail)],
      "🛍️"
    ));

    groups.push(group(
      "عمده‌فروشی نقدی",
      "قیمت بر اساس تعداد خرید",
      cashRows,
      "💵"
    ));

    for (const months of [1, 2, 3]) {
      const rows = [
        priceRow("قیمت پایه", cheque(base, months), "مبنای عمده چکی"),
        priceRow("۱ تا ۹ عدد", cheque(cash.tier1, months), "پله اول"),
        priceRow("۱۰ تا ۹۹ عدد", cheque(cash.tier2, months), "پله دوم"),
        priceRow("۱۰۰ عدد به بالا", cheque(cash.tier3, months), "پله سوم")
      ];

      groups.push(group(
        `عمده چکی ${months} ماهه`,
        "با سود مرکب ماهانه ۴٪",
        rows,
        "🧾"
      ));
    }

    panel.innerHTML = `
      <div class="radin-price-preview-top">
        <div>
          <span class="radin-price-eyebrow">RADIN · SMART PRICING</span>
          <h3>پیش‌نمایش پلکانی قیمت محصول</h3>
          <p>۱۷ قیمت فروش با محاسبه خودکار</p>
        </div>
        <span class="radin-price-count">۱۷ قیمت</span>
      </div>

      <div class="radin-price-input-summary">
        <div><small>قیمت خرید</small><strong>${money(purchase)}</strong></div>
        <div><small>قیمت پایه عمده</small><strong>${money(base)}</strong></div>
        <div><small>قیمت خرده</small><strong>${money(retail)}</strong></div>
      </div>

      <div class="radin-price-groups">${groups.join("")}</div>

      <div class="radin-price-note">
        <span>ⓘ</span>
        <p>تخفیف پله‌ای فعلاً صفر است. قیمت‌های چکی با نرخ مرکب ۴٪ محاسبه شده‌اند. این بخش پیش‌نمایش مدیریتی است؛ قیمت قطعی سفارش باید توسط سرور تعیین شود.</p>
      </div>
    `;
  }

  function attach(form) {
    if (form.dataset.radinPricingAttached === "1") return;

    const retail = form.querySelector('[name="retailPrice"]');
    const wholesale = form.querySelector('[name="wholesalePrice"]');

    if (!retail || !wholesale) return;

    form.dataset.radinPricingAttached = "1";

    const panel = document.createElement("div");
    panel.className = "radin-pricing-preview";
    panel.setAttribute("aria-live", "polite");
    form.appendChild(panel);

    const refresh = () => render(form, panel);

    form.addEventListener("input", event => {
      if (event.target.matches(
        '[name="retailPrice"], [name="wholesalePrice"], [name="purchasePrice"]'
      )) refresh();
    });

    form.addEventListener("change", refresh);
    refresh();
  }

  function scan() {
    document.querySelectorAll("form").forEach(attach);
  }

  scan();

  const observer = new MutationObserver(scan);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();

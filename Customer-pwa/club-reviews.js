
(() => {
  "use strict";

  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));

  const base = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");

  async function openReviews() {
    document.getElementById("radinClubReviewsModal")?.remove();

    const modal = document.createElement("div");
    modal.id = "radinClubReviewsModal";
    modal.style.cssText =
      "position:fixed;inset:0;z-index:10040;background:#0009;display:grid;place-items:center;padding:14px";

    modal.innerHTML = `
      <section role="dialog" aria-modal="true" aria-labelledby="radinClubReviewsTitle"
        style="background:#fff;color:#252525;border-radius:20px;padding:20px;width:min(720px,100%);max-height:88vh;overflow:auto">
        <header style="display:flex;justify-content:space-between;align-items:center;gap:12px">
          <h2 id="radinClubReviewsTitle">⭐ تجربه مشتریان رادین</h2>
          <button type="button" data-close aria-label="بستن">✕</button>
        </header>
        <p>تجربه‌های واقعی خریداران درباره محصولاتی که از رادین تهیه کرده‌اند.</p>
        <div data-reviews-list>در حال دریافت تجربه‌ها...</div>
      </section>`;

    modal.addEventListener("click", e => {
      if (e.target === modal || e.target.closest("[data-close]")) modal.remove();
    });
    document.body.appendChild(modal);

    const list = modal.querySelector("[data-reviews-list]");
    try {
      const response = await fetch(base + "/customer/club/reviews/latest");
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "دریافت نظرها ناموفق بود.");

      if (!data.items?.length) {
        list.textContent = "هنوز تجربه تأییدشده‌ای منتشر نشده است. با ثبت نظر پس از خرید، اولین تجربه‌ها را شکل بده.";
        return;
      }

      list.innerHTML = data.items.map(x => `
        <article style="padding:15px 0;border-bottom:1px solid #eee">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <strong>${esc(x.product?.name || "محصول رادین")}</strong>
            <span style="color:#b66b19">${"★".repeat(x.rating)}${"☆".repeat(5-x.rating)}</span>
          </div>
          <h3>${esc(x.title)}</h3>
          <p style="white-space:pre-wrap">${esc(x.body)}</p>
          <small>ثبت‌شده توسط ${esc(x.customerName || "عضو رادین")}</small>
          ${x.adminReply ? `
            <div style="margin-top:10px;padding:12px;background:#f8f5f0;border-radius:12px">
              <strong>پاسخ رادین</strong>
              <p style="white-space:pre-wrap">${esc(x.adminReply)}</p>
            </div>` : ""}
        </article>`).join("");
    } catch (error) {
      list.textContent = error.message;
    }
  }

  document.addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button || !button.textContent.includes("تجربه مشتریان")) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openReviews();
  }, true);
})();

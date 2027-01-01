(() => {
  const page = document.getElementById("clubPage");
  if (!page) return;
  const api = (window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/$/, "");
  const area = document.getElementById("clubMemberArea");
  const money = value => window.RadinLocale.formatMoney(value);
  const clubHistoryPages = { loyaltyHistory: 1, pointsHistory: 1, rewardRequests: 1, referrals: 1, referralCredits: 1 };
  const clubHistoryPageSize = 20;
  const clubPager = (meta, key) => {
    const page = meta || {};
    if (Number(page.totalPages) <= 1) return "";
    return `<div class="club-history-row" style="justify-content:space-between;gap:8px;flex-wrap:wrap">
      <small>صفحه ${Number(page.page)||1} از ${Number(page.totalPages)||0} · ${Number(page.total)||0} مورد</small>
      <span>
        <button type="button" data-club-pager="${key}" data-direction="prev" ${!page.hasPrevious?"disabled":""}>قبلی</button>
        <button type="button" data-club-pager="${key}" data-direction="next" ${!page.hasNext?"disabled":""}>بعدی</button>
      </span>
    </div>`;
  };

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const safeImageUrl = value => {
    try {
      const url = new URL(String(value || ""), window.location.origin);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  };
  const show = () => {
    page.classList.remove("hidden");
    document.body.classList.add("club-active");
    history.replaceState(null, "", "#club");
    window.scrollTo({top:0,behavior:"smooth"});
    load();
  };
  const hide = () => {
    page.classList.add("hidden");
    document.body.classList.remove("club-active");
    history.replaceState(null, "", "#home");
    window.scrollTo({top:0,behavior:"smooth"});
  };
  document.querySelectorAll('a[href="#club"]').forEach(a => a.addEventListener("click", e => {
    e.preventDefault(); show();
  }));
  document.getElementById("clubBack").addEventListener("click", hide);
  document.getElementById("clubLogin").addEventListener("click", () => {
    document.getElementById("accountOpen")?.click();
  });
  document.getElementById("clubRefresh").addEventListener("click", load);
  area.addEventListener("click", event => {
    const button = event.target.closest("[data-club-pager=\"loyaltyHistory\"]");
    if (!button || button.disabled) return;
    clubHistoryPages.loyaltyHistory = Math.max(1, clubHistoryPages.loyaltyHistory + (button.dataset.direction === "next" ? 1 : -1));
    load();
  });

  async function loadClubExtras(token) {
    const headers = {Authorization:"Bearer " + token};
    const [pointsResponse, referralResponse, creditResponse, missionsResponse] = await Promise.all([
      fetch(api + "/customer/club/points?historyPage=" + clubHistoryPages.pointsHistory + "&historyPageSize=" + clubHistoryPageSize + "&requestsPage=" + clubHistoryPages.rewardRequests + "&requestsPageSize=" + clubHistoryPageSize, {headers}),
      fetch(api + "/customer/club/referrals/me?referralsPage=" + clubHistoryPages.referrals + "&referralsPageSize=" + clubHistoryPageSize, {headers}),
      fetch(api + "/customer/club/referrals/credits/me?entriesPage=" + clubHistoryPages.referralCredits + "&entriesPageSize=" + clubHistoryPageSize, {headers}),
      fetch(api + "/customer/club/missions", {headers})
    ]);
    if (!pointsResponse.ok) throw new Error("دریافت امتیازهای باشگاه انجام نشد.");
    if (!referralResponse.ok) throw new Error("دریافت اطلاعات معرفی دوستان انجام نشد.");
    if (!creditResponse.ok) throw new Error("دریافت اعتبار معرفی دوستان انجام نشد.");

    const points = await pointsResponse.json();
    const referral = await referralResponse.json();
    const referralCredits = await creditResponse.json();
    const missions = missionsResponse.ok ? await missionsResponse.json() : {items:[]};
    const money = value => {
      try { return window.RadinLocale.formatNumber(value || 0); }
      catch { return "۰"; }
    };
    const balance = points.balance || {};
    const available = Number(balance.available || 0);
    const rewards = points.rewards || [];
    const nextReward = rewards.filter(item => Number(item.pointsCost) > available && Number(item.stockQuantity) > 0).sort((a,b) => Number(a.pointsCost)-Number(b.pointsCost))[0] || null;
    const rewardProgress = nextReward ? Math.max(0,Math.min(100,Math.round(available / Number(nextReward.pointsCost) * 100))) : 100;
    const earnedTotal = Number(balance.earned || 0);
    const journeyRewards = rewards.slice().sort((a,b) => Number(a.pointsCost)-Number(b.pointsCost));
    const journeyNextIndex = journeyRewards.findIndex(item => earnedTotal < Number(item.pointsCost));
    const journeySteps = journeyRewards.map((reward, index) => {
      const threshold = Number(reward.pointsCost || 0);
      const reached = earnedTotal >= threshold;
      const current = !reached && index === journeyNextIndex;
      const remaining = Math.max(0, threshold - earnedTotal);
      const stateClass = reached ? "is-reached" : current ? "is-current" : "is-locked";
      const stateLabel = reached ? "این ایستگاه را پشت سر گذاشتی" : current ? "الان اینجایی · " + window.RadinLocale.formatNumber(remaining) + " امتیاز تا این ایستگاه" : "ایستگاه بعدی مسیر";
      return '<li class="club-journey-step ' + stateClass + '"><span class="club-journey-node" aria-hidden="true">' + (reached ? "✓" : current ? "●" : "🔒") + '</span><div><small>ایستگاه ' + window.RadinLocale.formatNumber(index + 1) + '</small><strong>' + esc(reward.title) + '</strong><span>' + window.RadinLocale.formatNumber(threshold) + ' امتیاز</span><em>' + stateLabel + '</em></div></li>';
    }).join("");
    const journeyMarkup = journeyRewards.length ? '<section class="club-reward-journey" aria-label="مسیر پیشرفت و ایستگاه‌های هدیه"><header><div><span>مسیر گنج‌های تو</span><h3>هر قدم، نزدیک‌تر به یک هدیه 🎁</h3></div><p>ایستگاه‌ها از امتیاز واقعی هدیه‌های فعال ساخته شده‌اند؛ با خرج‌کردن امتیاز، پیشرفت کلی تو عقب نمی‌رود.</p></header><ol>' + journeySteps + '</ol>' + (journeyNextIndex < 0 ? '<p class="club-journey-complete">تمام ایستگاه‌های فعلی را پشت سر گذاشتی؛ موجودی قابل استفاده‌ات را برای دریافت هدیه بررسی کن.</p>' : "") + '</section>' : "";
    const missionProgressMarkup = mission => {
      const caps = [];
      if (mission.periodLimit != null) caps.push({
        label: mission.period === "WEEKLY" ? "پیشرفت این هفته" : "پیشرفت کل",
        count: Number(mission.periodCount || 0), limit: Number(mission.periodLimit)
      });
      if (mission.dailyLimit != null) caps.push({
        label: "سهمیه امروز",
        count: Number(mission.submittedToday || 0), limit: Number(mission.dailyLimit)
      });
      return caps.filter(cap => cap.limit > 0).map(cap => {
        const progress = Math.max(0, Math.min(100, Math.round(cap.count / cap.limit * 100)));
        return '<div class="club-mission-progress"><div><span>' + cap.label + '</span><b>' + window.RadinLocale.formatNumber(cap.count) + ' از ' + window.RadinLocale.formatNumber(cap.limit) + '</b></div><div class="club-mission-progress-track" role="progressbar" aria-label="' + cap.label + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + progress + '"><span style="width:' + progress + '%"></span></div></div>';
      }).join("");
    };
    const missionCount = (missions.items || []).length;
    const requests = points.requests || [];
    const history = points.history || [];
    const rewardDate = value => value ? window.RadinLocale.formatDateTime(value) : null;
    const referrals = referral.referrals || [];
    const pointTypeNames = { CREDIT:"دریافت", DEBIT:"مصرف", RESERVE:"رزرو", RELEASE:"آزادسازی" };
    const statusNames = {
      REQUESTED:"در انتظار بررسی", APPROVED:"تأییدشده",
      PREPARING:"در حال آماده‌سازی", SHIPPED:"ارسال‌شده",
      DELIVERED:"تحویل‌شده", REJECTED:"ردشده", CANCELLED:"لغوشده",
      PENDING:"در انتظار خرید واجد شرایط",
      QUALIFIED:"واجد شرایط پاداش", REWARDED:"پاداش ثبت‌شده"
    };

    area.querySelector("#clubExtrasPanel")?.remove();
    const panel = document.createElement("section");
    panel.id = "clubExtrasPanel";
    panel.className = "club-extra-panel";
    panel.innerHTML = `
      <div class="club-member-overview">
        <article class="club-member-stat club-member-stat-points"><span>✨</span><small>امتیاز قابل استفاده</small><strong>${window.RadinLocale.formatNumber(available)}</strong><em>برای دریافت هدیه‌ها</em></article>
        <article class="club-member-stat club-member-stat-missions"><span>🎯</span><small>ماموریت‌های فعال</small><strong>${window.RadinLocale.formatNumber(missionCount)}</strong><em>فرصت‌های مشارکت</em></article>
        <article class="club-member-stat club-member-stat-friends"><span>🤝</span><small>دعوت‌های ثبت‌شده</small><strong>${window.RadinLocale.formatNumber(referral.counts?.total || 0)}</strong><em>همراهان دعوت‌شده</em></article>
      </div>
      ${nextReward ? `<section class="club-next-reward">
        <div><span>🏆 قدم بعدی تو</span><strong>${esc(nextReward.title)}</strong><small>${window.RadinLocale.formatNumber(available)} از ${window.RadinLocale.formatNumber(nextReward.pointsCost)} امتیاز</small></div>
        <div class="club-next-reward-track" role="progressbar" aria-label="پیشرفت تا هدیه بعدی" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${rewardProgress}"><span style="width:${rewardProgress}%"></span></div>
        <b>${window.RadinLocale.formatNumber(rewardProgress)}٪</b>
      </section>` : ""}
      ${journeyMarkup}
      <div class="club-welcome">
        <strong>امتیاز فعالیت و هدیه‌های رادین 🎁</strong>
        <p>برای یادگیری، مشارکت و همراهی با رادین امتیاز بگیر؛ خرید کردن شرط دریافت هدیه نیست.</p>
        <div><b>${window.RadinLocale.formatNumber(available)}</b><small>امتیاز قابل استفاده</small></div>
        <p>کسب‌شده: ${esc(balance.earned || 0)} | مصرف‌شده: ${esc(balance.spent || 0)} | رزروشده: ${esc(balance.reserved || 0)}</p>
      </div>
      <h3>ماموریت‌های باشگاه 🎯</h3>
      <p>شرح انجام ماموریت را بنویس؛ درخواست برای بررسی مدیریت ثبت می‌شود و امتیاز فقط پس از تأیید به موجودی اضافه خواهد شد.</p>
      <div class="club-reward-list">
        ${missions.items?.length ? missions.items.map(m => `
          <article class="club-history-row">
            <div>
              <strong>${esc(m.title)}</strong>
              <small>${esc(m.description || "")}</small>
              <small>${esc(m.points)} امتیاز · ${m.period === "WEEKLY" ? "این هفته: " + esc(m.submittedThisWeek) + (m.periodLimit == null ? " درخواست" : " از " + esc(m.periodLimit)) : "کل درخواست‌ها: " + esc(m.submitted)} · در انتظار تأیید: ${esc(m.pending)} · تأییدشده: ${esc(m.posted)} · امروز: ${esc(m.submittedToday)}</small>
              <div class="club-mission-progress-list">${missionProgressMarkup(m)}</div>
              ${!m.canSubmit ? "<small>سهمیه این ماموریت فعلاً تکمیل شده است.</small>" : ""}
              <textarea data-mission-evidence="${esc(m.id)}" maxlength="1000" minlength="10" rows="2" placeholder="شرح انجام ماموریت (حداقل ۱۰ نویسه)" ${!m.canSubmit ? "disabled" : ""}></textarea>
            </div>
            <button type="button" data-mission-submit="${esc(m.id)}" ${!m.canSubmit ? "disabled" : ""}>ارسال برای بررسی</button>
          </article>`).join("") : "<p>هنوز ماموریت فعالی تعریف نشده است. با فعال‌شدن ماموریت‌های تازه، اینجا نمایش داده می‌شوند.</p>"}
      </div>
      <h3>هدیه‌های قابل دریافت</h3>
      <div class="club-reward-list">
        ${rewards.length ? rewards.map(r => `
          <article class="club-history-row">
            <div>
              ${safeImageUrl(r.imageUrl) ? `<img src="${esc(safeImageUrl(r.imageUrl))}" alt="${esc(r.title)}" loading="lazy" style="width:76px;height:76px;object-fit:contain">` : ""}
              <strong>${esc(r.title)}</strong>
              <small>${esc(r.description || "")}</small>
              <small>${esc(r.pointsCost)} امتیاز · موجودی ${esc(r.stockQuantity)}</small>
              ${r.availableFrom || r.availableUntil ? `<small>زمان ارائه: ${esc(rewardDate(r.availableFrom) || "اکنون")} تا ${esc(rewardDate(r.availableUntil) || "اطلاع ثانوی")}</small>` : ""}
            </div>
            <button type="button" data-reward-request="${esc(r.id)}" ${available < Number(r.pointsCost) ? "disabled" : ""}>درخواست هدیه</button>
          </article>`).join("") : "<p>در حال حاضر هدیه فعالی برای دریافت وجود ندارد؛ به‌زودی موارد جدید اضافه می‌شود.</p>"}
      </div>
      <h3>درخواست‌های من</h3>
      ${requests.length ? requests.map(r => `
        <div class="club-history-row">
          <div>
            <strong>${esc(r.reward?.title || "هدیه")}</strong>
            <span>${statusNames[r.status] || esc(r.status)} · ${esc(r.pointsReserved)} امتیاز</span>
            <small>${esc(r.requestNumber || "")}</small>
          </div>
          ${r.status === "REQUESTED" ? `<button type="button" data-reward-cancel="${esc(r.id)}">لغو درخواست</button>` : ""}
        </div>`).join("") : "<p>هنوز درخواستی ثبت نکرده‌ای.</p>"}
      ${clubPager(points.requestsPagination, "rewardRequests")}
      <h3>سوابق امتیاز</h3>
      ${history.length ? history.map(h => `
        <div class="club-history-row">
          <span>${esc(h.description)}</span>
          <small>${pointTypeNames[h.type] || esc(h.type)} · ${esc(h.amount)} امتیاز</small>
        </div>`).join("") : "<p>هنوز فعالیت امتیازی ثبت نشده است.</p>"}
      ${clubPager(points.historyPagination, "pointsHistory")}
      <hr>
      <h3>معرفی دوستان؛ سود دوستی برای هر دو طرف 🤝</h3>
      <p>فرقی نمی‌کند خریدار عادی باشی یا عمده؛ دوستان، آشنایان و همکارانت را دعوت کن. پاداش معرفی پس از خرید واجد شرایط آن‌ها و طبق قوانین رادین محاسبه می‌شود.</p>
      <div class="club-history-row">
        <strong>کد دعوت شما: ${esc(referral.referralCode)}</strong>
        <button type="button" id="clubCopyReferral">کپی کد دعوت</button>
        <button type="button" id="clubShareReferral">اشتراک‌گذاری دعوت</button>
      </div>
      <p>دعوت‌ها: ${esc(referral.counts?.total || 0)} · در انتظار: ${esc(referral.counts?.pending || 0)} · پاداش‌گرفته: ${esc(referral.counts?.rewarded || 0)}</p>
      <section class="club-welcome" aria-label="اعتبار معرفی دوستان">
        <h4>اعتبار حاصل از معرفی دوستان 💚</h4>
        <div class="club-history-row">
          <span>اعتبار ثبت‌شده</span>
          <strong>${money(referralCredits.balance)} تومان</strong>
        </div>
        <p>مجموع اعتبار کسب‌شده: ${money(referralCredits.earned)} تومان</p>
        <p>اصلاح اعتبار بابت مرجوعی‌ها: ${money(referralCredits.reversed)} تومان</p>
        <p>رزروشده در سفارش‌های در انتظار: ${money(referralCredits.reserved)} تومان · مصرف‌شده: ${money(referralCredits.spent)} تومان · بازگشته از مرجوعی: ${money(referralCredits.returned)} تومان</p>
        <small>این اعتبار مستقل از امتیاز فعالیت و اعتبار خرید حاصل از مرجوعی است؛ می‌توانی هنگام ثبت سفارش از آن استفاده کنی. مصرف اعتبار پس از تحویل سفارش قطعی می‌شود و در صورت لغو، رزرو آن آزاد خواهد شد.</small>
        <h4>گردش اعتبار معرفی</h4>
        ${referralCredits.entries?.length ? referralCredits.entries.map(entry => `
          <div class="club-history-row">
            <span>${esc(entry.description || (entry.type === "EARNED" ? "اعتبار معرفی" : "اصلاح اعتبار معرفی"))}</span>
            <small>${entry.type === "EARNED" ? "افزایش" : "اصلاح کاهشی"} · ${money(entry.amount)} تومان</small>
          </div>`).join("") : "<p>هنوز اعتبار معرفی برای حساب شما ثبت نشده است.</p>"}
        ${clubPager(referralCredits.pagination, "referralCredits")}
      </section>
      <form id="clubAcceptReferral">
        <label>اگر دوستی شما را دعوت کرده، کد او را وارد کنید:</label>
        <input id="clubReferralInput" maxlength="8" minlength="8" placeholder="کد ۸ رقمی دعوت">
        <button type="submit">ثبت کد دعوت</button>
      </form>
      <p id="clubExtraMessage" role="status"></p>
      <h4>وضعیت دعوت‌های من</h4>
      ${referrals.length ? referrals.map(r => `
        <div class="club-history-row">
          <span>${esc(r.invitee?.fullName || "عضو دعوت‌شده")}</span>
          <small>${statusNames[r.status] || esc(r.status)}</small>
        </div>`).join("") : "<p>هنوز کسی را دعوت نکرده‌ای.</p>"}
      ${clubPager(referral.pagination, "referrals")}
    `;
    area.appendChild(panel);

    // Celebrate only a genuine increase in earned points that crosses a configured reward threshold.
    // The browser stores presentation state only; it never grants points or changes reward eligibility.
    if (referral.referralCode && journeyRewards.length) {
      const reachedThreshold = journeyRewards.reduce((highest, reward) => {
        const threshold = Number(reward.pointsCost || 0);
        return earnedTotal >= threshold ? Math.max(highest, threshold) : highest;
      }, 0);
      const progressKey = "radin-club-journey-progress:" + String(referral.referralCode);
      try {
        const previousRaw = window.localStorage.getItem(progressKey);
        const previous = previousRaw ? JSON.parse(previousRaw) : null;
        const crossedNewMilestone = previous &&
          Number.isFinite(Number(previous.earnedTotal)) &&
          Number.isFinite(Number(previous.reachedThreshold)) &&
          earnedTotal > Number(previous.earnedTotal) &&
          reachedThreshold > Number(previous.reachedThreshold);
        if (crossedNewMilestone) {
          const celebration = document.createElement("div");
          celebration.className = "club-journey-celebration";
          celebration.setAttribute("role", "status");
          celebration.setAttribute("aria-live", "polite");
          celebration.textContent = "🎉 آفرین! با امتیازهایی که واقعاً به دست آوردی، به یک ایستگاه تازه رسیدی.";
          panel.querySelector(".club-reward-journey")?.prepend(celebration);
        }
        window.localStorage.setItem(progressKey, JSON.stringify({
          earnedTotal,
          reachedThreshold
        }));
      } catch {
        // Private browsing/storage restrictions must never block the Club page.
      }
    }

    const message = panel.querySelector("#clubExtraMessage");
    panel.addEventListener("click", event => {
      const button = event.target.closest("[data-club-pager]");
      if (!button || button.disabled) return;
      const key = button.dataset.clubPager;
      if (!(key in clubHistoryPages)) return;
      clubHistoryPages[key] = Math.max(1, clubHistoryPages[key] + (button.dataset.direction === "next" ? 1 : -1));
      loadClubExtras(token).catch(error => { message.textContent = error.message; });
    });
    panel.querySelectorAll("[data-mission-submit]").forEach(button => {
      button.addEventListener("click", async () => {
        const id = button.dataset.missionSubmit;
        const field = [...panel.querySelectorAll("[data-mission-evidence]")].find(node => node.dataset.missionEvidence === id);
        const evidence = String(field?.value || "").trim();
        if (evidence.length < 10) {
          message.textContent = "شرح انجام ماموریت باید حداقل ۱۰ نویسه باشد.";
          return;
        }
        button.disabled = true;
        try {
          const requestKey = window.crypto?.randomUUID?.() || ("mission-" + Date.now() + "-" + Math.random().toString(16).slice(2));
          const response = await fetch(api + "/customer/club/missions/" + encodeURIComponent(id) + "/complete", {
            method:"POST",
            headers:{...headers,"Content-Type":"application/json"},
            body:JSON.stringify({evidence,requestKey})
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.message || "ثبت ماموریت انجام نشد.");
          message.textContent = result.message || "ماموریت برای بررسی ارسال شد.";
          await loadClubExtras(token);
        } catch(error) {
          message.textContent = error.message;
          button.disabled = false;
        }
      });
    });

    panel.querySelectorAll("[data-reward-request]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!confirm("درخواست این هدیه ثبت شود و امتیاز آن رزرو شود؟")) return;
        button.disabled = true;
        try {
          const response = await fetch(api + "/customer/club/rewards/" +
            encodeURIComponent(button.dataset.rewardRequest) + "/request", {
              method:"POST", headers:{...headers,"Content-Type":"application/json"},
              body:JSON.stringify({})
            });
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || "ثبت درخواست انجام نشد.");
          message.textContent = result.message || "درخواست هدیه ثبت شد.";
          await loadClubExtras(token);
        } catch(e) {
          message.textContent = e.message;
          button.disabled = false;
        }
      });
    });

    panel.querySelectorAll("[data-reward-cancel]").forEach(button => {
      button.addEventListener("click", async () => {
        if (!confirm("درخواست هدیه لغو شود؟ امتیاز رزروشده و موجودی هدیه آزاد می‌شود.")) return;
        button.disabled = true;
        try {
          const response = await fetch(api + "/customer/club/reward-requests/" +
            encodeURIComponent(button.dataset.rewardCancel) + "/cancel", {
              method:"POST", headers
            });
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || "لغو درخواست انجام نشد.");
          message.textContent = result.message || "درخواست لغو شد.";
          await loadClubExtras(token);
        } catch(e) {
          message.textContent = e.message;
          button.disabled = false;
        }
      });
    });

    panel.querySelector("#clubShareReferral")?.addEventListener("click", async () => {
      const clubUrl = new URL("/#club", window.location.origin).toString();
      const text = "به جمع رادین بپیوند! با کد دعوت " + referral.referralCode +
        " در باشگاه رادین همراه شو.\nلینک ورود به باشگاه: " + clubUrl;
      try {
        if (navigator.share) await navigator.share({title:"دعوت به باشگاه رادین", text, url:clubUrl});
        else {
          await navigator.clipboard.writeText(text);
          message.textContent = "متن دعوت کپی شد؛ برای دوستانت بفرست.";
        }
      } catch(e) {
        if (e.name !== "AbortError") message.textContent = "کد دعوت شما: " + referral.referralCode;
      }
    });

    panel.querySelector("#clubCopyReferral")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(referral.referralCode);
        message.textContent = "کد دعوت کپی شد.";
      } catch {
        message.textContent = "کد دعوت شما: " + referral.referralCode;
      }
    });

    panel.querySelector("#clubAcceptReferral")?.addEventListener("submit", async event => {
      event.preventDefault();
      const code = panel.querySelector("#clubReferralInput").value.trim().toUpperCase();
      try {
        const response = await fetch(api + "/customer/club/referrals/accept", {
          method:"POST", headers:{...headers,"Content-Type":"application/json"},
          body:JSON.stringify({referralCode:code})
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "ثبت کد دعوت انجام نشد.");
        message.textContent = result.message;
        event.target.reset();
        await loadClubExtras(token);
      } catch(e) { message.textContent = e.message; }
    });
  }

  async function load() {
    const token = window.RadinCustomerAuth?.getToken();
    if (!token) {
      area.innerHTML = `<div class="club-login-card"><div>♡</div><h3>عضویت شما منتظر شروع است</h3><p>وارد حساب کاربری شوید تا اعتبار وفاداری بر مبنای سود واقعی فاکتور، امتیازها و هدیه‌هایتان را ببینید.</p><button id="clubLoginInline" type="button">ورود یا ساخت حساب</button></div>`;
      document.getElementById("clubLoginInline")?.addEventListener("click", () => document.getElementById("accountOpen")?.click());
      return;
    }
    area.innerHTML = '<div class="club-loading">در حال دریافت اطلاعات عضویت شما…</div>';
    try {
      const response = await fetch(api + "/customer/club/loyalty?loyaltyPage=" + clubHistoryPages.loyaltyHistory + "&loyaltyPageSize=" + clubHistoryPageSize, {
        headers: {Authorization:"Bearer " + token}
      });
      if (response.status === 401) throw new Error("نشست شما پایان یافته است؛ دوباره وارد حساب شوید.");
      if (!response.ok) throw new Error("دریافت اطلاعات باشگاه با خطا روبه‌رو شد.");
      const data = await response.json();
      const entries = Array.isArray(data.recentEntries) ? data.recentEntries : [];
      const entryTypes = { CREDIT: "افزایش اعتبار", DEBIT: "اصلاح کاهشی اعتبار" };
      area.innerHTML = `
        <div class="club-welcome">
          <span>کارت عضویت دیجیتال شما</span>
          <strong>عضو ارزشمند خانواده رادین 🧡</strong>
          <small>اعتبار وفاداری برای هر فاکتور جداگانه و پس از تحویل، بر مبنای سود واقعی همان فاکتور محاسبه می‌شود؛ بدون تخفیف پلکانی روی قیمت خرید.</small>
        </div>
        <div class="club-member-grid">
          <article class="club-member-card">
            <div class="club-card-top"><span>خرید خرده‌فروشی</span><b>RADIN CLUB</b></div>
            <div class="club-rate">${window.RadinLocale.formatNumber(Number(data.retailRateBps || 2000) / 100)}٪ <small>از سود واقعی فاکتور</small></div>
            <p>پس از تحویل سفارش و قطعی‌شدن بهای تمام‌شده</p>
          </article>
          <article class="club-member-card">
            <div class="club-card-top"><span>خرید عمده‌فروشی</span><b>RADIN CLUB</b></div>
            <div class="club-rate">${window.RadinLocale.formatNumber(Number(data.wholesaleRateBps || 1000) / 100)}٪ <small>از سود واقعی فاکتور</small></div>
            <p>محاسبه مستقل برای هر فاکتور عمده</p>
          </article>
        </div>
        <div class="club-savings">
          <span>خالص اعتبار وفاداری ثبت‌شده</span>
          <strong>${money(data.netIssued)}</strong>
          <small>مجموع کسب‌شده: ${money(data.earned)} تومان · اصلاح بابت مرجوعی: ${money(data.reversed)} تومان</small>
          <small>اعتبار خالص ثبت‌شده پس از اصلاح‌های مرجوعی به اعتبار خرید حساب شما افزوده می‌شود.</small>
        </div>
        <div class="club-savings">
          <span>اعتبار خرید قابل استفاده در سفارش</span>
          <strong>${money(data.availableStoreCredit)}</strong>
          <small>این موجودی شامل اعتبارهای خرید و وفاداری حساب شماست و هنگام ثبت سفارش قابل استفاده است.</small>
        </div>
        <div class="club-history">
          <h3>گردش اعتبار وفاداری</h3>
          ${entries.length ? entries.map(entry => `
            <div class="club-history-row">
              <div><strong>${entryTypes[entry.entryType] || esc(entry.entryType)}</strong><small>${esc(entry.description)}</small></div>
              <b>${money(entry.amount)} تومان</b>
            </div>`).join("") : '<p>هنوز اعتبار وفاداری برای شما ثبت نشده است. پس از تحویل نخستین فاکتور واجد شرایط، اعتبار در این بخش نمایش داده می‌شود.</p>'}
          ${clubPager(data.pagination, "loyaltyHistory")}
        </div>`;
      try {
        await loadClubExtras(token);
      } catch (extrasError) {
        area.insertAdjacentHTML("beforeend", `<section class="club-extra-panel"><p class="club-error">بعض امکانات تکمیلی باشگاه موقتاً در دسترس نیستند: ${esc(extrasError.message)}. اطلاعات اعتبار وفاداری شما همچنان نمایش داده شده است؛ بعداً دوباره به‌روزرسانی کنید.</p></section>`);
      }
  } catch (error) {
      area.innerHTML = `<div class="club-error">${esc(error.message)}<p>پس از اتصال اینترنت یا ورود دوباره، اطلاعات را به‌روزرسانی کنید.</p></div>`;
    }
  }


  const dailyQuestions = [
    {q:"برای انتخاب کابل شارژ مناسب چه چیزی مهم‌تر است؟",o:["فقط رنگ کابل","سازگاری، توان پشتیبانی و کیفیت ساخت","فقط طول کابل"],a:1,e:"کابل باید با دستگاه سازگار باشد و توان موردنیاز را ایمن پشتیبانی کند."},
    {q:"برای مراقبت بهتر از باتری گوشی چه کاری مناسب‌تر است؟",o:["قرار دادن گوشی در گرمای شدید","استفاده از شارژر و کابل سالم و سازگار","خالی‌کردن اجباری باتری تا صفر"],a:1,e:"شارژر سازگار و دور نگه‌داشتن گوشی از گرمای شدید به سلامت باتری کمک می‌کند."},
    {q:"هنگام خرید پاوربانک کدام مشخصه مهم است؟",o:["ظرفیت واقعی و توان خروجی","فقط رنگ بدنه","فقط تعداد چراغ‌ها"],a:0,e:"ظرفیت و توان خروجی باید با نیاز و دستگاه شما متناسب باشد."},
    {q:"برای خرید هندزفری کدام مورد را باید بررسی کرد؟",o:["فقط ظاهر جعبه","راحتی، کیفیت میکروفون و نوع اتصال","فقط رنگ سیم"],a:1,e:"راحتی، کیفیت صدا و میکروفون و نوع اتصال در استفاده روزمره مهم‌اند."},
    {q:"قبل از خرید شارژر سریع چه چیزی را بررسی کنیم؟",o:["پشتیبانی گوشی از استاندارد شارژر","فقط اندازه شارژر","فقط رنگ کابل"],a:0,e:"گوشی و شارژر باید از استانداردها و توان سازگار پشتیبانی کنند."},
    {q:"برای اتصال مانیتور به کامپیوتر چه چیزی اهمیت دارد؟",o:["فقط طول میز","سازگاری درگاه‌ها و کابل","رنگ کیس"],a:1,e:"نوع درگاه‌های دو دستگاه را بررسی کنید؛ HDMI و DisplayPort همیشه جایگزین مستقیم هم نیستند."},
    {q:"کدام روش برای نگهداری فلش مموری بهتر است؟",o:["جداکردن ناگهانی هنگام انتقال فایل","خارج‌کردن ایمن پس از پایان انتقال","قرار دادن کنار حرارت"],a:1,e:"پس از پایان خواندن و نوشتن اطلاعات، فلش را ایمن جدا کنید."},
    {q:"برای انتخاب ماوس مناسب چه چیزی مهم‌تر است؟",o:["تناسب اندازه و ارگونومی با دست","فقط تعداد رنگ‌های نورپردازی","فقط شکل جعبه"],a:0,e:"راحتی دست، نوع استفاده و دقت حسگر از معیارهای اصلی انتخاب ماوس هستند."},
    {q:"هنگام خرید کارت حافظه چه چیزی را بررسی کنیم؟",o:["فقط ظاهر کارت","ظرفیت، سرعت و سازگاری دستگاه","فقط نام فروشگاه"],a:1,e:"ظرفیت و کلاس سرعت باید با دستگاه و نوع استفاده شما هماهنگ باشد."},
    {q:"برای افزایش عمر کابل شارژ چه کاری بهتر است؟",o:["کشیدن کابل از خود سیم","خم‌کردن شدید نزدیک سوکت","جداکردن با گرفتن بدنه سوکت"],a:2,e:"برای جداکردن کابل، بدنه سوکت را بگیرید و از کشیدن یا خم‌کردن شدید سیم پرهیز کنید."}
  ];
  const quizDate = new Date();
  const dayNumber = Math.floor(quizDate.getTime()/86400000);
  const dailyQuizIndex = ((dayNumber % dailyQuestions.length)+dailyQuestions.length)%dailyQuestions.length;
  const dailyQuiz = dailyQuestions[dailyQuizIndex];
  const quizTitle = document.getElementById("clubQuizQuestion");
  const quizOptions = document.getElementById("clubQuizOptions");
  const quizResult = document.getElementById("clubQuizResult");

  if (quizTitle && quizOptions && quizResult) {
    quizTitle.textContent = dailyQuiz.q;
    const buttons = () => [...quizOptions.querySelectorAll("button")];
    const showSubmitted = (answer, message = "پاسخ امروز قبلاً ثبت شده است.") => {
      const correct = answer === dailyQuiz.a;
      quizResult.textContent = (correct ? "آفرین! پاسخ درست بود. " : "این بار پاسخ درست نبود. ") +
        dailyQuiz.e + " " + message;
      buttons().forEach((button,index) => {
        button.disabled = true;
        if (index === dailyQuiz.a) button.classList.add("club-answer-correct");
        if (index === answer && !correct) button.classList.add("club-answer-wrong");
      });
    };
    const syncDailyQuizSubmission = async () => {
      const token = window.RadinCustomerAuth?.getToken();
      if (!token) {
        buttons().forEach(button => { button.disabled = false; });
        return;
      }
      buttons().forEach(button => { button.disabled = true; });
      try {
        const response = await fetch(api + "/customer/club/quiz/submission", {
          headers: { Authorization: "Bearer " + token }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "بررسی پاسخ امروز انجام نشد.");
        if (data.submitted && data.submission) {
          showSubmitted(Number(data.submission.answer), "امتیاز ثبت‌شده: " +
            window.RadinLocale.formatNumber(data.submission.pointsAwarded || 0));
        } else {
          buttons().forEach(button => { button.disabled = false; });
          quizResult.textContent = "پاسخت را انتخاب کن؛ برای ثبت و دریافت امتیاز باید وارد حساب باشی.";
        }
      } catch (error) {
        buttons().forEach(button => { button.disabled = false; });
        quizResult.textContent = error.message;
      }
    };
    quizOptions.innerHTML = dailyQuiz.o.map((option,index)=>
      `<button type="button" data-answer="${index}">${esc(option)}</button>`
    ).join("");
    quizOptions.addEventListener("click", async event => {
      const button = event.target.closest("[data-answer]");
      if (!button || button.disabled) return;
      const token = window.RadinCustomerAuth?.getToken();
      if (!token) {
        quizResult.textContent = "برای ثبت پاسخ و دریافت امتیاز، ابتدا وارد حساب کاربری شو؛ سپس دوباره گزینه را انتخاب کن.";
        document.getElementById("accountOpen")?.click();
        return;
      }
      buttons().forEach(item => { item.disabled = true; });
      quizResult.textContent = "در حال ثبت پاسخ...";
      try {
        const response = await fetch(api + "/customer/club/quiz/answer", {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({ questionIndex: dailyQuizIndex, answer: Number(button.dataset.answer) })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 409 && String(data.message || "").includes("قبلاً")) {
            await syncDailyQuizSubmission();
            return;
          }
          throw new Error(data.message || "ثبت پاسخ انجام نشد.");
        }
        showSubmitted(Number(button.dataset.answer), data.message || "پاسخ ثبت شد.");
        if (data.pointsAwarded > 0 && data.pointStatus === "POSTED") await load();
      } catch (error) {
        buttons().forEach(item => { item.disabled = false; });
        quizResult.textContent = error.message + " می‌توانی دوباره تلاش کنی.";
      }
    });
    void syncDailyQuizSubmission();
    window.addEventListener("radin:customer-auth-changed", syncDailyQuizSubmission);
    window.addEventListener("radin:customer-authenticated", syncDailyQuizSubmission);
  }

  const magazine = document.getElementById("clubMagazineTrack");
  const moveMagazine = direction => {
    if (!magazine) return;
    const card = magazine.querySelector(".club-content-card");
    const distance = card ? card.getBoundingClientRect().width + 18 : 280;
    magazine.scrollBy({left: direction * distance, behavior:"smooth"});
  };
  document.getElementById("clubMagazinePrev")?.addEventListener("click",()=>moveMagazine(-1));
  document.getElementById("clubMagazineNext")?.addEventListener("click",()=>moveMagazine(1));
  if (location.hash === "#club") show();
  window.addEventListener("radin:customer-auth-changed", load);
  window.addEventListener("radin:customer-authenticated", load);
  window.addEventListener("radin:customer-logged-out", load);
})();

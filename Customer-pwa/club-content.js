(() => {
"use strict";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));

const safeUrl = value => {
  try {
    const u = new URL(value, location.origin);
    return ["http:","https:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
};

const localClubImage = (key = "", title = "") => {
  const value = String(key + " " + title).replace(/[يى]/g,"ی").replace(/ك/g,"ک").toLowerCase();
  if (/club-guides|راهنما|باتری|شارژ|ظرفیت|مصرف/.test(value)) return "/assets/club/guide-battery.svg";
  if (/club-tips|کابل|سیم|انتقال داده/.test(value)) return "/assets/club/guide-cable.svg";
  if (/club-gadgets|صدا|هندزفری|هدفون|میکروفون|گجت/.test(value)) return "/assets/club/guide-audio.svg";
  return "/assets/club/hero-gadgets.svg";
};

const sections = [
  ["📰","دانستنی‌های فناوری","club-news","نکته‌های کوتاه و فارسی درباره فناوری، بدون خبرهای ترجمه‌نشده.","https://images.pexels.com/photos/19967666/pexels-photo-19967666.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["📘","راهنمای خرید","club-guides","قبل از خرید، راهنمای انتخاب، مقایسه محصولات و نکته‌های کاربردی را بخوان تا انتخاب مطمئن‌تری داشته باشی.","https://images.pexels.com/photos/4032362/pexels-photo-4032362.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["💡","نکته‌های کاربردی","club-tips","ترفندهای استفاده و نگهداری از گوشی و لوازم جانبی را یاد بگیر و عمر وسایلت را بیشتر کن.","https://images.pexels.com/photos/4195332/pexels-photo-4195332.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["🎧","گجت‌های جذاب","club-gadgets","با گجت‌های کاربردی آشنا شو، امکاناتشان را ببین و در صورت موجود بودن، مشخصات و صفحه خریدشان را بررسی کن.","https://images.pexels.com/photos/8004015/pexels-photo-8004015.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["🎯","مسابقه و سؤال","club-games","در پرسش‌ها و مسابقه‌های رادین شرکت کن، پاسخ‌هایت را ثبت کن و نتیجه را ببین.","https://images.pexels.com/photos/10019142/pexels-photo-10019142.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["🏆","قهرمانان هفته","club-weekly","بهترین مشارکت‌ها و پیشنهادهای منتخب هفته را ببین؛ انتشار نام فقط با رضایت عضو انجام می‌شود.","https://images.pexels.com/photos/3769021/pexels-photo-3769021.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["🎁","پیشنهادهای ویژه","club-offers","پیشنهادهای مخصوص اعضا، تخفیف‌ها و شرایط استفاده از آن‌ها را دنبال کن.","https://images.pexels.com/photos/17794870/pexels-photo-17794870.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["🤝","معرفی دوستان","club-referrals","دوستت را به رادین معرفی کن. پس از خرید واجد شرایط او، پاداش معرفی طبق قوانین باشگاه برایت ثبت می‌شود.","https://images.pexels.com/photos/4526419/pexels-photo-4526419.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["📊","نظرسنجی‌ها","club-polls","در نظرسنجی‌ها شرکت کن و به رادین کمک کن محصولات و خدمات بهتری ارائه دهد.","https://images.pexels.com/photos/7856670/pexels-photo-7856670.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["⭐","تجربه مشتریان","club-reviews","تجربه خریدت را ثبت کن و از تجربه دیگر اعضای باشگاه برای انتخاب بهتر استفاده کن.","https://images.pexels.com/photos/8166442/pexels-photo-8166442.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["🎯","ماموریت‌های باشگاه","club-missions","ماموریت‌های فعال را انجام بده، شرح کار را ارسال کن و پس از تأیید مدیریت امتیاز بگیر.","https://images.pexels.com/photos/6693655/pexels-photo-6693655.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["🧭","راهنمای انتخاب رادین","club-assistant","راهنمای سریع و آماده برای انتخاب شارژر، کابل، هندزفری و لوازم دیجیتال؛ بدون نیاز به حساب یا سرویس خارجی.","https://images.pexels.com/photos/4526429/pexels-photo-4526429.jpeg?auto=compress&cs=tinysrgb&w=700"],
  ["💬","صدای مشتری و پیشنهادات","club-suggestions","پیشنهاد، انتقاد، شکایت، سؤال یا درخواستت را مستقیم به رادین بگو و پاسخ را پیگیری کن.","https://images.pexels.com/photos/9956763/pexels-photo-9956763.jpeg?auto=compress&cs=tinysrgb&w=700"]
];

function modal(title, body, extra = "") {
  document.getElementById("radinClubDetail")?.remove();
  const previouslyFocused = document.activeElement;
  const el = document.createElement("div");
  el.id = "radinClubDetail";
  el.setAttribute("role","dialog");
  el.setAttribute("aria-modal","true");
  el.setAttribute("aria-labelledby","radinClubDetailTitle");
  el.innerHTML = `
    <div data-club-close style="position:fixed;inset:0;background:#111a;z-index:9998"></div>
    <section tabindex="-1" style="position:fixed;z-index:9999;inset:5% 4%;max-width:680px;margin:auto;background:#fffaf3;color:#242424;border-radius:18px;padding:22px;overflow:auto;box-shadow:0 12px 45px #0003">
      <button type="button" data-club-close style="float:left;padding:8px 14px">بستن ✕</button>
      <h2 id="radinClubDetailTitle" style="margin:36px 0 18px">${escapeHtml(title)}</h2>
      <div style="white-space:pre-wrap;line-height:2">${escapeHtml(body)}</div>
      ${extra}
    </section>`;
  const close = () => {
    el.remove();
    if (previouslyFocused && typeof previouslyFocused.focus === "function") previouslyFocused.focus();
  };
  el.querySelectorAll("[data-club-close]").forEach(b => b.addEventListener("click", close));
  el.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...el.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  document.body.appendChild(el);
  el.querySelector("[data-club-close]")?.focus();
}
window.RadinOpenClubContent = item => {
  if (!item || !item.title) return;
  const source = safeUrl(item.sourceUrl);
  const extra = source ? '<p style="margin-top:20px">منبع: <a href="' + escapeHtml(source) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(item.sourceName || "مشاهده منبع") + '</a></p>' : "";
  modal(item.title, item.body || item.summary || "توضیحات این مطلب ثبت نشده است.", extra);
};



function openLocalGuide() {
  const topics = [
    ["شارژر مناسب گوشی","مدل دقیق گوشی را بررسی کن؛ توان شارژر باید با توان قابل پشتیبانی دستگاه سازگار باشد. شارژر معتبر با حفاظت در برابر نوسان و داغی را انتخاب کن. عدد وات بالاتر به‌تنهایی به معنی شارژ بهتر نیست."],
    ["کابل شارژ مطمئن","نوع درگاه، توان شارژ موردنیاز و کیفیت سوکت را بررسی کن. کابل خیلی ارزان با مشخصات نامشخص ممکن است شارژ کند یا به دستگاه فشار بیاورد."],
    ["هندزفری مناسب","برای تماس، کیفیت میکروفون و راحتی مهم است؛ برای موسیقی، کیفیت صدا و نوع اتصال را هم بسنج. اگر زیاد بیرون استفاده می‌کنی، اندازه و ثبات قرارگیری در گوش را امتحان کن."],
    ["پاوربانک کاربردی","ظرفیت واقعی، وزن، توان خروجی، تعداد درگاه‌ها و سازگاری با گوشی را مقایسه کن. ظرفیت اسمی بالاتر همیشه به معنی شارژ کامل به همان تعداد نیست."],
    ["حافظه و لوازم کامپیوتر","پیش از خرید، مدل دستگاه و سازگاری قطعه را بررسی کن؛ برای حافظه، نوع اتصال و ظرفیت قابل پشتیبانی دستگاه مهم است."]
  ];
  modal("راهنمای انتخاب رادین","یک موضوع را انتخاب کن تا راهنمای کوتاه و کاربردی آن را ببینی.",`
    <div style="display:grid;gap:9px;margin-top:12px">
      ${topics.map((item,index)=>`<button type="button" data-local-guide="${index}" style="text-align:right;padding:12px;border:1px solid #ead8c5;border-radius:12px;background:#fff;font:inherit">${escapeHtml(item[0])} ←</button>`).join("")}
    </div>
    <p id="radinLocalGuideAnswer" style="line-height:2;background:#fff4e6;padding:12px;border-radius:12px;margin-top:12px">موضوع دلخواهت را انتخاب کن.</p>`);
  const root=document.getElementById("radinClubDetail");
  root?.querySelectorAll("[data-local-guide]").forEach(button=>button.addEventListener("click",()=>{
    const item=topics[Number(button.dataset.localGuide)];
    const answer=root.querySelector("#radinLocalGuideAnswer");
    if(answer) answer.textContent=item[1];
  }));
}

const localArticles = {
  "club-news": [
    {title:"چطور مشخصات گوشی را درست بخوانیم؟",summary:"چند معیار مهم برای مقایسه گوشی‌ها را بشناس.",body:"برای انتخاب گوشی فقط به عدد مگاپیکسل یا تعداد هسته‌ها نگاه نکن. نوع پردازنده، کیفیت نمایشگر، ظرفیت حافظه، پشتیبانی نرم‌افزاری و عملکرد باتری را کنار هم بسنج. نیاز روزمره‌ات مهم‌تر از بزرگ بودن اعداد تبلیغاتی است."},
    {title:"فناوری‌های مهم در لوازم جانبی",summary:"توان شارژ، نوع اتصال و سازگاری را ساده بشناس.",body:"در خرید لوازم جانبی، سازگاری با دستگاه و کیفیت ساخت از ظاهر و ادعاهای تبلیغاتی مهم‌تر است. مشخصات روی بسته‌بندی را با نیاز واقعی خودت تطبیق بده."}
  ],
  "club-guides": [
    {title:"راهنمای خرید شارژر و کابل",summary:"درگاه، توان و کیفیت ساخت را قبل از خرید بررسی کن.",body:"مدل گوشی و توان شارژ پشتیبانی‌شده را بررسی کن. شارژر و کابل باید با هم سازگار باشند و از فروشنده معتبر تهیه شوند. داغی غیرعادی، قطع‌ووصلی یا آسیب سوکت را جدی بگیر."},
    {title:"راهنمای انتخاب هندزفری",summary:"تماس، موسیقی و راحتی استفاده را در نظر بگیر.",body:"اگر تماس زیاد داری میکروفون مهم است؛ برای موسیقی کیفیت صدا و راحتی اهمیت دارد. وزن، اندازه سری‌ها، دوام باتری و امکان تعویض سری را هم بررسی کن."}
  ],
  "club-tips": [
    {title:"از باتری گوشی بهتر مراقبت کن",summary:"گرما را کم کن و از شارژر سالم استفاده کن.",body:"گوشی را زیر آفتاب یا داخل خودروی داغ رها نکن. از کابل و شارژر سالم و سازگار استفاده کن و هنگام داغ شدن غیرعادی، فشار کاری سنگین را متوقف کن."},
    {title:"سوکت شارژ را سالم نگه دار",summary:"کابل را با فشار و زاویه نامناسب جدا نکن.",body:"هنگام جدا کردن کابل، بدنه سوکت را نکش. از ورود گردوغبار و رطوبت جلوگیری کن و اجسام فلزی را داخل درگاه فرو نبر."}
  ],
  "club-gadgets": [
    {title:"پاوربانک؛ همراه سفر و مسیر",summary:"ظرفیت، وزن و توان خروجی را با هم مقایسه کن.",body:"پاوربانک سبک برای حمل روزانه مناسب‌تر است؛ برای سفر ممکن است ظرفیت بیشتر اولویت داشته باشد. توان خروجی و سازگاری با گوشی را هم بررسی کن."},
    {title:"پایه نگهدارنده موبایل",summary:"زاویه دید و استحکام پایه را جدی بگیر.",body:"پایه‌ای انتخاب کن که گوشی را محکم نگه دارد، به دکمه‌ها و درگاه‌ها فشار نیاورد و زاویه دید مناسبی برای میز یا خودرو فراهم کند."}
  ]
};

function addNavigation() {
  if (document.getElementById("radinClubQuickNav")) return;
  const anchor = document.querySelector(".radin-club-experiences") || document.querySelector(".club-section-title") || document.querySelector(".club-magazine-wrap");
  if (!anchor) return;
  const nav = document.createElement("section");
  nav.id = "radinClubQuickNav";
  nav.className = "club-quick-access";
  nav.setAttribute("aria-label","بخش‌های باشگاه رادین");
  nav.innerHTML = `
    <div class="club-quick-heading">
      <span>همراهی در خانواده رادین</span>
      <h2>از کجا شروع کنیم؟</h2>
      <p>هر بخش را انتخاب کن و مستقیم وارد امکانات آن شو.</p>
    </div>
    <div class="club-quick-grid">
      ${sections.map(([icon,title,id,description,image]) =>
        `<button type="button" class="club-quick-card" data-club-section="${id}">
          <img class="club-quick-photo" src="${escapeHtml(image)}" alt="" loading="lazy" decoding="async">
          <strong>${escapeHtml(title)}</strong>
          <small>${escapeHtml(description)}</small>
          <span class="club-quick-arrow">مشاهده بخش ←</span>
        </button>`
      ).join("")}
    </div>`;
  nav.querySelectorAll(".club-quick-photo").forEach(image => {
    image.addEventListener("error", () => {
      const card = image.closest(".club-quick-card");
      const fallback = localClubImage(card?.dataset.clubSection || "");
      if (!image.dataset.fallbackAttempted) {
        image.dataset.fallbackAttempted = "1";
        image.src = fallback;
        return;
      }
      image.hidden = true;
      card?.classList.add("club-photo-unavailable");
    });
  });
  if (anchor.classList.contains("radin-club-experiences")) anchor.insertAdjacentElement("afterend", nav);
  else anchor.parentNode.insertBefore(nav, anchor);
  nav.addEventListener("click", event => {
    const button = event.target.closest("[data-club-section]");
    if (!button) return;
    const item = sections.find(entry => entry[2] === button.dataset.clubSection);
    if (!item) return;
    const id = item[2];
    if (id === "club-assistant") { openLocalGuide(); return; }
    if (["club-games","club-polls","club-reviews","club-suggestions"].includes(id)) {
      const labels = {
        "club-games":"مسابقه و سؤال",
        "club-polls":"نظرسنجی‌ها",
        "club-reviews":"تجربه مشتریان",
        "club-suggestions":"صدای مشتری و پیشنهادات",
      };
      const proxy = document.createElement("button");
      proxy.type = "button";
      proxy.textContent = labels[id];
      proxy.style.display = "none";
      document.body.appendChild(proxy);
      proxy.click();
      proxy.remove();
      return;
    }
    if (id === "club-referrals" || id === "club-offers" || id === "club-missions") {
      const token = window.RadinCustomerAuth?.getToken?.();
      if (!token) {
        document.getElementById("clubLogin")?.click();
        return;
      }
      const target = document.getElementById("clubExtrasPanel") || document.getElementById("clubMemberArea");
      target?.scrollIntoView({behavior:"smooth",block:"start"});
      if (id === "club-offers" || id === "club-missions") {
        const phrase = id === "club-offers" ? "هدیه‌های قابل دریافت" : "ماموریت‌های باشگاه";
        const heading = [...(target?.querySelectorAll("h3,h4") || [])]
          .find(node => node.textContent.includes(phrase));
        heading?.scrollIntoView({behavior:"smooth",block:"center"});
      }
      return;
    }
    openContentSection(item);
  });
}

async function openContentSection(item) {
  const base = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
  const keywords = {
    "club-news": /خبر|news|rss|رویداد/i,
    "club-weekly": /WEEKLY_SPOTLIGHT|قهرمان|منتخب هفته/i,
    "club-guides": /راهنما|guide|آموزش/i,
    "club-tips": /نکته|ترفند|tip|کاربردی/i,
    "club-gadgets": /گجت|gadget|معرفی محصول/i
  };
  if (item[2] === "club-offers") {
    modal(item[1], "پیشنهادهای ویژه و هدیه‌های فعال باشگاه در این قسمت نمایش داده می‌شوند. برای دیدن هدیه‌های قابل دریافت و امتیاز لازم، وارد حساب کاربری شو و بخش «هدیه‌های قابل دریافت» را ببین.");
    return;
  }
  modal(item[1], "در حال دریافت مطالب...");
  try {
    const response = await fetch(base + "/customer/club/content", {method:"GET",cache:"no-store"});
    if (!response.ok) throw new Error("دریافت مطالب این بخش در حال حاضر ممکن نیست.");
    const data = await response.json();
    const all = Array.isArray(data.items) ? data.items : Array.isArray(data.content) ? data.content : [];
    const pattern = keywords[item[2]];
    const selected = all.filter(entry => pattern && pattern.test([entry.type,entry.title,entry.summary].join(" ")));
    const articles = item[2] === "club-weekly"
      ? selected
      : (selected.length ? selected : (localArticles[item[2]] || []));
    const host = document.querySelector("#radinClubDetail section > div");
    if (!host) return;
    if (!articles.length) {
      host.textContent = item[2] === "club-weekly"
        ? "هنوز منتخب هفته‌ای پس از بررسی و تأیید مدیریت منتشر نشده است. به‌محض ثبت برگزیده‌های واقعی، همین‌جا نمایش داده می‌شوند. نام نمایشی اعضا فقط با رضایت آن‌ها منتشر خواهد شد."
        : "هنوز مطلبی در این بخش ثبت نشده است.";
      return;
    }
    host.innerHTML = articles.map(entry => {
      const title = escapeHtml(entry.title || "مطلب باشگاه");
      const summary = escapeHtml(entry.summary || "");
      const body = escapeHtml(entry.body || entry.summary || "توضیحات تکمیلی ثبت نشده است.");
      const source = safeUrl(entry.sourceUrl);
      const sourceLink = source ? '<p><a href="' + escapeHtml(source) + '" target="_blank" rel="noopener noreferrer">مشاهده منبع</a></p>' : "";
      return '<article class="club-section-article"><h3>' + title + '</h3><p>' + summary + '</p><details><summary>مطالعه کامل</summary><p>' + body + '</p>' + sourceLink + '</details></article>';
    }).join("");
  } catch (error) {
    const host = document.querySelector("#radinClubDetail section > div");
    const fallback = localArticles[item[2]] || [];
    if (host && fallback.length) {
      host.innerHTML = fallback.map(entry =>
        '<article class="club-section-article"><h3>' + escapeHtml(entry.title) +
        '</h3><p>' + escapeHtml(entry.summary) + '</p><details><summary>مطالعه کامل</summary><p>' +
        escapeHtml(entry.body) + '</p></details></article>'
      ).join("");
    } else if (host) {
      host.textContent = "فعلاً ارتباط با سرویس باشگاه برقرار نیست. پس از اتصال دوباره تلاش کن.";
    }
  }
}

function bindStaticContentCards(grid) {
  if (!grid) return;
  const details = {
    "قبل از خرید لوازم جانبی چه چیزهایی مهم است؟": "قبل از انتخاب، مدل دقیق دستگاه و نوع درگاه آن را بررسی کن. کیفیت سوکت و کابل، توان پشتیبانی‌شده، سازگاری و ضمانت معتبر از قیمت پایین مهم‌ترند. اگر برای تماس، بازی یا استفاده روزانه خرید می‌کنی، نیاز اصلی‌ات را مشخص کن تا کالای مناسب همان کاربرد را انتخاب کنی.",
    "چطور از باتری گوشی بهتر مراقبت کنیم؟": "گرمای زیاد مهم‌ترین دشمن سلامت باتری است. گوشی را در آفتاب یا محیط بسیار گرم رها نکن، هنگام داغ‌شدن به آن فشار نیاور و از شارژر و کابل سالم و سازگار استفاده کن. اگر شارژر یا کابل بیش از حد داغ می‌شود یا اتصال ناپایدار دارد، استفاده را متوقف و آن را بررسی کن.",
    "برای انتخاب هندزفری به چه نکاتی دقت کنیم؟": "برای تماس، کیفیت میکروفون و حذف نویز محیط مهم است؛ برای موسیقی، کیفیت صدا و راحتی قرارگیری را بسنج. نسخه اتصال، دوام باتری، کنترل‌های لمسی یا فیزیکی و سازگاری با گوشی را هم بررسی کن. اگر امکانش هست، اندازه سری و راحتی آن را قبل از خرید امتحان کن."
  };
  grid.querySelectorAll(".club-content-card:not([data-radin-dynamic-content])").forEach(card => {
    if (card.dataset.radinStaticBound) return;
    card.dataset.radinStaticBound = "1";
    const title = card.querySelector("h3")?.textContent?.trim() || "راهنمای رادین";
    const summary = card.querySelector("p")?.textContent?.trim() || "";
    const open = () => modal(title, details[title] || summary);
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "article");
    card.setAttribute("aria-label", "مطالعه راهنما: " + title);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "club-content-open";
    button.setAttribute("data-static-open","1");
    button.textContent = "مطالعه راهنما";
    button.addEventListener("click", open);
    card.appendChild(button);
    card.addEventListener("click", event => {
      if (event.target.closest("button,a")) return;
      open();
    });
    card.addEventListener("keydown", event => {
      if (event.target === card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        open();
      }
    });
    const image = card.querySelector("img");
    const applyStaticImageFallback = () => {
      const fallback = localClubImage("", title);
      if (!image.dataset.fallbackAttempted && image.getAttribute("src") !== fallback) {
        image.dataset.fallbackAttempted = "1";
        image.src = fallback;
        return;
      }
      image.hidden = true;
      image.closest(".club-content-visual")?.classList.add("club-image-unavailable");
    };
    image?.addEventListener("error", applyStaticImageFallback);
    if (image?.complete && image.naturalWidth === 0) applyStaticImageFallback();
  });
}

function renderContent(items) {
  const track = document.querySelector(".club-magazine-track");
  const grid = track || document.querySelector(".club-content-grid");
  if (!grid || !Array.isArray(items)) return;
  grid.querySelectorAll("[data-radin-dynamic-content]").forEach(x => x.remove());
  if (items.length) grid.querySelectorAll(".club-content-card:not([data-radin-dynamic-content])").forEach(x => x.remove());
  else bindStaticContentCards(grid);

  items.forEach(item => {
    const card = document.createElement("article");
    card.className = "club-content-card";
    card.dataset.radinDynamicContent = "1";
    const image = safeUrl(item.imageUrl);
    const titleText = String(item.title || "");
    const typeLabel = item.type === "WEEKLY_SPOTLIGHT" ? "🏆 منتخب هفته" : (item.type || "مطلب باشگاه");
    const normalizedTitle = titleText.replace(/[يى]/g,"ی").replace(/ك/g,"ک").toLowerCase();
    const fallbackImage = localClubImage("", normalizedTitle);
    const source = safeUrl(item.sourceUrl);
    card.innerHTML = `
      <div class="club-content-visual"><img src="${escapeHtml(image || fallbackImage)}" data-fallback-src="${escapeHtml(fallbackImage)}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async"><span>${escapeHtml(typeLabel)}</span><h3>${escapeHtml(item.title)}</h3></div>
      <p>${escapeHtml(item.summary || "")}</p>
      <button type="button" data-open-radin-content>مطالعه توضیحات</button>`;
    const articleImage=card.querySelector(".club-content-visual img");
    articleImage.addEventListener("error",()=>{
      const fallback=articleImage.dataset.fallbackSrc;
      if(fallback && !articleImage.dataset.fallbackAttempted && articleImage.getAttribute("src")!==fallback) {
        articleImage.dataset.fallbackAttempted = "1";
        articleImage.src=fallback;
        return;
      }
      articleImage.hidden = true;
      articleImage.closest(".club-content-visual")?.classList.add("club-image-unavailable");
    });
    const open = () => {
      const extra = source
        ? `<p style="margin-top:20px">منبع: <a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.sourceName || "مشاهده منبع")}</a></p>`
        : "";
      modal(item.title, item.body || item.summary || "توضیحات این مطلب ثبت نشده است.", extra);
    };
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "article");
    card.setAttribute("aria-label", "مطالعه مطلب: " + item.title);
    card.addEventListener("click", event => {
      if (event.target.closest("button,a")) return;
      open();
    });
    card.addEventListener("keydown", event => {
      if (event.target === card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        open();
      }
    });
    card.querySelector("[data-open-radin-content]").addEventListener("click", open);
    grid.appendChild(card);
  });
}

async function loadContent() {
  const base = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/,"");
  const url = `${base}/customer/club/content`;
  try {
    const response = await fetch(url, { method:"GET", cache:"no-store" });
    if (!response.ok) return;
    const data = await response.json();
    renderContent(data.items || data.content || []);
  } catch {
    // در حالت قطعی اینترنت، محتوای ثابت و ذخیره‌شده صفحه باقی می‌ماند.
  }
}


 async function openRadinPolls() {
   const api = (window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/$/, "");
   if (!api) return modal("نظرسنجی‌های رادین", "ارتباط با سرویس باشگاه برقرار نشد.");
   const old = document.getElementById("radinPollDialog");
   if (old) old.remove();
   const previouslyFocused = document.activeElement;
   const overlay = document.createElement("div");
   overlay.id = "radinPollDialog";
   overlay.setAttribute("role","dialog");
   overlay.setAttribute("aria-modal","true");
   overlay.setAttribute("aria-labelledby","radinPollTitle");
   overlay.style.cssText = "position:fixed;inset:0;z-index:10020;background:#0009;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto";
   overlay.innerHTML = `<section dir="rtl" tabindex="-1" style="background:#fff;color:#252525;border-radius:18px;padding:20px;width:min(680px,100%);max-height:90vh;overflow:auto">
     <header style="display:flex;justify-content:space-between;align-items:center;gap:12px">
       <h2 id="radinPollTitle" style="margin:0">نظرسنجی‌های رادین 📊</h2>
       <button type="button" data-poll-close style="border:0;background:#f2eee8;border-radius:10px;padding:8px 13px">بستن ✕</button>
     </header>
     <p>نظر تو برای بهتر شدن رادین مهم است؛ شرکت در نظرسنجی‌ها برای همه آزاد است.</p>
     <div data-poll-list aria-live="polite">در حال دریافت نظرسنجی‌ها…</div>
   </section>`;
   document.body.appendChild(overlay);
   const close = () => {
     overlay.remove();
     if (previouslyFocused && typeof previouslyFocused.focus === "function") previouslyFocused.focus();
   };
   overlay.querySelector("[data-poll-close]").addEventListener("click", close);
   overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
   overlay.addEventListener("keydown", event => {
     if (event.key === "Escape") {
       event.preventDefault();
       close();
       return;
     }
     if (event.key !== "Tab") return;
     const focusable = [...overlay.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
     if (!focusable.length) {
       event.preventDefault();
       return;
     }
     const first = focusable[0];
     const last = focusable[focusable.length - 1];
     if (event.shiftKey && document.activeElement === first) {
       event.preventDefault();
       last.focus();
     } else if (!event.shiftKey && document.activeElement === last) {
       event.preventDefault();
       first.focus();
     }
   });
   overlay.querySelector("[data-poll-close]")?.focus();

   const token = window.RadinCustomerAuth?.getToken?.();
   const headers = token ? { Authorization: "Bearer " + token } : {};
   const list = overlay.querySelector("[data-poll-list]");
   const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
     ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
   const fa = value => window.RadinLocale.formatNumber(value);

   async function refresh() {
     const response = await fetch(api + "/customer/club/polls");
     if (!response.ok) throw new Error("دریافت نظرسنجی‌ها انجام نشد.");
     const data = await response.json();
     const polls = data.items || [];
     if (!polls.length) {
       list.innerHTML = "<p>در حال حاضر نظرسنجی فعالی نداریم؛ به‌زودی با موضوع‌های تازه برمی‌گردیم. 🌱</p>";
       return;
     }
     const states = await Promise.all(polls.map(async poll => {
       if (!token) return { voted: false, vote: null };
       try {
         const r = await fetch(api + "/customer/club/polls/" + encodeURIComponent(poll.id) + "/my-vote", {headers});
         return r.ok ? await r.json() : {voted:false};
       } catch { return {voted:false}; }
     }));
     list.innerHTML = polls.map((poll, i) => {
       const state = states[i];
       const options = poll.options || [];
       return `<article style="border:1px solid #eee3d7;border-radius:14px;padding:15px;margin:14px 0">
         <h3 style="margin:0 0 8px">${esc(poll.title)}</h3>
         <p>${esc(poll.description || "")}</p>
         <small>مجموع رأی‌ها: ${fa(poll.totalVotes)}</small>
         <div style="display:grid;gap:10px;margin-top:12px">
         ${options.map((option, index) => {
           const chosen = state.vote?.optionIndex === index;
           const percent = Math.max(0, Math.min(100, Number(option.percent || 0)));
           return `<div style="background:#faf7f3;border-radius:10px;padding:10px">
             <div style="display:flex;justify-content:space-between;gap:8px">
               <strong>${esc(option.label)}</strong>
               <span>${fa(option.votes)} رأی · ${fa(percent)}٪</span>
             </div>
             <div style="height:7px;background:#e8e1d8;border-radius:8px;overflow:hidden;margin-top:8px">
               <div style="height:100%;width:${percent}%;background:#e87828;border-radius:8px"></div>
             </div>
             ${chosen ? '<small>✓ انتخاب شما</small>' : ""}
             ${!state.voted && token ? `<label style="display:block;margin-top:8px"><input type="radio" name="poll-${esc(poll.id)}" value="${index}"> انتخاب این گزینه</label>` : ""}
           </div>`;
         }).join("")}
         </div>
         ${state.voted ? '<p style="color:#28764b">رأی شما ثبت شده است. ممنون از مشارکتت! ❤️</p>' :
           token ? `<button type="button" data-poll-vote="${esc(poll.id)}" style="margin-top:12px;background:#e87828;color:white;border:0;border-radius:10px;padding:11px 18px">ثبت رأی من</button>` :
           `<p>برای ثبت رأی، ابتدا وارد حساب کاربری شو.</p><button type="button" data-poll-login style="padding:10px 16px;border:0;border-radius:10px;background:#e87828;color:white">ورود به حساب</button>`}
         ${poll.endsAt ? `<small>پایان نظرسنجی: ${window.RadinLocale.formatDate(poll.endsAt)}</small>` : ""}
       </article>`;
     }).join("");

     list.querySelectorAll("[data-poll-login]").forEach(button => button.addEventListener("click", () => {
       close();
       document.getElementById("clubLogin")?.click();
     }));
     list.querySelectorAll("[data-poll-vote]").forEach(button => button.addEventListener("click", async () => {
       const id = button.getAttribute("data-poll-vote");
       const selected = list.querySelector(`input[name="poll-${CSS.escape(id)}"]:checked`);
       if (!selected) return alert("لطفاً ابتدا یک گزینه را انتخاب کن.");
       button.disabled = true;
       try {
         const r = await fetch(api + "/customer/club/polls/" + encodeURIComponent(id) + "/vote", {
           method: "POST",
           headers: {...headers, "Content-Type":"application/json"},
           body: JSON.stringify({optionIndex:Number(selected.value)})
         });
         const result = await r.json().catch(() => ({}));
         if (!r.ok) throw new Error(result.message || "ثبت رأی انجام نشد.");
         await refresh();
         const note = document.createElement("p");
         note.textContent = result.pointsAwarded > 0
           ? `رأی ثبت شد؛ ${fa(result.pointsAwarded)} امتیاز ${result.pointStatus === "PENDING" ? "در انتظار تأیید" : "به امتیازهای شما اضافه شد"}.`
           : "رأی شما با موفقیت ثبت شد. ممنون از همراهی‌ات!";
         note.style.cssText = "background:#edf7ef;padding:10px;border-radius:10px";
         list.prepend(note);
       } catch (error) {
         alert(error.message);
         button.disabled = false;
       }
     }));
   }
   try { await refresh(); }
   catch (error) { list.textContent = error.message; }
 }

 document.addEventListener("click", event => {
   const button = event.target.closest("button");
   if (!button || !button.textContent.includes("نظرسنجی‌ها")) return;
   event.preventDefault();
   event.stopImmediatePropagation();
   openRadinPolls();
 }, true);

 function init() {
  addNavigation();
  bindStaticContentCards(document.querySelector(".club-content-grid"));
  loadContent();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, {once:true});
} else {
  init();
}
})();

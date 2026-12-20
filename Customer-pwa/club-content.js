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

const sections = [
  ["📰","اخبار فناوری","club-news","تازه‌ترین خبرها و اتفاقات دنیای فناوری را با خلاصه فارسی، منبع و توضیحات کامل دنبال کن."],
  ["📘","راهنمای خرید","club-guides","قبل از خرید، راهنمای انتخاب، مقایسه محصولات و نکته‌های کاربردی را بخوان تا انتخاب مطمئن‌تری داشته باشی."],
  ["💡","نکته‌های کاربردی","club-tips","ترفندهای استفاده و نگهداری از گوشی و لوازم جانبی را یاد بگیر و عمر وسایلت را بیشتر کن."],
  ["🎧","گجت‌های جذاب","club-gadgets","با گجت‌های کاربردی آشنا شو، امکاناتشان را ببین و در صورت موجود بودن، مشخصات و صفحه خریدشان را بررسی کن."],
  ["🎯","مسابقه و سؤال","club-games","در پرسش‌ها و مسابقه‌های رادین شرکت کن، پاسخ‌هایت را ثبت کن و نتیجه را ببین."],
  ["🎁","پیشنهادهای ویژه","club-offers","پیشنهادهای مخصوص اعضا، تخفیف‌ها و شرایط استفاده از آن‌ها را دنبال کن."],
  ["🤝","معرفی دوستان","club-referrals","دوستت را به رادین معرفی کن. پس از خرید واجد شرایط او، پاداش معرفی طبق قوانین باشگاه برایت ثبت می‌شود."],
  ["📊","نظرسنجی‌ها","club-polls","در نظرسنجی‌ها شرکت کن و به رادین کمک کن محصولات و خدمات بهتری ارائه دهد."],
  ["⭐","تجربه مشتریان","club-reviews","تجربه خریدت را ثبت کن و از تجربه دیگر اعضای باشگاه برای انتخاب بهتر استفاده کن."],
  ["💬","پیشنهاد به رادین","club-suggestions","درخواست کالا، ایده یا پیشنهادت را برای بهتر شدن فروشگاه ثبت کن."]
];

function modal(title, body, extra = "") {
  document.getElementById("radinClubDetail")?.remove();
  const el = document.createElement("div");
  el.id = "radinClubDetail";
  el.setAttribute("role","dialog");
  el.setAttribute("aria-modal","true");
  el.innerHTML = `
    <div data-club-close style="position:fixed;inset:0;background:#111a;z-index:9998"></div>
    <section style="position:fixed;z-index:9999;inset:5% 4%;max-width:680px;margin:auto;background:#fffaf3;color:#242424;border-radius:18px;padding:22px;overflow:auto;box-shadow:0 12px 45px #0003">
      <button type="button" data-club-close style="float:left;padding:8px 14px">بستن ✕</button>
      <h2 style="margin:36px 0 18px">${escapeHtml(title)}</h2>
      <div style="white-space:pre-wrap;line-height:2">${escapeHtml(body)}</div>
      ${extra}
    </section>`;
  document.body.appendChild(el);
  el.querySelectorAll("[data-club-close]").forEach(b =>
    b.addEventListener("click", () => el.remove())
  );
}

function addNavigation() {
  if (document.getElementById("radinClubQuickNav")) return;
  const anchor = document.querySelector(".club-magazine-wrap,.club-content-grid");
  if (!anchor) return;
  const nav = document.createElement("nav");
  nav.id = "radinClubQuickNav";
  nav.setAttribute("aria-label","بخش‌های باشگاه رادین");
  nav.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;margin:18px 0";
  nav.innerHTML = sections.map(([icon,title,id]) =>
    `<button type="button" data-club-section="${id}" style="padding:10px 13px;border-radius:12px">${icon} ${escapeHtml(title)}</button>`
  ).join("");
  anchor.parentNode.insertBefore(nav, anchor);
  nav.addEventListener("click", e => {
    const b = e.target.closest("[data-club-section]");
    if (!b) return;
    const item = sections.find(x => x[2] === b.dataset.clubSection);
    if (item) modal(item[1], item[3] + "\n\nاطلاعات و امکانات این بخش در حال تکمیل و اتصال به سامانه باشگاه رادین است.");
  });
}

function renderContent(items) {
  const track = document.querySelector(".club-magazine-track");
  const grid = track || document.querySelector(".club-content-grid");
  if (!grid || !Array.isArray(items)) return;
  grid.querySelectorAll("[data-radin-dynamic-content]").forEach(x => x.remove());

  items.forEach(item => {
    const card = document.createElement("article");
    card.className = "club-content-card";
    card.dataset.radinDynamicContent = "1";
    const image = safeUrl(item.imageUrl);
    const source = safeUrl(item.sourceUrl);
    card.innerHTML = `
      ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(item.title)}" loading="lazy">` : ""}
      <span>${escapeHtml(item.type || "مطلب باشگاه")}</span>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.summary || "")}</p>
      <button type="button" data-open-radin-content>مطالعه توضیحات</button>`;
    card.querySelector("[data-open-radin-content]").addEventListener("click", () => {
      const extra = source
        ? `<p style="margin-top:20px">منبع: <a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.sourceName || "مشاهده منبع")}</a></p>`
        : "";
      modal(item.title, item.body || item.summary || "توضیحات این مطلب ثبت نشده است.", extra);
    });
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
   const overlay = document.createElement("div");
   overlay.id = "radinPollDialog";
   overlay.style.cssText = "position:fixed;inset:0;z-index:10020;background:#0009;display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto";
   overlay.innerHTML = `<section dir="rtl" style="background:#fff;color:#252525;border-radius:18px;padding:20px;width:min(680px,100%);max-height:90vh;overflow:auto">
     <header style="display:flex;justify-content:space-between;align-items:center;gap:12px">
       <h2 style="margin:0">نظرسنجی‌های رادین 📊</h2>
       <button type="button" data-poll-close style="border:0;background:#f2eee8;border-radius:10px;padding:8px 13px">بستن ✕</button>
     </header>
     <p>نظر تو برای بهتر شدن رادین مهم است؛ شرکت در نظرسنجی‌ها برای همه آزاد است.</p>
     <div data-poll-list>در حال دریافت نظرسنجی‌ها…</div>
   </section>`;
   document.body.appendChild(overlay);
   const close = () => overlay.remove();
   overlay.querySelector("[data-poll-close]").addEventListener("click", close);
   overlay.addEventListener("click", e => { if (e.target === overlay) close(); });

   const token = window.RadinCustomerAuth?.getToken?.();
   const headers = token ? { Authorization: "Bearer " + token } : {};
   const list = overlay.querySelector("[data-poll-list]");
   const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
     ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
   const fa = value => Number(value || 0).toLocaleString("fa-IR");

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
         ${poll.endsAt ? `<small>پایان نظرسنجی: ${new Date(poll.endsAt).toLocaleDateString("fa-IR")}</small>` : ""}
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
  loadContent();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, {once:true});
} else {
  init();
}
})();

(() => {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const config = window.RADIN_CONFIG || {};
  const base = String(config.API_BASE_URL || "").replace(/\/+$/,"");
  const token = () => window.RadinCustomerAuth?.getToken?.();

  async function request(path, options={}) {
    const headers = {"Content-Type":"application/json",...(options.headers||{})};
    if (token()) headers.Authorization = "Bearer " + token();
    const response = await fetch(base + path,{...options,headers});
    const data = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(data.message || "ارتباط با سرور برقرار نشد.");
    return data;
  }

  function showModal(title, html) {
    document.getElementById("radinContestModal")?.remove();
    const previouslyFocused = document.activeElement;
    const modal = document.createElement("div");
    modal.id = "radinContestModal";
    modal.innerHTML = `<section class="radin-contest-dialog" role="dialog" aria-modal="true" aria-labelledby="radinContestTitle">
      <div class="radin-contest-head"><h3 id="radinContestTitle">${esc(title)}</h3><button type="button" data-close aria-label="بستن">✕</button></div>
      <div class="radin-contest-body">${html}</div></section>`;
    const close = () => {
      modal.remove();
      if (previouslyFocused && typeof previouslyFocused.focus === "function") previouslyFocused.focus();
    };
    modal.addEventListener("click", e => {
      if (e.target === modal || e.target.closest("[data-close]")) close();
    });
    modal.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab") return;
      const focusable = [...modal.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
      if (!focusable.length) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    document.body.appendChild(modal);
    modal.querySelector("[data-close]")?.focus();
  }

  async function openContests() {
    showModal("🎉 مسابقه‌ها و چالش‌های رادین",'<div class="radin-contest-intro">✨ آماده‌ای دانسته‌هات رو امتحان کنی؟ شرکت کن، یاد بگیر و برای رقابت‌های بعدی آماده شو.</div><p>در حال دریافت مسابقه‌ها...</p>');
    const host = document.querySelector("#radinContestModal .radin-contest-body");
    try {
      const result = await request("/customer/club/contests");
      let practiceNotice = "";
      if (!result.items?.length) {
        result.items = [
          {id:"practice-1",title:"چالش شارژ ایمن",description:"یک پرسش کوتاه درباره انتخاب شارژر",question:"برای انتخاب شارژر مناسب کدام معیار مهم‌تر است؟",options:["فقط عدد وات بالاتر","سازگاری با گوشی و کیفیت ساخت","فقط ظاهر شارژر"],correct:1,explanation:"شارژر باید با توان قابل پشتیبانی گوشی سازگار و از کیفیت ساخت و حفاظت مناسب برخوردار باشد.",localOnly:true,emoji:"🔌"},
          {id:"practice-2",title:"راز باتری سالم",description:"مراقبت بهتر از باتری در استفاده روزمره",question:"کدام کار به سلامت باتری کمک می‌کند؟",options:["قرار دادن گوشی زیر آفتاب","استفاده از شارژر و کابل سالم و سازگار","استفاده هنگام داغی شدید"],correct:1,explanation:"گرمای زیاد به باتری فشار می‌آورد؛ شارژر سالم و دوری از گرمای شدید انتخاب بهتری است.",localOnly:true,emoji:"🔋"},
          {id:"practice-3",title:"انتخاب هندزفری",description:"یک انتخاب هوشمندانه برای استفاده روزانه",question:"برای تماس‌های روزانه کدام ویژگی اهمیت ویژه دارد؟",options:["کیفیت میکروفون و راحتی","فقط رنگ بدنه","بلندی صدای تبلیغاتی"],correct:0,explanation:"کیفیت میکروفون و راحتی استفاده، تجربه تماس روزانه را بهتر می‌کند.",localOnly:true,emoji:"🎧"}
        ];
        practiceNotice = '<p class="club-contest-local-note">این پرسش‌های تمرینی فقط برای یادگیری‌اند و امتیاز یا جایزه‌ای ثبت نمی‌کنند.</p>';
      }
      host.innerHTML = practiceNotice + '<div class="radin-contest-grid">' + result.items.map((item,index) => `
        <article class="radin-contest-card">
          <span class="contest-tag">${item.localOnly ? "تمرین دوستانه" : "مسابقه فعال"} · ${item.emoji || ["🎯","🎁","⚡","🏆"][index%4]}</span>
          <h4>${esc(item.title)}</h4><p>${esc(item.description || "")}</p>
          <strong>${esc(item.question)}</strong>
          <p class="muted">👥 شرکت‌کنندگان: ${Number(item._count?.submissions || 0).toLocaleString("fa-IR")}</p>
          <div class="radin-contest-options">${(item.options || []).map((option,i) => `
            <label><input type="radio" name="contest-${esc(item.id)}" value="${i}"><span>${esc(option)}</span></label>`).join("")}</div>
          <button type="button" data-answer="${esc(item.id)}">ثبت پاسخ من ✨</button>
          <p class="radin-contest-result" data-result="${esc(item.id)}" aria-live="polite"></p>
        </article>`).join("") + "</div>";

      result.items.forEach(item => {
        const itemId = String(item.id);
        const button = [...host.querySelectorAll("[data-answer]")].find(node => node.dataset.answer === itemId);
        button?.addEventListener("click", async event => {
          const output = [...host.querySelectorAll("[data-result]")].find(node => node.dataset.result === itemId);
          const selected = [...host.querySelectorAll('input[type="radio"]:checked')].find(input => input.name === "contest-" + itemId);
          if (!output) return;
          if (!selected) { output.textContent = "اول یکی از گزینه‌ها رو انتخاب کن 🙂"; return; }
          const button = event.currentTarget;
          button.disabled = true;
          if (item.localOnly) {
            output.textContent = (Number(selected.value) === Number(item.correct) ? "🎉 آفرین! پاسخ درست بود. " : "🌱 این بار پاسخ درست نبود؛ تجربه بعدی بهتر می‌شه. ") + item.explanation;
            host.querySelectorAll(`input[name="contest-${item.id}"]`).forEach(input=>input.disabled=true);
            button.textContent = "پاسخ بررسی شد ✓";
            return;
          }
          if (!token()) {
            output.textContent = "برای ثبت پاسخ مسابقه رسمی ابتدا وارد حساب کاربری‌ات شو.";
            button.disabled = false;
            return;
          }
          try {
            const answer = await request(`/customer/club/contests/${item.id}/answer`,{
              method:"POST",body:JSON.stringify({answerIndex:Number(selected.value)})
            });
            output.textContent = answer.message;
            host.querySelectorAll(`input[name="contest-${item.id}"]`).forEach(input=>input.disabled=true);
          } catch(error) {
            output.textContent = error.message;
            button.disabled = false;
          }
        });
      });
    } catch(error) { host.textContent = error.message; }
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || !button.textContent.includes("مسابقه و سؤال")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openContests();
  }, true);
})();

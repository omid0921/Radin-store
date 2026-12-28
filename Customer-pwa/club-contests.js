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
    const modal = document.createElement("div");
    modal.id = "radinContestModal";
    modal.style.cssText = "position:fixed;inset:0;z-index:10020;background:#0009;display:grid;place-items:center;padding:16px";
    modal.innerHTML = `<section role="dialog" aria-modal="true" style="background:#fff;color:#222;border-radius:18px;padding:20px;width:min(620px,100%);max-height:88vh;overflow:auto">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h3>${esc(title)}</h3><button type="button" data-close aria-label="بستن">✕</button></div>
      <div>${html}</div></section>`;
    modal.addEventListener("click", e => {
      if (e.target === modal || e.target.closest("[data-close]")) modal.remove();
    });
    document.body.appendChild(modal);
  }

  async function openContests() {
    showModal("مسابقات و چالش‌های رادین","<p>در حال دریافت مسابقات...</p>");
    const host = document.querySelector("#radinContestModal section > div:last-child");
    try {
      const result = await request("/customer/club/contests");
      let practiceNotice = "";
      if (!result.items?.length) {
        result.items = [
          {id:"practice-1",title:"چالش شارژ ایمن",description:"یک پرسش کوتاه درباره انتخاب شارژر",question:"برای انتخاب شارژر مناسب کدام معیار مهم‌تر است؟",options:["فقط عدد وات بالاتر","سازگاری با گوشی و کیفیت ساخت","فقط ظاهر شارژر"],correct:1,explanation:"شارژر باید با توان قابل پشتیبانی گوشی سازگار و از کیفیت ساخت و حفاظت مناسب برخوردار باشد.",localOnly:true},
          {id:"practice-2",title:"دانستنی باتری",description:"مراقبت بهتر از باتری در استفاده روزمره",question:"کدام کار به سلامت باتری کمک می‌کند؟",options:["قرار دادن گوشی زیر آفتاب","استفاده از شارژر و کابل سالم و سازگار","استفاده هنگام داغی شدید"],correct:1,explanation:"گرمای زیاد به باتری فشار می‌آورد؛ شارژر سالم و دوری از گرمای شدید انتخاب بهتری است.",localOnly:true},
          {id:"practice-3",title:"انتخاب هندزفری",description:"نکته‌ای درباره خرید هندزفری",question:"برای تماس‌های روزانه کدام ویژگی اهمیت ویژه دارد؟",options:["کیفیت میکروفون و راحتی","فقط رنگ بدنه","بلندی صدای تبلیغاتی"],correct:0,explanation:"کیفیت میکروفون و راحتی استفاده، تجربه تماس روزانه را بهتر می‌کند.",localOnly:true}
        ];
        practiceNotice = '<p class="club-contest-local-note">فعلاً مسابقه رسمی فعالی ثبت نشده؛ این پرسش‌های تمرینی برای یادگیری آماده‌اند و امتیاز یا جایزه‌ای ثبت نمی‌کنند.</p>';
      }
      host.innerHTML = practiceNotice + result.items.map(item => `
        <article style="border:1px solid #eee;border-radius:14px;padding:14px;margin:12px 0">
          <h4>${esc(item.title)}</h4><p>${esc(item.description || "")}</p>
          <strong>${esc(item.question)}</strong>
          <p class="muted">شرکت‌کنندگان: ${Number(item._count?.submissions || 0)}</p>
          <div>${(item.options || []).map((option,i) => `
            <label style="display:block;padding:9px;margin:7px 0;border:1px solid #eee;border-radius:9px">
              <input type="radio" name="contest-${esc(item.id)}" value="${i}"> ${esc(option)}
            </label>`).join("")}</div>
          <button class="btn" type="button" data-answer="${esc(item.id)}">ثبت پاسخ</button>
          <p data-result="${esc(item.id)}" aria-live="polite"></p>
        </article>`).join("");

      result.items.forEach(item => {
        host.querySelector(`[data-answer="${item.id}"]`)?.addEventListener("click", async event => {
          const output = host.querySelector(`[data-result="${item.id}"]`);
          const selected = host.querySelector(`input[name="contest-${item.id}"]:checked`);
          if (!selected) { output.textContent = "لطفاً یک گزینه انتخاب کن."; return; }
          const button = event.currentTarget;
          button.disabled = true;
          if (item.localOnly) {
            output.textContent = (Number(selected.value) === Number(item.correct) ? "آفرین! پاسخ درست بود. " : "این بار پاسخ درست نبود. ") + item.explanation;
            host.querySelectorAll(`input[name="contest-${item.id}"]`).forEach(input=>input.disabled=true);
            button.textContent = "پاسخ بررسی شد";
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
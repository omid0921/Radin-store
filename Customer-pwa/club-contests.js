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
      if (!result.items?.length) {
        host.innerHTML = '<p>فعلاً مسابقه فعالی نداریم. به‌زودی با چالش‌های تازه برمی‌گردیم!</p>';
        return;
      }
      host.innerHTML = result.items.map(item => `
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
          if (!token()) {
            output.textContent = "برای شرکت در مسابقه ابتدا وارد حساب کاربری‌ات شو.";
            return;
          }
          const selected = host.querySelector(`input[name="contest-${item.id}"]:checked`);
          if (!selected) { output.textContent = "لطفاً یک گزینه انتخاب کن."; return; }
          const button = event.currentTarget;
          button.disabled = true;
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
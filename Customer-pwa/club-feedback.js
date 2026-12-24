(() => {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const base = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
  const token = () => window.RadinCustomerAuth?.getToken?.();
  async function api(path, options={}) {
    const headers={"Content-Type":"application/json"};
    if(token()) headers.Authorization="Bearer "+token();
    const response=await fetch(base+path,{...options,headers});
    const data=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.message||"ارتباط با سرور برقرار نشد.");
    return data;
  }
  function open() {
    document.getElementById("radinFeedbackModal")?.remove();
    const modal=document.createElement("div");
    modal.id="radinFeedbackModal";
    modal.style.cssText="position:fixed;inset:0;z-index:10030;background:#17120dcc;display:grid;place-items:center;padding:12px";
    modal.innerHTML=`
      <section role="dialog" aria-modal="true" aria-labelledby="radinFeedbackTitle" style="background:#fffaf3;color:#29231d;border:1px solid #ead8bd;border-radius:20px;padding:18px;width:min(720px,100%);max-height:92vh;overflow:auto;box-shadow:0 18px 55px #0004">
        <header style="display:flex;justify-content:space-between;align-items:center;gap:12px">
          <div><small style="color:#a76b32;font-weight:800">RADIN · CUSTOMER VOICE</small><h2 id="radinFeedbackTitle" style="margin:5px 0">صدای تو برای رادین مهم است 💬</h2></div>
          <button type="button" data-close aria-label="بستن">✕</button>
        </header>
        <p style="line-height:1.9;color:#6d6256">پیشنهاد، انتقاد، سؤال یا مشکلت را مستقیم برای رادین ثبت کن. پیام خصوصی فقط برای مدیریت قابل مشاهده است؛ انتشار عمومی فقط با اجازه تو و تأیید مدیریت انجام می‌شود.</p>
        <form id="rfForm">
          <label for="rfCategory">موضوع پیام</label>
          <select id="rfCategory" style="width:100%;padding:10px;border:1px solid #e4d7c7;border-radius:10px">
            <option value="SUGGESTION">پیشنهاد</option><option value="IDEA">ایده جدید</option><option value="COMPLAINT">انتقاد یا شکایت</option><option value="QUESTION">سؤال و درخواست راهنمایی</option><option value="OTHER">سایر موضوعات</option>
          </select>
          <label for="rfTitle">عنوان</label><input id="rfTitle" required minlength="3" maxlength="160" style="width:100%;padding:10px;border:1px solid #e4d7c7;border-radius:10px">
          <label for="rfBody">متن پیام</label><textarea id="rfBody" required minlength="10" maxlength="5000" rows="5" style="width:100%;padding:10px;border:1px solid #e4d7c7;border-radius:10px"></textarea>
          <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input id="rfPublic" type="checkbox"> اجازه می‌دهم پس از بررسی مدیریت، پیام و پاسخ آن در باشگاه نمایش داده شود.</label>
          <button type="submit" style="border:0;border-radius:11px;padding:11px 18px;background:#d9792b;color:white;font-weight:800">ارسال پیام برای رادین</button><p id="rfMessage" aria-live="polite"></p>
        </form>
        <hr style="border:0;border-top:1px solid #eadfce;margin:18px 0">
        <h4>پیام‌های عمومی پاسخ‌داده‌شده</h4><div id="rfPublicList">در حال دریافت...</div>
        <hr style="border:0;border-top:1px solid #eadfce;margin:18px 0">
        <h4>پیگیری پیام‌های من</h4><button id="rfMineLoad" type="button" style="border:1px solid #ddc8ae;border-radius:10px;padding:9px 13px;background:white">نمایش پیام‌ها و پاسخ‌های رادین</button><div id="rfMine"></div>
      </section>`;
    modal.addEventListener("click",event=>{if(event.target===modal||event.target.closest("[data-close]"))modal.remove();});
    document.body.appendChild(modal);
    const el=id=>modal.querySelector("#"+id);
    api("/customer/club/feedback/public").then(data=>{
      el("rfPublicList").innerHTML=data.items?.length?data.items.map(item=>`<article style="border-bottom:1px solid #eee;padding:10px 0"><strong>${esc(item.title)}</strong><p style="white-space:pre-wrap">${esc(item.body)}</p><b>پاسخ رادین:</b><p style="white-space:pre-wrap">${esc(item.adminReply||"")}</p></article>`).join(""):"هنوز پیام عمومی منتشر نشده است.";
    }).catch(error=>{el("rfPublicList").textContent=error.message;});
    el("rfForm").addEventListener("submit",async event=>{
      event.preventDefault();
      if(!token()){el("rfMessage").textContent="برای ارسال و پیگیری پیام ابتدا وارد حساب کاربری شو.";return;}
      try{
        const data=await api("/customer/club/feedback",{method:"POST",body:JSON.stringify({category:el("rfCategory").value,title:el("rfTitle").value.trim(),body:el("rfBody").value.trim(),wantsPublic:el("rfPublic").checked})});
        el("rfMessage").textContent=(data.message||"پیام ثبت شد.")+" از بخش پیگیری پیام‌های من می‌توانی پاسخ رادین را ببینی.";
        el("rfForm").reset();
      }catch(error){el("rfMessage").textContent=error.message;}
    });
    el("rfMineLoad").addEventListener("click",async()=>{
      if(!token()){el("rfMine").textContent="برای پیگیری پیام‌ها وارد حساب کاربری شو.";return;}
      try{
        const data=await api("/customer/club/feedback/mine");
        const labels={NEW:"جدید",IN_REVIEW:"در حال بررسی",ANSWERED:"پاسخ داده‌شده",CLOSED:"بسته‌شده"};
        el("rfMine").innerHTML=data.items?.length?data.items.map(item=>`<article style="padding:10px 0;border-bottom:1px solid #eee"><strong>${esc(item.title)}</strong><p>وضعیت: ${labels[item.status]||esc(item.status)}</p><p style="white-space:pre-wrap">${esc(item.body)}</p>${item.adminReply?`<p><b>پاسخ رادین:</b> ${esc(item.adminReply)}</p>`:""}</article>`).join(""):"هنوز پیامی ارسال نکرده‌ای.";
      }catch(error){el("rfMine").textContent=error.message;}
    });
  }
  document.addEventListener("click",event=>{
    const button=event.target.closest("button");
    if(!button)return;
    if(!button.hasAttribute("data-radin-assistant-open")&&!button.textContent.includes("پیشنهاد به رادین")&&!button.textContent.includes("صدای مشتری")&&!button.textContent.includes("ثبت پیشنهاد یا پیگیری"))return;
    event.preventDefault();event.stopImmediatePropagation();open();
  },true);
})();
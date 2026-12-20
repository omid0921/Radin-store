(() => {
  "use strict";
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const base=String(window.RADIN_CONFIG?.API_BASE_URL||"").replace(/\/+$/,"");
  const token=()=>window.RadinCustomerAuth?.getToken?.();
  async function api(path,options={}){
    const headers={"Content-Type":"application/json"};
    if(token())headers.Authorization="Bearer "+token();
    const r=await fetch(base+path,{...options,headers});
    const d=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(d.message||"ارتباط با سرور برقرار نشد.");
    return d;
  }
  function open(){
    document.getElementById("radinFeedbackModal")?.remove();
    const m=document.createElement("div");
    m.id="radinFeedbackModal";
    m.style.cssText="position:fixed;inset:0;z-index:10030;background:#0009;display:grid;place-items:center;padding:15px";
    m.innerHTML=`<section role="dialog" aria-modal="true" style="background:white;color:#222;border-radius:18px;padding:20px;width:min(620px,100%);max-height:88vh;overflow:auto">
      <div style="display:flex;justify-content:space-between"><h3>رادین گوش می‌دهد 💬</h3><button data-close>✕</button></div>
      <p>پیشنهاد، انتقاد، شکایت یا ایده‌ات را با ما در میان بگذار. پیام خصوصی فقط برای مدیریت قابل مشاهده است.</p>
      <form id="rfForm">
        <label>موضوع</label><select id="rfCategory"><option value="SUGGESTION">پیشنهاد</option><option value="IDEA">ایده جدید</option><option value="COMPLAINT">شکایت</option><option value="QUESTION">سؤال</option><option value="OTHER">سایر</option></select>
        <label>عنوان</label><input id="rfTitle" required minlength="3" maxlength="160">
        <label>متن پیام</label><textarea id="rfBody" required minlength="10" maxlength="5000" rows="5"></textarea>
        <label><input id="rfPublic" type="checkbox"> اجازه می‌دهم پس از بررسی مدیریت، پیام و پاسخ آن در باشگاه نمایش داده شود.</label>
        <button class="btn" type="submit">ارسال پیام</button><p id="rfMessage" aria-live="polite"></p>
      </form>
      <hr><h4>پیام‌های عمومی پاسخ‌داده‌شده</h4><div id="rfPublicList">در حال دریافت...</div>
      <hr><h4>پیام‌های من</h4><button class="btn alt" id="rfMineLoad" type="button">نمایش پیگیری پیام‌های من</button><div id="rfMine"></div>
    </section>`;
    m.addEventListener("click",e=>{if(e.target===m||e.target.closest("[data-close]"))m.remove();});
    document.body.appendChild(m);
    const el=id=>m.querySelector("#"+id);
    api("/customer/club/feedback/public").then(d=>{
      el("rfPublicList").innerHTML=d.items.length?d.items.map(x=>`<article style="border-bottom:1px solid #eee;padding:10px 0"><strong>${esc(x.title)}</strong><p style="white-space:pre-wrap">${esc(x.body)}</p><b>پاسخ رادین:</b><p style="white-space:pre-wrap">${esc(x.adminReply||"")}</p></article>`).join(""):"هنوز پیام عمومی منتشر نشده است.";
    }).catch(e=>el("rfPublicList").textContent=e.message);
    el("rfForm").addEventListener("submit",async e=>{
      e.preventDefault();
      if(!token()){el("rfMessage").textContent="برای ارسال پیام ابتدا وارد حساب کاربری شو.";return;}
      try{
        const d=await api("/customer/club/feedback",{method:"POST",body:JSON.stringify({
          category:el("rfCategory").value,title:el("rfTitle").value.trim(),
          body:el("rfBody").value.trim(),wantsPublic:el("rfPublic").checked
        })});
        el("rfMessage").textContent=d.message;
        el("rfForm").reset();
      }catch(err){el("rfMessage").textContent=err.message;}
    });
    el("rfMineLoad").onclick=async()=>{
      if(!token()){el("rfMine").textContent="برای پیگیری پیام‌ها وارد حساب کاربری شو.";return;}
      try{
        const d=await api("/customer/club/feedback/mine");
        const labels={NEW:"جدید",IN_REVIEW:"در حال بررسی",ANSWERED:"پاسخ داده‌شده",CLOSED:"بسته‌شده"};
        el("rfMine").innerHTML=d.items.length?d.items.map(x=>`<article style="padding:10px 0;border-bottom:1px solid #eee"><strong>${esc(x.title)}</strong><p>وضعیت: ${labels[x.status]||x.status}</p>${x.adminReply?`<p><b>پاسخ رادین:</b> ${esc(x.adminReply)}</p>`:""}</article>`).join(""):"هنوز پیامی ارسال نکرده‌ای.";
      }catch(err){el("rfMine").textContent=err.message;}
    };
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(!b||!b.textContent.includes("پیشنهاد به رادین"))return;
    e.preventDefault();e.stopImmediatePropagation();open();
  },true);
})();
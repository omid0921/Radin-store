
const API = (window.RADIN_CONFIG?.API_BASE_URL || "/api").replace(/\/+$/, "");
let token = "";
let currentStaff = null;
let categories = [];
const app = document.getElementById("app");
function normalizeSearchText(value){
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[يى]/g,"ی")
    .replace(/ك/g,"ک")
    .replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\u200c\u200f\u202a-\u202e]/g,"")
    .replace(/\s+/g," ")
    .trim()
    .toLowerCase();
}


function loginPage(){
 app.innerHTML=`<section class="login-screen">
 <div class="login-visual" role="img" aria-label="هویت بصری طلایی فروشگاه رادین"></div>
 <div class="login-panel">
 <div class="login-security-mark" aria-hidden="true">✦</div>
 <h2>ورود به پنل مدیریت</h2>
 <p class="login-hint">برای دسترسی امن، اطلاعات ورود خود را وارد کنید.</p>
 <label class="field">شماره موبایل<input id="mobile" type="tel" autocomplete="username"></label>
 <label class="field">رمز عبور<input id="password" type="password" autocomplete="current-password"></label>
 <button class="btn" id="loginBtn">ورود به پنل</button>
 <div id="message" class="message"></div>
 </div>
 </section>`;
 const hero=document.querySelector(".login-visual");
 fetch("./admin/assets/radin-admin-login-hero.webp.b64",{cache:"force-cache"})
  .then(response=>{if(!response.ok)throw new Error("hero asset unavailable");return response.text()})
  .then(encoded=>{
   const binary=atob(encoded.trim());
   const bytes=new Uint8Array(binary.length);
   for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
   const imageUrl=URL.createObjectURL(new Blob([bytes],{type:"image/webp"}));
   hero.style.backgroundImage='url("'+imageUrl+'")';
  }).catch(()=>{});
 document.getElementById("loginBtn").onclick=login;
 document.getElementById("password").addEventListener("keydown",e=>{if(e.key==="Enter")login()});
}
async function login(){
 const mobile=document.getElementById("mobile").value.trim();
 const password=document.getElementById("password").value;
 const msg=document.getElementById("message");
 const btn=document.getElementById("loginBtn");
 if(!mobile||!password){msg.textContent="شماره موبایل و رمز عبور را وارد کنید.";return}
 btn.disabled=true;msg.textContent="در حال بررسی...";
 try{
  const r=await fetch(API+"/auth/login",{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({mobile,password})
  });
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(d.message||"ورود ناموفق بود.");
  token=d.token;
  currentStaff=d.staff||null;
  await dashboard();
 }catch(e){
  msg.textContent=e.message||"ارتباط با سرور برقرار نشد.";
 }finally{btn.disabled=false}
}

async function api(path,options={}){
 const method=String(options.method||"GET").toUpperCase();
 const retryable=method==="GET";
 const maxAttempts=retryable?4:1;
 let lastError;
 for(let attempt=0;attempt<maxAttempts;attempt++){
  const controller=retryable?new AbortController():null;
  const timeout=controller?setTimeout(()=>controller.abort(),25000):null;
  try{
   const r=await fetch(API+path,{
    ...options,
    ...(controller?{signal:controller.signal}:{}),
    headers:{
     "Content-Type":"application/json",
     Authorization:"Bearer "+token,
     ...options.headers
    }
   });
   const d=await r.json().catch(()=>({}));
   if(!r.ok){
    const error=new Error(d.message||(r.status===401?"نشست شما منقضی شده است؛ دوباره وارد شوید.":"خطا در دریافت اطلاعات"));
    error.status=r.status;
    if(!(retryable&&[502,503,504].includes(r.status)&&attempt<maxAttempts-1))throw error;
    lastError=error;
   }else{
    return d;
   }
  }catch(error){
   lastError=error;
   const retryableFailure=retryable&&(!error.status||[502,503,504].includes(error.status));
   if(!retryableFailure||attempt===maxAttempts-1){
    if(error.name==="AbortError")throw new Error("سرور هنوز در حال راه‌اندازی است یا پاسخ آن بیش از ۲۵ ثانیه طول کشیده؛ دوباره تلاش کنید.");
    if(!error.status)throw new Error("ارتباط با سرور برقرار نشد. اینترنت یا وضعیت سرور را بررسی کنید.");
    throw error;
   }
  }finally{
   if(timeout)clearTimeout(timeout);
  }
  await new Promise(resolve=>setTimeout(resolve,[2000,4000,8000][attempt]||8000));
 }
 throw lastError||new Error("دریافت اطلاعات ناموفق بود.");
}

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));
const money=n=>new Intl.NumberFormat("fa-IR").format(Number(n||0))+" تومان";
const quantity=n=>new Intl.NumberFormat("fa-IR").format(Number(n||0));

function adminIcon(name){
 const paths={
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  store:'<path d="M3 10h18l-2-7H5l-2 7z"/><path d="M4 10v11h16V10M9 21v-7h6v7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
  categories:'<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  returns:'<path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 0 14h-2"/>',
  pos:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h2m4 0h2M8 15h2m4 0h2M8 19h8"/>',
  baskets:'<path d="M3 9h18l-2 12H5L3 9z"/><path d="m8 9 4-6 4 6M8 13v4m4-4v4m4-4v4"/>',
  pricing:'<path d="M19 5 5 19"/><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/>',
  products:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M3 11h18M8 7V4h8v3"/>',
  variants:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  stock:'<path d="M3 21V8l9-5 9 5v13z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  alert:'<path d="M12 3 2.8 20h18.4L12 3z"/><path d="M12 9v5m0 3h.01"/>',
  orders:'<path d="M3 3h2l2.2 12.5a2 2 0 0 0 2 1.5h8.6a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>',
  preparing:'<path d="m3 7 9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  warehouse:'<path d="M3 21V8l9-5 9 5v13H3z"/><path d="M8 21v-7h8v7M3 9l9 5 9-5"/>',
  inventoryCount:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-6 8 2 2 4-4"/>',
  movement:'<path d="M7 7h14l-4-4m4 4-4 4M17 17H3l4 4m-4-4 4-4"/>',
  inventoryValue:'<path d="m3 7 9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>',
  cheque:'<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5m-10 5h6m-6 4h6"/>',
  wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m-5 5h2"/>',
  finance:'<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-7"/>',
  ledger:'<path d="M5 3h14v18H5z"/><path d="M9 3v18m4-13h3m-3 4h3m-3 4h3"/>',
  statements:'<path d="M5 3h14v18H5z"/><path d="M8 16v-3m4 3V8m4 8v-5"/>',
  receivables:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1m2-9h5m-2-2 2 2-2 2"/>',
  customers:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1m2-11h4m-2-2v4"/>',
  wholesale:'<path d="m3 12 5-5 4 2 4-2 5 5-8 8-10-8z"/><path d="m8 7 4 4 4-4"/>',
  club:'<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
  automation:'<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4m-4 6h.01M16 13h.01M9 17h6"/>',
  news:'<path d="M4 4h15v16H4z"/><path d="M8 8h7m-7 4h7m-7 4h4m11-9v11"/>',
  referral:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1m4-12v6m-3-3h6"/>',
  polls:'<path d="M12 3v9h9A9 9 0 1 1 12 3z"/><path d="M16 3.5A8 8 0 0 1 20.5 8H16z"/>',
  trophy:'<path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4"/>',
  feedback:'<path d="M4 5h16v12H9l-5 4z"/><path d="M8 9h8m-8 4h5"/>',
  reviews:'<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3z"/>',
  gift:'<rect x="3" y="9" width="18" height="12" rx="2"/><path d="M12 9v12M2 6h20v3H2zM12 6c-5 0-5-5-2-5 2 0 2 5 2 5zm0 0c5 0 5-5 2-5-2 0-2 5-2 5z"/>',
  barcode:'<path d="M4 4v16M7 4v16M10 4v16m4-16v16m3-16v16m3-16v16"/>',
  label:'<path d="m3 12 9-9h8v8l-9 9-8-8z"/><circle cx="16" cy="7" r="1"/>',
  scan:'<path d="M4 8V4h4m8 0h4v4M4 16v4h4m8 0h4v-4M3 12h18"/>',
  warranty:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"/><path d="m8 12 3 3 5-6"/>',
  service:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>'
 };
 return '<svg class="admin-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||'')+'</svg>';
}



const RADIN_FX_CURRENCIES=[
 {id:"usd",code:"USD",name:"دلار آمریکا"},
 {id:"cny",code:"CNY",name:"یوان چین"},
 {id:"aed",code:"AED",name:"درهم امارات"},
 {id:"eur",code:"EUR",name:"یورو"},
 {id:"try",code:"TRY",name:"لیر ترکیه"},
 {id:"jpy",code:"JPY",name:"ین ژاپن"}
];
let radinFxRateMap={};
let radinFxRefreshTimer=null;
const radinFxNumber=value=>new Intl.NumberFormat("fa-IR",{maximumFractionDigits:2}).format(Number(value||0));
function renderRadinFxMarket(items,updatedAt,stale=false,notice=""){
 const host=document.getElementById("radinFxRates"),status=document.getElementById("radinFxStatus");
 if(!host||!status)return;
 const byId=new Map((items||[]).map(item=>[item.id,item]));
 radinFxRateMap={};
 host.innerHTML=RADIN_FX_CURRENCIES.map(currency=>{
  const item=byId.get(currency.id);
  const valid=item&&item.unit==="IRT"&&Number.isFinite(Number(item.price))&&Number(item.price)>0;
  if(valid)radinFxRateMap[currency.id]=Number(item.price);
  const change=valid&&item.change_pct!==null&&Number.isFinite(Number(item.change_pct))?Number(item.change_pct):null;
  const changeText=change===null?"تغییر روزانه نامشخص":change>0?"▲ "+radinFxNumber(change)+"٪":change<0?"▼ "+radinFxNumber(Math.abs(change))+"٪":"بدون تغییر";
  const changeClass=change>0?"up":change<0?"down":"flat",itemStale=stale||item?.stale===true;
  return '<article class="radin-fx-rate '+(itemStale?"is-stale":"")+'"><div class="radin-fx-rate-top"><strong>'+currency.name+'</strong><span>'+currency.code+'</span></div><b>'+(valid?radinFxNumber(item.price):"—")+'</b><small>تومان</small><span class="radin-fx-change '+changeClass+'">'+(valid?changeText:"نرخ در دسترس نیست")+'</span>'+(itemStale?'<em>قدیمی؛ برای معامله بررسی شود</em>':"")+'</article>';
 }).join("");
 const time=updatedAt?new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(String(updatedAt))?updatedAt:String(updatedAt)+"Z"):null;
 const timeText=time&&!Number.isNaN(time.getTime())?time.toLocaleString("fa-IR",{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Tehran"}):"زمان نامشخص";
 status.innerHTML='<span class="'+(stale?"is-warning":"is-live")+'">'+(stale?"آخرین داده ذخیره‌شده":"آخرین دریافت از بازار آزاد تهران")+'</span><span>به‌روزرسانی داده: '+esc(timeText)+'</span>'+(notice?'<span class="radin-fx-notice">'+esc(notice)+'</span>':"");
 const rateInput=document.getElementById("radinImportRate"),currencySelect=document.getElementById("radinImportCurrency");
 if(rateInput&&currencySelect&&radinFxRateMap[currencySelect.value]&&!rateInput.dataset.userEdited){rateInput.value=String(radinFxRateMap[currencySelect.value]);updateRadinImportEstimate();}
}
async function loadRadinFxRates(silent=false){
 const status=document.getElementById("radinFxStatus"),button=document.getElementById("radinFxRefresh");
 if(!status)return;
 if(button)button.disabled=true;
 if(!silent)status.textContent="در حال دریافت نرخ‌های بازار...";
 try{
  const response=await fetch("https://nerkhara.com/api/v1/latest.json",{cache:"no-store",headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("پاسخ منبع نرخ ارز دریافت نشد.");
  const data=await response.json();
  if(!Array.isArray(data.items))throw new Error("ساختار اطلاعات نرخ ارز معتبر نیست.");
  const items=data.items.filter(item=>RADIN_FX_CURRENCIES.some(currency=>currency.id===item.id));
  if(!items.length)throw new Error("نرخ ارزهای موردنیاز در پاسخ منبع پیدا نشد.");
  const updatedAt=data.generated_utc||items.find(item=>item.updated_utc)?.updated_utc||null;
  try{localStorage.setItem("radin-admin-fx-cache-v1",JSON.stringify({items,updatedAt,savedAt:new Date().toISOString()}));}catch{}
  renderRadinFxMarket(items,updatedAt,false);
 }catch(error){
  let cached=null;try{cached=JSON.parse(localStorage.getItem("radin-admin-fx-cache-v1")||"null");}catch{}
  if(cached?.items?.length)renderRadinFxMarket(cached.items,cached.updatedAt,true,"اتصال زنده برقرار نشد؛ نرخ ذخیره‌شده فقط برای برآورد است.");
  else{
   const host=document.getElementById("radinFxRates");
   if(host)host.innerHTML='<div class="radin-fx-empty">دریافت نرخ زنده ممکن نشد. پس از بررسی اینترنت، دوباره تلاش کن.</div>';
   status.innerHTML='<span class="is-warning">منبع نرخ در دسترس نیست؛ هیچ قیمت ساختگی نمایش داده نمی‌شود.</span>';
  }
 }finally{if(button)button.disabled=false;}
}
function updateRadinImportEstimate(){
 const read=id=>Number(document.getElementById(id)?.value||0);
 const amount=read("radinImportAmount"),rate=read("radinImportRate"),count=read("radinImportCount");
 const shipping=read("radinImportShipping"),customs=read("radinImportCustoms"),other=read("radinImportOther");
 const valid=[amount,rate,count,shipping,customs,other].every(value=>Number.isFinite(value)&&value>=0)&&Number.isInteger(count);
 const base=amount*rate,extras=shipping+customs+other,total=base+extras,perUnit=count>0?total/count:0;
 const result=document.getElementById("radinImportResult");
 if(!result)return;
 if(!valid){result.innerHTML='<p class="is-warning">مقادیر باید عددی و صفر یا بیشتر باشند.</p>';return;}
 const format=value=>new Intl.NumberFormat("fa-IR",{maximumFractionDigits:0}).format(Math.round(value))+" تومان";
 result.innerHTML='<div class="radin-import-result-line"><span>ارزش خرید ارزی به تومان</span><strong>'+format(base)+'</strong></div><div class="radin-import-result-line"><span>هزینه‌های جانبی</span><strong>'+format(extras)+'</strong></div><div class="radin-import-result-total"><span>بهای کل برآوردی</span><strong>'+format(total)+'</strong></div><div class="radin-import-unit-cost"><span>بهای تمام‌شده هر واحد</span><b>'+(count>0?format(perUnit):"تعداد کالا را وارد کن")+'</b></div>';
}
function initRadinFxMarket(){
 const refresh=document.getElementById("radinFxRefresh");
 if(refresh)refresh.onclick=()=>loadRadinFxRates();
 const currency=document.getElementById("radinImportCurrency"),rate=document.getElementById("radinImportRate");
 if(currency&&rate){
  currency.onchange=()=>{rate.dataset.userEdited="";if(radinFxRateMap[currency.value])rate.value=String(radinFxRateMap[currency.value]);updateRadinImportEstimate();};
  rate.oninput=()=>{rate.dataset.userEdited="true";updateRadinImportEstimate();};
 }
 ["radinImportAmount","radinImportCount","radinImportShipping","radinImportCustoms","radinImportOther"].forEach(id=>document.getElementById(id)?.addEventListener("input",updateRadinImportEstimate));
 updateRadinImportEstimate();
 if(radinFxRefreshTimer)clearInterval(radinFxRefreshTimer);
 loadRadinFxRates();
 radinFxRefreshTimer=setInterval(()=>{if(document.visibilityState==="visible"&&document.getElementById("radinFxRates"))loadRadinFxRates(true);},10*60*1000);
}

async function analyticsPage(days=7){
 const main=document.getElementById("main");
 if(!main)return;
 main.innerHTML=`<section class="radin-analytics-page">
  <div class="radin-analytics-heading"><div><span class="radin-command-eyebrow">RADIN · CUSTOMER INSIGHTS</span><h2>آمار و رفتار بازدیدکنندگان</h2><p>نمای کلی بازدیدها، مسیرهای محبوب و واکنش مشتریان به محصولات</p></div><div class="radin-analytics-period"><button class="btn alt" data-analytics-days="1">امروز</button><button class="btn alt" data-analytics-days="7">۷ روز</button><button class="btn alt" data-analytics-days="30">۳۰ روز</button><button class="btn alt" data-analytics-days="90">۹۰ روز</button></div></div>
  <div class="radin-analytics-kpis" id="radinAnalyticsKpis"><div class="radin-analytics-loading">در حال دریافت آمار...</div></div>
  <div class="radin-analytics-grid"><section class="panel radin-analytics-panel"><h3>روند بازدید روزانه</h3><div id="radinAnalyticsDaily"></div></section><section class="panel radin-analytics-panel"><h3>محبوب‌ترین صفحه‌ها</h3><div id="radinAnalyticsPages"></div></section><section class="panel radin-analytics-panel"><h3>موقعیت تقریبی بازدیدها</h3><div id="radinAnalyticsPlaces"></div></section><section class="panel radin-analytics-panel"><h3>پربازدیدترین محصولات</h3><div id="radinAnalyticsProducts"></div></section><section class="panel radin-analytics-panel radin-analytics-wide"><h3>بازخورد مشتریان درباره محصولات</h3><div id="radinAnalyticsReactions"></div></section></div>
  <p class="radin-analytics-privacy">حریم خصوصی: شناسه‌های مرورگر به‌صورت هش‌شده نگهداری می‌شوند؛ IP خام ذخیره نمی‌شود. موقعیت جغرافیایی فقط در صورت ارسال داده تقریبی از طرف Cloudflare نمایش داده می‌شود.</p>
 </section>`;
 main.querySelectorAll("[data-analytics-days]").forEach(button=>button.classList.toggle("active",Number(button.dataset.analyticsDays)===days));
 main.querySelectorAll("[data-analytics-days]").forEach(button=>button.onclick=()=>analyticsPage(Number(button.dataset.analyticsDays)));
 try{
  const data=await api("/admin/analytics/overview?days="+days);
  const number=value=>Number(value||0).toLocaleString("fa-IR");
  const rows=(items,render,empty="هنوز داده‌ای ثبت نشده است.")=>items?.length?'<div class="radin-analytics-list">'+items.map(render).join("")+'</div>':'<div class="radin-analytics-empty">'+empty+'</div>';
  document.getElementById("radinAnalyticsKpis").innerHTML=[
   ["بازدید صفحه‌ها",data.views,"◉"],["بازدیدکننده یکتا",data.uniqueVisitors,"♙"],["بازدید محصول",data.productViews?.reduce((n,x)=>n+x.views,0)||0,"▣"],["رأی‌های ثبت‌شده",(data.productReactions||[]).reduce((n,x)=>n+x.likes+x.dislikes,0),"♡"]
  ].map(x=>'<article class="radin-analytics-kpi"><span>'+x[2]+'</span><small>'+x[0]+'</small><strong>'+number(x[1])+'</strong><em>'+(x[0]==='رأی‌های ثبت‌شده'?'مجموع رأی‌های فعال':'در '+number(days)+' روز اخیر')+'</em></article>').join("");
  const daily=data.daily||[],maxDaily=Math.max(1,...daily.map(x=>x.views));
  document.getElementById("radinAnalyticsDaily").innerHTML=rows(daily,(x)=>'<div class="radin-analytics-bar-row"><span>'+new Date(x.date).toLocaleDateString("fa-IR",{month:"short",day:"numeric"})+'</span><div><i style="width:'+Math.max(3,Math.round(x.views/maxDaily*100))+'%"></i></div><b>'+number(x.views)+'</b></div>');
  document.getElementById("radinAnalyticsPages").innerHTML=rows(data.pages,(x)=>'<div class="radin-analytics-row"><span dir="ltr">'+escapeHtml(x.path)+'</span><b>'+number(x.views)+'</b></div>');
  const places=[...(data.cities||[]).map(x=>({label:[x.city,x.countryCode].filter(Boolean).join("، "),views:x.views})),...(data.countries||[]).filter(x=>!(data.cities||[]).some(y=>y.countryCode===x.countryCode)).map(x=>({label:x.countryCode,views:x.views}))];
  document.getElementById("radinAnalyticsPlaces").innerHTML=rows(places,(x)=>'<div class="radin-analytics-row"><span>'+escapeHtml(x.label||"نامشخص")+'</span><b>'+number(x.views)+'</b></div>',"هنوز اطلاعات مکانی تقریبی در دسترس نیست.");
  document.getElementById("radinAnalyticsProducts").innerHTML=rows(data.productViews,(x)=>'<div class="radin-analytics-row"><span>'+escapeHtml(x.product?.name||"محصول")+'</span><b>'+number(x.views)+'</b></div>');
  document.getElementById("radinAnalyticsReactions").innerHTML=rows(data.productReactions,(x)=>'<div class="radin-analytics-reaction-row"><strong>'+escapeHtml(x.product?.name||"محصول")+'</strong><span>👍 '+number(x.likes)+'</span><span>👎 '+number(x.dislikes)+'</span><b>'+number(x.likes+x.dislikes)+' رأی</b></div>');
 }catch(error){
  const kpis=document.getElementById("radinAnalyticsKpis");
  if(kpis)kpis.innerHTML='<div class="radin-analytics-empty">'+escapeHtml(error.message||"دریافت آمار ناموفق بود.")+'</div>';
 }
}

async function dashboard(){
 app.innerHTML=`
 <header class="header">
  <div><h1>پنل مدیریت رادین</h1><div class="muted">انتخاب هوشمندانه، خرید مطمئن</div></div>
  <div class="radin-header-actions"><button class="btn alt radin-mobile-nav-toggle" id="adminNavToggle" type="button" aria-expanded="false" aria-controls="adminNavigation">☰ بخش‌ها</button><button class="btn alt" id="logout">خروج از حساب</button></div>
 </header>
 <div class="radin-admin-shell"><aside class="radin-admin-sidebar"><div class="radin-sidebar-brand"><span class="radin-sidebar-mark">ر</span><div><strong>رادین</strong><small>مرکز مدیریت</small></div></div>
 <nav id="adminNavigation" class="radin-admin-navigation" aria-label="بخش‌های مدیریت رادین">
  <section class="radin-admin-nav-group radin-nav-sales">
   <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">${adminIcon('store')}</span><div><strong>فروشگاه و سفارش‌ها</strong><small>مدیریت کالا، فروش و درخواست‌های مشتریان</small></div></div>
   <div class="radin-admin-nav-items">
    <button class="btn active" id="homeTab"><span class="radin-nav-item-icon">${adminIcon('home')}</span><span class="radin-nav-item-label">نمای کلی</span></button><button class="btn alt" id="productsTab"><span class="radin-nav-item-icon">${adminIcon('products')}</span><span class="radin-nav-item-label">محصولات</span></button><button class="btn alt" id="categoriesTab"><span class="radin-nav-item-icon">${adminIcon('categories')}</span><span class="radin-nav-item-label">دسته‌بندی‌ها</span></button><button class="btn alt" id="ordersTab"><span class="radin-nav-item-icon">${adminIcon('orders')}</span><span class="radin-nav-item-label">سفارش‌ها</span></button><button class="btn alt" id="customerReturnsTab"><span class="radin-nav-item-icon">${adminIcon('returns')}</span><span class="radin-nav-item-label">مرجوعی مشتریان</span></button><button class="btn alt" id="posTab"><span class="radin-nav-item-icon">${adminIcon('pos')}</span><span class="radin-nav-item-label">صندوق فروش</span></button><button class="btn alt" id="comboBasketsTab"><span class="radin-nav-item-icon">${adminIcon('baskets')}</span><span class="radin-nav-item-label">سبدهای آماده</span></button><button class="btn alt" id="pricingTab"><span class="radin-nav-item-icon">${adminIcon('pricing')}</span><span class="radin-nav-item-label">تنظیمات قیمت</span></button>
   </div>
  </section>
  <section class="radin-admin-nav-group radin-nav-inventory">
   <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">${adminIcon('warehouse')}</span><div><strong>انبار و تأمین کالا</strong><small>کنترل موجودی، خرید و گردش کالا</small></div></div>
   <div class="radin-admin-nav-items">
    <button class="btn alt" id="suppliersTab"><span class="radin-nav-item-icon">${adminIcon('warehouse')}</span><span class="radin-nav-item-label">تأمین‌کنندگان</span></button><button class="btn alt" id="inventoryCountTab"><span class="radin-nav-item-icon">${adminIcon('inventoryCount')}</span><span class="radin-nav-item-label">انبارگردانی</span></button><button class="btn alt" id="inventoryMovementTab"><span class="radin-nav-item-icon">${adminIcon('movement')}</span><span class="radin-nav-item-label">گردش سرمایه انبار</span></button><button class="btn alt" id="inventoryValueTab"><span class="radin-nav-item-icon">${adminIcon('inventoryValue')}</span><span class="radin-nav-item-label">ارزش موجودی</span></button>
   </div>
  </section>
  <section class="radin-admin-nav-group radin-nav-finance">
   <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">${adminIcon('finance')}</span><div><strong>مالی و حسابداری</strong><small>صندوق، چک‌ها و گزارش‌های مالی</small></div></div>
   <div class="radin-admin-nav-items">
    <button class="btn alt radin-cheques-dashboard-button" id="chequesTab"><span class="radin-nav-item-icon">${adminIcon('cheque')}</span><span class="radin-nav-item-label">دفتر چک</span><span id="chequesDashboardBadge" class="radin-cheques-dashboard-badge">…</span></button><button class="btn alt" id="cashAccountsTab"><span class="radin-nav-item-icon">${adminIcon('wallet')}</span><span class="radin-nav-item-label">صندوق و بانک</span></button><button class="btn alt" id="financeTab"><span class="radin-nav-item-icon">${adminIcon('finance')}</span><span class="radin-nav-item-label">درآمد و هزینه</span></button><button class="btn alt" id="chartOfAccountsTab"><span class="radin-nav-item-icon">${adminIcon('ledger')}</span><span class="radin-nav-item-label">کدینگ حساب‌ها</span></button><button class="btn alt" id="financialStatementsTab"><span class="radin-nav-item-icon">${adminIcon('statements')}</span><span class="radin-nav-item-label">صورت‌های مالی</span></button><button class="btn alt" id="receivablesPayablesTab"><span class="radin-nav-item-icon">${adminIcon('receivables')}</span><span class="radin-nav-item-label">بدهکاران و بستانکاران</span></button>
   </div>
  </section>
  <section class="radin-admin-nav-group radin-nav-people">
   <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">${adminIcon('customers')}</span><div><strong>مشتریان و باشگاه رادین</strong><small>ارتباط با مشتریان و مدیریت باشگاه</small></div></div>
   <div class="radin-admin-nav-items">
    <button class="btn alt" id="customersTab" onclick="customersPage()"><span class="radin-nav-item-icon">${adminIcon('customers')}</span><span class="radin-nav-item-label">مدیریت مشتریان</span></button><button class="btn alt" id="wholesaleTab"><span class="radin-nav-item-icon">${adminIcon('wholesale')}</span><span class="radin-nav-item-label">همکاری‌ها</span></button><button class="btn alt" id="clubContentTab"><span class="radin-nav-item-icon">${adminIcon('club')}</span><span class="radin-nav-item-label">مدیریت باشگاه</span></button><button class="btn alt" id="weeklyAppreciationTab"><span class="radin-nav-item-icon">${adminIcon('trophy')}</span><span class="radin-nav-item-label">قدردانی هفتگی</span></button><button class="btn alt" id="clubAutomationTab"><span class="radin-nav-item-icon">${adminIcon('automation')}</span><span class="radin-nav-item-label">مدیریت هوشمند باشگاه</span></button><button class="btn alt" id="clubNewsTab"><span class="radin-nav-item-icon">${adminIcon('news')}</span><span class="radin-nav-item-label">خبرهای فناوری</span></button><button class="btn alt" id="clubReferralSettingsTab"><span class="radin-nav-item-icon">${adminIcon('referral')}</span><span class="radin-nav-item-label">اعتبار معرفی دوستان</span></button><button class="btn alt" id="clubReferralsTab"><span class="radin-nav-item-icon">${adminIcon('referral')}</span><span class="radin-nav-item-label">پیگیری دعوت‌ها</span></button><button class="btn alt" id="clubPollsTab"><span class="radin-nav-item-icon">${adminIcon('polls')}</span><span class="radin-nav-item-label">نظرسنجی‌ها</span></button><button class="btn alt" id="clubContestsTab"><span class="radin-nav-item-icon">${adminIcon('trophy')}</span><span class="radin-nav-item-label">مسابقات باشگاه</span></button><button class="btn alt" id="clubFeedbackTab"><span class="radin-nav-item-icon">${adminIcon('feedback')}</span><span class="radin-nav-item-label">پیام‌های کاربران</span></button><button class="btn alt" id="productReviewsTab"><span class="radin-nav-item-icon">${adminIcon('reviews')}</span><span class="radin-nav-item-label">نظرات محصولات</span></button><button class="btn alt" id="clubPointsTab"><span class="radin-nav-item-icon">${adminIcon('gift')}</span><span class="radin-nav-item-label">امتیازها و هدایا</span></button>
   </div>
  </section>
  <section class="radin-admin-nav-group radin-nav-insights">
   <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">◉</span><div><strong>آمار و رشد</strong><small>بازدیدها و بازخورد واقعی مشتریان</small></div></div>
   <div class="radin-admin-nav-items"><button class="btn alt" id="analyticsTab"><span class="radin-nav-item-icon">◉</span><span class="radin-nav-item-label">آمار بازدید و محصولات</span></button></div>
  </section>
  <section class="radin-admin-nav-group radin-nav-tools">
   <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">${adminIcon('barcode')}</span><div><strong>ابزارها و هویت رادین</strong><small>کدها، لیبل و ابزارهای شناسایی</small></div></div>
   <div class="radin-admin-nav-items">
    <button class="btn alt" id="radinCodesTab"><span class="radin-nav-item-icon">${adminIcon('barcode')}</span><span class="radin-nav-item-label">مرکز کدهای رادین</span></button><button class="btn alt" id="radinLabelTab"><span class="radin-nav-item-icon">${adminIcon('label')}</span><span class="radin-nav-item-label">طراحی و چاپ لیبل</span></button><button class="btn alt" id="radinScannerTab"><span class="radin-nav-item-icon">${adminIcon('scan')}</span><span class="radin-nav-item-label">اسکنر و QR برند</span></button>
   </div>
  </section>
  <section class="radin-admin-nav-group radin-nav-support">
   <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">${adminIcon('warranty')}</span><div><strong>ضمانت و خدمات</strong><small>پیگیری سوابق و درخواست‌های خدماتی</small></div></div>
   <div class="radin-admin-nav-items">
    <button class="btn alt" id="warrantyCenterTab"><span class="radin-nav-item-icon">${adminIcon('warranty')}</span><span class="radin-nav-item-label">مرکز ضمانت</span></button><button class="btn alt" id="serviceCasesTab"><span class="radin-nav-item-icon">${adminIcon('service')}</span><span class="radin-nav-item-label">خدمات پس از فروش</span></button>
   </div>
  </section>
   <section class="radin-admin-nav-group radin-nav-system" id="adminSystemGroup" hidden>
    <div class="radin-admin-nav-heading"><span class="radin-admin-nav-symbol" aria-hidden="true">${adminIcon('customers')}</span><div><strong>مدیریت سامانه</strong><small>کاربران و دسترسی کارکنان</small></div></div>
    <div class="radin-admin-nav-items"><button class="btn alt" id="staffTab"><span class="radin-nav-item-icon">${adminIcon('customers')}</span><span class="radin-nav-item-label">کاربران مدیریت</span></button></div>
   </section>
 </nav></aside><section class="radin-admin-content"><main id="main">
  <section class="panel"><h2>خوش آمدید</h2><p class="muted">در حال آماده‌سازی گزارش مدیریت فروشگاه...</p></section>
 </main></section></div>`;
 document.getElementById("logout").onclick=()=>{token="";currentStaff=null;loginPage()};
 const navToggle=document.getElementById("adminNavToggle");
 navToggle.onclick=()=>{const opened=app.classList.toggle("radin-nav-open");navToggle.setAttribute("aria-expanded",String(opened));};
 document.getElementById("adminNavigation").addEventListener("click",event=>{const item=event.target.closest("button");if(!item)return;document.querySelectorAll("#adminNavigation button").forEach(button=>button.classList.toggle("active",button===item));app.classList.remove("radin-nav-open");navToggle.setAttribute("aria-expanded","false");});
 document.getElementById("homeTab").onclick=dashboard;
 document.getElementById("productsTab").onclick=productPage;
 document.getElementById("categoriesTab").onclick=categoriesPage;
 document.getElementById("ordersTab").onclick=ordersPage;
 document.getElementById("customerReturnsTab").onclick=customerReturnsPage;
        document.getElementById("wholesaleTab").onclick=()=>wholesaleApplicationsPage();
document.getElementById("pricingTab").onclick=pricingSettingsPage;
 document.getElementById("chequesTab").onclick=async()=>{
    await chequesPage();
    await refreshChequeDashboardBadge();
  };
document.getElementById("cashAccountsTab").onclick=cashAccountsPage;
document.getElementById("financeTab").onclick=financePage;
document.getElementById("chartOfAccountsTab").onclick=chartOfAccountsPage;
 document.getElementById("financialStatementsTab").onclick=financialStatementsPage;
document.getElementById("clubContentTab").onclick=clubContentPage;
document.getElementById("weeklyAppreciationTab").onclick=weeklyAppreciationPage;
document.getElementById("clubAutomationTab").onclick=clubAutomationPage;
document.getElementById("clubNewsTab").onclick=clubNewsPage;
document.getElementById("clubReferralSettingsTab").onclick=clubReferralSettingsPage;
  document.getElementById("clubReferralsTab").onclick=clubReferralsPage;
document.getElementById("clubPollsTab").onclick=clubPollsPage;
document.getElementById("clubContestsTab").onclick=clubContestsPage;
document.getElementById("clubFeedbackTab").onclick=clubFeedbackPage;
document.getElementById("productReviewsTab").onclick=productReviewsPage;
document.getElementById("clubPointsTab").onclick=clubPointsPage;
document.getElementById("receivablesPayablesTab").onclick=receivablesPayablesPage;
document.getElementById("suppliersTab").onclick=suppliersManagementPage;
document.getElementById("radinCodesTab").onclick=radinCodesPage;
document.getElementById("warrantyCenterTab").onclick=warrantyCenterPage;
document.getElementById("serviceCasesTab").onclick=serviceCasesPage;
 document.getElementById("staffTab").onclick=staffManagementPage;
 const systemGroup=document.getElementById("adminSystemGroup");
 if(systemGroup)systemGroup.hidden=currentStaff?.role!=="OWNER";
 const role=currentStaff?.role||"";
 const tabAccess={
  homeTab:["OWNER","SELLER","WAREHOUSE","ORDER_MANAGER"],
  productsTab:["OWNER","WAREHOUSE"],categoriesTab:["OWNER","WAREHOUSE"],
  ordersTab:["OWNER","SELLER","ORDER_MANAGER"],customerReturnsTab:["OWNER","ORDER_MANAGER"],
  posTab:["OWNER","SELLER"],comboBasketsTab:["OWNER"],pricingTab:["OWNER"],
  suppliersTab:["OWNER","WAREHOUSE","ORDER_MANAGER"],inventoryCountTab:["OWNER","WAREHOUSE"],
  inventoryMovementTab:["OWNER"],inventoryValueTab:["OWNER"],
  chequesTab:["OWNER","SELLER","ORDER_MANAGER"],cashAccountsTab:["OWNER","ORDER_MANAGER"],
  financeTab:["OWNER","ORDER_MANAGER"],chartOfAccountsTab:["OWNER","ORDER_MANAGER"],
  financialStatementsTab:["OWNER"],receivablesPayablesTab:["OWNER","ORDER_MANAGER"],
  customersTab:["OWNER","SELLER","ORDER_MANAGER"],wholesaleTab:["OWNER"],
  clubContentTab:["OWNER"],weeklyAppreciationTab:["OWNER"],clubAutomationTab:["OWNER"],clubNewsTab:["OWNER"],
  clubReferralSettingsTab:["OWNER"],clubReferralsTab:["OWNER"],clubPollsTab:["OWNER"],
  clubContestsTab:["OWNER"],clubFeedbackTab:["OWNER"],productReviewsTab:["OWNER"],clubPointsTab:["OWNER"],
  radinCodesTab:["OWNER","WAREHOUSE"],radinLabelTab:["OWNER","WAREHOUSE"],radinScannerTab:["OWNER","WAREHOUSE"],
  warrantyCenterTab:["OWNER","WAREHOUSE"],serviceCasesTab:["OWNER","ORDER_MANAGER","WAREHOUSE","SELLER"],
  analyticsTab:["OWNER"]
 };
 Object.entries(tabAccess).forEach(([id,roles])=>{const item=document.getElementById(id);if(item)item.hidden=!roles.includes(role);});
 document.querySelectorAll("#adminNavigation .radin-admin-nav-group").forEach(group=>{
  if(group.id==="adminSystemGroup")return;
  const items=[...group.querySelectorAll(".radin-admin-nav-items button")];
  group.hidden=items.length>0&&items.every(item=>item.hidden);
 });

document.getElementById("radinLabelTab").onclick=radinLabelDesignerPage;
document.getElementById("radinScannerTab").onclick=radinScannerPage;
document.getElementById("analyticsTab").onclick=()=>analyticsPage(7);
document.getElementById("inventoryCountTab").onclick=inventoryCountsPage;
document.getElementById("inventoryValueTab").onclick=inventoryValuePage;
document.getElementById("comboBasketsTab").onclick=comboBasketsPage;
document.getElementById("posTab").onclick=posPage;
document.getElementById("inventoryMovementTab").onclick=inventoryMovementPage;
  refreshChequeDashboardBadge();
 const main=document.getElementById("main");
 if(!main)return;
 main.innerHTML=`
  <section class="radin-command-hero">
   <div class="radin-command-copy">
    <span class="radin-command-eyebrow">RADIN · MANAGEMENT CENTER</span>
    <h2>مرکز فرمان رادین</h2>
    <p>تصویر روشن و به‌روز فروشگاه؛ از موجودی و سفارش‌ها تا اقدام بعدی شما.</p>
   </div>
   <div class="radin-command-actions">
    <button class="btn" id="quickProducts" type="button">＋ ثبت یا مدیریت کالا</button>
    <button class="btn alt" id="refreshDashboard" type="button">↻ به‌روزرسانی اطلاعات</button>
   </div>
   <div class="radin-command-mark" aria-hidden="true"><span>ر</span><i></i><b></b></div>
  </section>
  <section class="radin-fx-market" aria-label="نرخ ارزهای بازار آزاد">
   <div class="radin-fx-heading"><div><span class="radin-command-eyebrow">CURRENCY WATCH</span><h3>تابلوی ارزهای پرکاربرد</h3><p>نرخ بازار آزاد تهران؛ مناسب برآورد اولیه خرید، نه قیمت قطعی معامله</p></div><button class="btn alt" id="radinFxRefresh" type="button">↻ تازه‌سازی نرخ‌ها</button></div>
   <div class="radin-fx-rates" id="radinFxRates"><div class="radin-fx-empty">در حال دریافت نرخ ارزها...</div></div>
   <div class="radin-fx-status" id="radinFxStatus"><span>در حال اتصال به منبع نرخ...</span></div>
   <details class="radin-import-calculator">
    <summary><span><strong>محاسبه‌گر خرید و واردات</strong><small>تبدیل مبلغ ارزی و محاسبه بهای تمام‌شده هر واحد با هزینه‌های جانبی</small></span><b>باز کردن محاسبه‌گر ←</b></summary>
    <div class="radin-import-form">
     <label>ارز خرید<select id="radinImportCurrency"><option value="usd">دلار آمریکا (USD)</option><option value="cny">یوان چین (CNY)</option><option value="aed">درهم امارات (AED)</option><option value="eur">یورو (EUR)</option><option value="try">لیر ترکیه (TRY)</option><option value="jpy">ین ژاپن (JPY)</option></select></label>
     <label>مبلغ خرید به ارز انتخابی<input id="radinImportAmount" type="number" min="0" step="any" value="0" inputmode="decimal"></label>
     <label>نرخ هر واحد ارز به تومان<input id="radinImportRate" type="number" min="0" step="any" value="0" inputmode="decimal"></label>
     <label>تعداد کالا<input id="radinImportCount" type="number" min="0" step="1" value="1" inputmode="numeric"></label>
     <label>حمل و نقل (تومان)<input id="radinImportShipping" type="number" min="0" step="any" value="0" inputmode="decimal"></label>
     <label>گمرک و عوارض (تومان)<input id="radinImportCustoms" type="number" min="0" step="any" value="0" inputmode="decimal"></label>
     <label>سایر هزینه‌ها (تومان)<input id="radinImportOther" type="number" min="0" step="any" value="0" inputmode="decimal"></label>
    </div>
    <div class="radin-import-result" id="radinImportResult"></div>
    <p class="radin-import-disclaimer">این محاسبه‌گر صرفاً ابزار برآورد است. نرخ ارز را می‌توان دستی اصلاح کرد؛ کارمزد انتقال پول، اختلاف نرخ حواله و هزینه‌های اعلام‌نشده را جداگانه وارد کن. هیچ عددی در حسابداری یا موجودی رادین ثبت نمی‌شود.</p>
   </details>
   <div class="radin-fx-attribution">منبع نرخ بازار آزاد تهران: <a href="https://nerkhara.com/api/" target="_blank" rel="noopener noreferrer">نرخ‌آرا</a> · به‌روزرسانی منبع هر ۱۰ دقیقه · نرخ رسمی یا تضمین‌شده معامله نیست.</div>
  </section>
  <section class="radin-command-section">
   <div class="radin-command-section-head"><div><span class="radin-command-eyebrow">LIVE OVERVIEW</span><h3>وضعیت لحظه‌ای فروشگاه</h3></div><span class="radin-live-indicator">اطلاعات دریافتی از سامانه</span></div>
   <div class="radin-command-stats" id="dashboardStats"><div class="radin-command-loading">در حال دریافت آمار واقعی فروشگاه...</div></div>
  </section>
  <section class="radin-command-workspace">
   <div class="radin-command-section radin-command-priorities">
    <div class="radin-command-section-head"><div><span class="radin-command-eyebrow">NEEDS ATTENTION</span><h3>موارد نیازمند پیگیری</h3></div></div>
    <div id="dashboardPriorities" class="radin-priority-list"><div class="radin-command-loading">در حال بررسی...</div></div>
   </div>
   <div class="radin-command-section radin-command-shortcuts">
    <div class="radin-command-section-head"><div><span class="radin-command-eyebrow">QUICK ACCESS</span><h3>دسترسی سریع</h3></div></div>
    <div class="radin-shortcut-grid">
     <button type="button" class="radin-shortcut" id="quickOrders"><span class="radin-shortcut-icon">▤</span><span><strong>مدیریت سفارش‌ها</strong><small>بررسی و پیگیری سفارش‌های مشتریان</small></span><b>←</b></button>
     <button type="button" class="radin-shortcut" id="quickCategories"><span class="radin-shortcut-icon">▦</span><span><strong>دسته‌بندی کالاها</strong><small>مدیریت ساختار ویترین فروشگاه</small></span><b>←</b></button>
     <button type="button" class="radin-shortcut" id="quickPos"><span class="radin-shortcut-icon">▣</span><span><strong>صندوق فروش</strong><small>ثبت فروش حضوری در فروشگاه</small></span><b>←</b></button>
    </div>
   </div>
  </section>
  <section class="radin-command-section radin-command-recent">
   <div class="radin-command-section-head"><div><span class="radin-command-eyebrow">LATEST ACTIVITY</span><h3>آخرین سفارش‌ها</h3><p>آخرین سفارش‌های ثبت‌شده در سامانه</p></div><button class="btn alt" id="allOrders" type="button">مشاهده همه سفارش‌ها ←</button></div>
   <div id="dashboardRecentOrders" class="radin-recent-orders"><div class="radin-command-loading">در حال دریافت سفارش‌ها...</div></div>
  </section>`;
 const stats=document.getElementById("dashboardStats");
 const priorities=document.getElementById("dashboardPriorities");
 const recentHost=document.getElementById("dashboardRecentOrders");
 const bind=(id,fn)=>{const el=document.getElementById(id);if(el)el.onclick=fn;};
 bind("refreshDashboard",dashboard);
 initRadinFxMarket();
 bind("quickProducts",productPage);
 bind("quickCategories",categoriesPage);
 bind("quickOrders",ordersPage);
 bind("allOrders",ordersPage);
 bind("quickPos",posPage);
 const roleCanProducts=["OWNER","WAREHOUSE"].includes(currentStaff?.role);
 const roleCanOrders=["OWNER","SELLER","ORDER_MANAGER"].includes(currentStaff?.role);
 const roleCanPos=["OWNER","SELLER"].includes(currentStaff?.role);
 ["quickProducts","quickCategories"].forEach(id=>{const item=document.getElementById(id);if(item)item.hidden=!roleCanProducts;});
 ["quickOrders","allOrders"].forEach(id=>{const item=document.getElementById(id);if(item)item.hidden=!roleCanOrders;});
 const quickPos=document.getElementById("quickPos");if(quickPos)quickPos.hidden=!roleCanPos;
 if(!roleCanOrders){const recentSection=recentHost.closest(".radin-command-section");if(recentSection)recentSection.hidden=true;}
 const statusLabels={PENDING_REVIEW:"در انتظار بررسی",CONFIRMED:"تأییدشده",PREPARING:"در حال آماده‌سازی",SHIPPED:"ارسال‌شده",DELIVERED:"تحویل‌شده",CANCELLED:"لغوشده",EXPIRED:"منقضی‌شده"};
 try{
  const canReadProducts=["OWNER","WAREHOUSE"].includes(currentStaff?.role);
  const canReadOrders=["OWNER","SELLER","ORDER_MANAGER"].includes(currentStaff?.role);
  const results=await Promise.allSettled([canReadProducts?api("/admin/products"):Promise.resolve(null),canReadOrders?api("/admin/orders?page=1&pageSize=5"):Promise.resolve(null)]);
  const productData=results[0].status==="fulfilled"?results[0].value:null;
  const orderData=results[1].status==="fulfilled"?results[1].value:null;
  const products=Array.isArray(productData)?productData:(productData?.products||[]);
  const orders=Array.isArray(orderData)?orderData:(orderData?.items||orderData?.orders||[]);
  const variants=products.flatMap(p=>(p.variants||[]).filter(v=>p.isActive!==false&&v.isActive!==false));
  const stock=variants.reduce((sum,v)=>sum+Number(v.stockQuantity||0),0);
  const reserved=variants.reduce((sum,v)=>sum+Number(v.reservedQuantity||0),0);
  const available=variants.reduce((sum,v)=>sum+Math.max(0,Number(v.stockQuantity||0)-Number(v.reservedQuantity||0)),0);
  const lowStock=variants.filter(v=>Math.max(0,Number(v.stockQuantity||0)-Number(v.reservedQuantity||0))<=Number(v.minimumStock??3)).length;
  const pending=Number(orderData?.pagination?.statusCounts?.PENDING_REVIEW??orders.filter(o=>o.status==="PENDING_REVIEW").length);
  const preparing=Number(orderData?.pagination?.statusCounts?.PREPARING??orders.filter(o=>o.status==="PREPARING").length);
  const metric=(label,value,detail,icon,tone)=>`<article class="radin-metric-card ${tone}"><div class="radin-metric-top"><span>${label}</span><i>${icon}</i></div><strong>${value}</strong><small>${detail}</small></article>`;
  stats.innerHTML=[
   metric("محصولات ثبت‌شده",productData===null?"—":quantity(products.length),"تعداد کالاهای ثبت‌شده","▦","sand"),
   metric("تنوع‌های فعال",productData===null?"—":quantity(variants.length),"مدل‌ها و انواع قابل فروش","◇","lavender"),
   metric("موجودی قابل فروش",productData===null?"—":quantity(available),`از ${productData===null?"—":quantity(stock)} عدد موجودی کل`,"▤","mint"),
   metric("هشدار کمبود موجودی",productData===null?"—":quantity(lowStock),"تنوع در حداقل موجودی یا کمتر","!","rose"),
   metric("سفارش‌های در انتظار",orderData===null?"—":quantity(pending),"نیازمند بررسی و تصمیم","◷","amber"),
   metric("در حال آماده‌سازی",orderData===null?"—":quantity(preparing),"سفارش‌های فعال این مرحله","↗","blue")
  ].join("");
  const failures=results.filter(r=>r.status==="rejected").length;
  if(failures){
   const failedNames=[results[0].status==="rejected"?"محصولات":null,results[1].status==="rejected"?"سفارش‌ها":null].filter(Boolean).join(" و ");
   priorities.innerHTML=`<div class="radin-priority-item is-warning"><span class="radin-priority-symbol">!</span><div><strong>دریافت اطلاعات ${failedNames} ناموفق بود</strong><small>برای جلوگیری از نمایش آمار ناقص، اطلاعات ناموجود با صفر جایگزین نشده است.</small></div><button type="button" class="btn alt" id="retryDashboardData">تلاش دوباره</button></div>`;
   bind("retryDashboardData",dashboard);
  }else{
   const tasks=[];
   if(pending>0)tasks.push({tone:"warning",symbol:"◷",title:`${quantity(pending)} سفارش در انتظار بررسی`,detail:"سفارش‌های جدید را بررسی و وضعیت آن‌ها را مشخص کنید.",action:"بازکردن سفارش‌ها",run:ordersPage});
   if(lowStock>0)tasks.push({tone:"danger",symbol:"!",title:`${quantity(lowStock)} تنوع در آستانه کمبود موجودی`,detail:"موجودی کالاهای کم‌تعداد را بررسی کنید.",action:"بررسی محصولات",run:productPage});
   if(preparing>0)tasks.push({tone:"info",symbol:"↗",title:`${quantity(preparing)} سفارش در حال آماده‌سازی`,detail:"سفارش‌های آماده‌سازی را برای مرحله بعد پیگیری کنید.",action:"پیگیری سفارش‌ها",run:ordersPage});
   priorities.innerHTML=tasks.length?tasks.map((task,index)=>`<article class="radin-priority-item is-${task.tone}"><span class="radin-priority-symbol">${task.symbol}</span><div><strong>${task.title}</strong><small>${task.detail}</small></div><button type="button" class="btn alt" data-priority-action="${index}">${task.action} ←</button></article>`).join(""):`<div class="radin-priority-clear"><span>✓</span><div><strong>در محدوده دسترسی این حساب مورد فوری شناسایی نشد</strong><small>فقط اطلاعاتی بررسی شده‌اند که سطح دسترسی فعلی اجازه مشاهده آن‌ها را می‌دهد.</small></div></div>`;
   priorities.querySelectorAll("[data-priority-action]").forEach(button=>button.onclick=tasks[Number(button.dataset.priorityAction)]?.run);
  }
  recentHost.innerHTML=orderData===null?`<div class="radin-command-empty">دریافت سفارش‌ها ناموفق بود. <button class="btn alt" id="retryRecentOrders" type="button">تلاش دوباره</button></div>`:orders.length?orders.map(order=>{
   const orderNumber=esc(order.orderNumber||order.id||"—");
   const customer=esc(order.customerName||"ثبت نشده");
   const status=esc(statusLabels[order.status]||order.status||"نامشخص");
   const amount=money(order.totalAmount||"0");
   const date=order.createdAt?new Date(order.createdAt).toLocaleDateString("fa-IR"):"—";
   return `<article class="radin-recent-order"><div class="radin-recent-order-main"><strong>سفارش ${orderNumber}</strong><small>${customer} · ${date}</small></div><span class="radin-order-status">${status}</span><strong class="radin-recent-amount">${amount} تومان</strong></article>`;
  }).join(""):`<div class="radin-command-empty"><span>▤</span><strong>هنوز سفارشی ثبت نشده است</strong><small>با ثبت اولین سفارش، فعالیت‌های اخیر اینجا نمایش داده می‌شوند.</small></div>`;
  bind("retryRecentOrders",dashboard);
 }catch(error){
  stats.innerHTML='<div class="radin-command-error">دریافت آمار فروشگاه انجام نشد.</div>';
  priorities.innerHTML=`<div class="radin-command-error">${esc(error.message||"خطای نامشخص")}</div><button type="button" class="btn alt" id="retryDashboardData">تلاش دوباره</button>`;
  bind("retryDashboardData",dashboard);
  recentHost.innerHTML='<div class="radin-command-empty">اطلاعات سفارش‌ها در دسترس نیست.</div>';
 }
}

async function staffManagementPage(){
 const main=document.getElementById("main");
 if(!main)return;
 if(currentStaff?.role!=="OWNER"){main.innerHTML='<section class="panel"><h2>دسترسی محدود است</h2><p>مدیریت کاربران فقط در اختیار مدیر اصلی رادین است.</p></section>';return;}
 const roles={OWNER:"مدیر اصلی",SELLER:"فروشنده",WAREHOUSE:"انباردار",ORDER_MANAGER:"مدیر سفارش‌ها"};
 main.innerHTML='<section class="panel radin-staff-workspace"><div class="radin-staff-heading"><div><span class="radin-command-eyebrow">TEAM & ACCESS</span><h2>کاربران مدیریت رادین</h2><p class="muted">ساخت و مدیریت حساب کارکنان با سطح دسترسی مشخص؛ رمز عبور هرگز نمایش داده نمی‌شود.</p></div><button class="btn alt" id="staffRefresh" type="button">↻ تازه‌سازی</button></div><form id="staffForm" class="radin-staff-form"><h3 id="staffFormTitle">افزودن کاربر مدیریت</h3><div class="radin-staff-fields"><label class="field">نام و نام خانوادگی<input id="staffFullName" required minlength="2" maxlength="120" autocomplete="name"></label><label class="field">شماره موبایل<input id="staffMobile" required minlength="8" maxlength="20" type="tel" autocomplete="tel"></label><label class="field">سطح دسترسی<select id="staffRole" required><option value="SELLER">فروشنده</option><option value="WAREHOUSE">انباردار</option><option value="ORDER_MANAGER">مدیر سفارش‌ها</option><option value="OWNER">مدیر اصلی</option></select></label><label class="field">رمز عبور <small id="staffPasswordHint">حداقل ۱۰ کاراکتر</small><input id="staffPassword" type="password" minlength="10" maxlength="100" autocomplete="new-password" required></label></div><label class="radin-staff-active" id="staffActiveWrap" hidden><input id="staffActive" type="checkbox" checked> حساب فعال باشد</label><div class="radin-staff-form-actions"><button class="btn" type="submit" id="staffSave">ثبت کاربر</button><button class="btn alt" type="button" id="staffCancel" hidden>لغو ویرایش</button><span id="staffMessage" role="status" aria-live="polite"></span></div></form><div class="radin-staff-list-head"><h3>فهرست کارکنان</h3><span id="staffCount" class="muted">در حال دریافت...</span></div><div id="staffList" class="radin-staff-list"><p class="muted">در حال دریافت کاربران...</p></div></section>';
 const el=id=>document.getElementById(id),form=el("staffForm"),list=el("staffList"),message=el("staffMessage");
 let editingId=null,staffRows=[];
 const reset=()=>{editingId=null;form.reset();el("staffRole").value="SELLER";el("staffPassword").required=true;el("staffFormTitle").textContent="افزودن کاربر مدیریت";el("staffSave").textContent="ثبت کاربر";el("staffPasswordHint").textContent="حداقل ۱۰ کاراکتر";el("staffActiveWrap").hidden=true;el("staffCancel").hidden=true;};
 async function load(){
  list.innerHTML='<p class="muted">در حال دریافت کاربران...</p>';
  try{
   const data=await api("/admin/staff");staffRows=Array.isArray(data.staff)?data.staff:[];
   el("staffCount").textContent=quantity(staffRows.length)+" حساب";
   list.innerHTML=staffRows.length?staffRows.map(staff=>'<article class="radin-staff-row"><div class="radin-staff-person"><strong>'+esc(staff.fullName)+'</strong><small>'+esc(staff.mobile)+'</small></div><span class="radin-staff-role">'+(roles[staff.role]||esc(staff.role))+'</span><span class="radin-staff-status '+(staff.isActive?"is-active":"is-inactive")+'">'+(staff.isActive?"فعال":"غیرفعال")+'</span><button class="btn alt" type="button" data-staff-edit="'+esc(staff.id)+'">ویرایش</button></article>').join(""):'<div class="radin-command-empty">هنوز کاربر دیگری برای مدیریت ثبت نشده است.</div>';
  }catch(error){list.innerHTML='<p class="radin-command-error">'+esc(error.message)+'</p><button class="btn alt" id="staffRetry" type="button">تلاش دوباره</button>';el("staffRetry")?.addEventListener("click",load);}
 }
 form.addEventListener("submit",async event=>{
  event.preventDefault();message.textContent="در حال ذخیره...";
  const body={fullName:el("staffFullName").value.trim(),mobile:el("staffMobile").value.trim(),role:el("staffRole").value};
  if(el("staffPassword").value)body.password=el("staffPassword").value;
  if(editingId)body.isActive=el("staffActive").checked;
  try{await api(editingId?"/admin/staff/"+encodeURIComponent(editingId):"/admin/staff",{method:editingId?"PATCH":"POST",body:JSON.stringify(body)});message.textContent=editingId?"تغییرات کاربر ذخیره شد.":"کاربر مدیریت ساخته شد.";reset();await load();}
  catch(error){message.textContent=error.message||"ذخیره‌سازی ناموفق بود.";}
 });
 list.addEventListener("click",event=>{
  const button=event.target.closest("[data-staff-edit]");if(!button)return;
  const staff=staffRows.find(item=>item.id===button.dataset.staffEdit);if(!staff)return;
  editingId=staff.id;el("staffFullName").value=staff.fullName;el("staffMobile").value=staff.mobile;el("staffRole").value=staff.role;el("staffPassword").value="";el("staffPassword").required=false;el("staffPasswordHint").textContent="برای حفظ رمز فعلی خالی بگذارید؛ برای تغییر، رمز جدید وارد کنید.";el("staffActive").checked=staff.isActive;el("staffActiveWrap").hidden=false;el("staffFormTitle").textContent="ویرایش حساب مدیریت";el("staffSave").textContent="ذخیره تغییرات";el("staffCancel").hidden=false;message.textContent="";form.scrollIntoView({behavior:"smooth",block:"start"});
 });
 el("staffCancel").onclick=()=>{reset();message.textContent="ویرایش لغو شد.";};
 el("staffRefresh").onclick=load;
 await load();
}

async function loadCategories(){
 const data=await api("/admin/categories");
 categories=Array.isArray(data)?data:(data.categories||[]);
 return categories;
}
function mainCategories(){
 return categories.filter(c=>!c.parentId);
}

function childCategories(parentId){
 return categories.filter(c=>c.parentId===parentId);
}

function flatCategories(){
 const result=[];
 const visited=new Set();

 function walk(parentId,depth){
  categories
   .filter(c=>(c.parentId||null)===(parentId||null))
   .sort((a,b)=>(a.sortOrder??0)-(b.sortOrder??0)||a.name.localeCompare(b.name,"fa"))
   .forEach(c=>{
    if(visited.has(c.id))return;
    visited.add(c.id);
    result.push({category:c,depth});
    walk(c.id,depth+1);
   });
 }

 walk(null,0);

 categories.forEach(c=>{
  if(!visited.has(c.id)){
   visited.add(c.id);
   result.push({category:c,depth:0});
   walk(c.id,1);
  }
 });

 return result;
}



function initRadinImageStudio(){
 const el=id=>document.getElementById(id),canvas=el("studioCanvas"),ctx=canvas?.getContext("2d");
 if(!canvas||!ctx)return;
 let source=null,rotation=0;
 const draw=()=>{const bg=el("studioBackground").value;ctx.clearRect(0,0,canvas.width,canvas.height);if(bg!=="transparent"){ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);}if(!source)return;const angle=rotation*Math.PI/180,zoom=Number(el("studioZoom").value)/100,w=source.width,h=source.height,sw=rotation%180?h:w,sh=rotation%180?w:h,scale=Math.min(canvas.width/sw,canvas.height/sh)*0.82*zoom;ctx.save();ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(angle);ctx.filter="brightness("+el("studioBrightness").value+"%) contrast("+el("studioContrast").value+"%)";ctx.drawImage(source,-w*scale/2,-h*scale/2,w*scale,h*scale);ctx.restore();ctx.filter="none";};
 el("studioFile").onchange=event=>{const file=event.target.files?.[0];if(!file)return;if(file.size>15*1024*1024){el("studioStatus").textContent="حجم عکس انتخابی بیش از ۱۵ مگابایت است.";return;}const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{source=img;rotation=0;el("studioStatus").textContent="عکس آماده ویرایش است.";draw();URL.revokeObjectURL(url);};img.onerror=()=>{el("studioStatus").textContent="خواندن عکس ممکن نشد.";URL.revokeObjectURL(url);};img.src=url;};
 ["studioBrightness","studioContrast","studioZoom","studioBackground"].forEach(id=>el(id).addEventListener("input",draw));
 el("studioRotate").onclick=()=>{rotation=(rotation+90)%360;draw();};
 el("studioReset").onclick=()=>{rotation=0;el("studioBrightness").value=100;el("studioContrast").value=100;el("studioZoom").value=100;el("studioBackground").value="#ffffff";draw();};
 el("studioDownload").onclick=()=>{if(!source){el("studioStatus").textContent="ابتدا عکس انتخاب کن.";return;}canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="radin-product.webp";a.click();URL.revokeObjectURL(url);},"image/webp",0.9);};
 const query=()=>el("studioSearchQuery").value.trim(),search=base=>{if(!query()){el("studioStatus").textContent="نام یا مدل محصول را برای جست‌وجو بنویس.";return;}window.open(base+encodeURIComponent(query()),"_blank","noopener,noreferrer");};
 el("studioGoogleSearch").onclick=()=>search("https://www.google.com/search?tbm=isch&q=");
 el("studioPexelsSearch").onclick=()=>search("https://www.pexels.com/search/");
 el("studioUnsplashSearch").onclick=()=>search("https://unsplash.com/s/photos/");
 el("studioUpload").onclick=async()=>{const message=el("studioUploadMessage"),productId=el("studioProductId").value.trim();if(!source){message.textContent="ابتدا تصویر را انتخاب و ویرایش کن.";return;}if(!productId){message.textContent="شناسه محصول را وارد کن.";return;}const target=el("studioTarget").value;try{message.textContent="در حال آماده‌سازی خروجی...";const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",0.9));if(!blob)throw Error("ساخت تصویر خروجی ناموفق بود.");if(blob.size>5*1024*1024)throw Error("حجم خروجی بیش از ۵ مگابایت است؛ بزرگ‌نمایی یا کیفیت را کاهش بده.");const [url]=await uploadProductImageFiles([new File([blob],"radin-product.webp",{type:"image/webp"})]);if(target==="main")await api("/admin/products/"+encodeURIComponent(productId),{method:"PATCH",body:JSON.stringify({imageUrl:url})});else{const data=await api("/admin/products"),rows=Array.isArray(data)?data:(data.products||[]),product=rows.find(p=>p.id===productId);if(!product)throw Error("محصول با این شناسه پیدا نشد.");const images=[...(product.images||[]),url];if(images.length>4)throw Error("گالری این محصول پر است.");await api("/admin/products/"+encodeURIComponent(productId),{method:"PATCH",body:JSON.stringify({images})});}message.textContent=target==="main"?"خروجی به‌عنوان عکس اصلی ذخیره شد.":"خروجی به گالری محصول افزوده شد.";}catch(error){message.textContent="ذخیره خروجی انجام نشد: "+error.message;}};
}
async function productPage(){
  const main=document.getElementById("main");

  main.innerHTML=`
    <section class="panel products-intro">
      <div class="header">
        <div>
          <h2>مدیریت محصولات</h2>
          <div class="muted">ثبت، جست‌وجو و مدیریت کالاهای فروشگاه رادین</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn alt" id="openImageStudio" type="button">استودیوی تصویر رادین</button><button class="btn" id="openProductForm" type="button">افزودن محصول جدید</button></div>
      </div>
      <div id="productHeroVisual" class="products-hero-visual" aria-label="تصاویر واقعی محصولات رادین"></div>
      <section class="radin-product-overview" id="productOverviewStats" aria-label="خلاصه وضعیت محصولات"><div class="radin-product-overview-loading">در حال آماده‌سازی نمای کلی محصولات...</div></section>
      <div class="products-toolbar">
        <label class="field">جست‌وجوی محصول
          <input id="productSearch" type="search" placeholder="نام یا برند محصول را بنویسید...">
        </label>
          <button type="button" class="btn" id="voiceProductSearch" title="جست‌وجوی صوتی">🎙️</button>
        <label class="field">وضعیت موجودی
          <select id="productStockFilter">
            <option value="all">همه محصولات</option>
            <option value="available">دارای موجودی</option>
            <option value="empty">ناموجود</option>
          </select>
        </label>
      </div>
    </section>

    <section class="panel" id="imageStudioPanel" hidden>
      <div class="header"><h2>استودیوی تصویر رادین</h2><button class="btn alt" id="closeImageStudio" type="button">بستن استودیو</button></div>
      <p class="muted">جست‌وجوی عکس محصول، آماده‌سازی تصویر و ساخت خروجی مناسب فروشگاه. عکس جست‌وجوشده را از نظر مدل، رنگ و اصالت با کالای واقعی تطبیق بده.</p>
      <div class="grid">
        <label class="field">نام و مدل دقیق محصول برای جست‌وجو<input id="studioSearchQuery" placeholder="مثلاً Samsung 25W USB-C charger EP-TA800"></label>
        <div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap">
          <button type="button" class="btn" id="studioGoogleSearch">جست‌وجوی عکس در وب</button>
          <button type="button" class="btn alt" id="studioPexelsSearch">جست‌وجو در Pexels</button>
          <button type="button" class="btn alt" id="studioUnsplashSearch">جست‌وجو در Unsplash</button>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-top:16px">
        <div><label class="field">انتخاب عکس برای ویرایش از گوشی<input id="studioFile" type="file" accept="image/jpeg,image/png,image/webp"></label>
          <canvas id="studioCanvas" width="1200" height="1200" style="width:100%;max-height:420px;object-fit:contain;background:#f3f3f3;border:1px solid #ddd;border-radius:12px"></canvas>
          <div class="muted" id="studioStatus">هنوز تصویری انتخاب نشده است.</div></div>
        <div><label class="field">روشنایی<input id="studioBrightness" type="range" min="50" max="160" value="100"></label>
          <label class="field">کنتراست<input id="studioContrast" type="range" min="50" max="160" value="100"></label>
          <label class="field">بزرگ‌نمایی<input id="studioZoom" type="range" min="60" max="140" value="100"></label>
          <label class="field">پس‌زمینه خروجی<select id="studioBackground"><option value="#ffffff">سفید فروشگاهی</option><option value="#f4f0e8">کرم روشن رادین</option><option value="#eeeeee">خاکستری روشن</option><option value="transparent">شفاف</option></select></label>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn alt" id="studioRotate">چرخش ۹۰ درجه</button><button type="button" class="btn alt" id="studioReset">بازنشانی</button><button type="button" class="btn" id="studioDownload">ذخیره خروجی WebP</button></div>
          <hr><label class="field">اتصال خروجی به محصول<select id="studioTarget"><option value="main">عکس اصلی</option><option value="gallery">عکس گالری</option></select></label>
          <label class="field">انتخاب محصول برای ذخیره تصویر<select id="studioProductId"><option value="">ابتدا محصول را انتخاب کن</option></select></label>
          <button type="button" class="btn" id="studioUpload">بارگذاری خروجی در محصول</button><div class="message" id="studioUploadMessage"></div>
        </div>
      </div>
      <div class="muted">ابزارهای تکمیلی: <a href="https://www.remove.bg/upload" target="_blank" rel="noopener noreferrer">حذف پس‌زمینه در remove.bg</a> · <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ساخت تصویر با هوش مصنوعی</a>. این سرویس‌ها اختیاری‌اند و در حال حاضر به‌صورت مستقل باز می‌شوند؛ آپلود دستی و ویرایش محلی بدون آن‌ها فعال می‌ماند. عکس واقعی محصول را از تصویر تبلیغاتی تولیدشده جدا نگه دار.</div>
    </section>
    <section class="panel" id="newProductPanel" hidden>
      <div class="header">
        <h2>ثبت محصول جدید</h2>
        <button class="btn alt" id="closeProductForm" type="button">بستن</button>
      </div>
      <form id="productForm">
        <h3>مشخصات محصول</h3>
        <div class="grid">
          <label class="field">نام محصول *
            <input name="name" required maxlength="180" placeholder="مثلاً هندزفری سیم‌دار">
          </label>
          <label class="field">برند
            <input name="brand" maxlength="120" placeholder="مثلاً سامسونگ">
          </label>
        </div>
        <label class="field">دسته‌بندی
          <select id="productCategory">
            <option value="">بدون دسته‌بندی</option>
          </select>
        </label>
        <label class="field">توضیحات
          <textarea name="description" maxlength="4000"></textarea>
        </label>
        <div class="grid">
          <label class="field">عکس اصلی محصول (فقط یک عکس)<input name="productMainImage" type="file" accept="image/jpeg,image/png,image/webp"></label>
          <label class="field">گالری تصاویر تکمیلی (حداکثر ۴ عکس)<input name="productGalleryImages" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
        </div>
        <p class="muted">عکس اصلی مستقل است؛ چهار عکس دیگر فقط در گالری قرار می‌گیرند. هر عکس حداکثر ۵ مگابایت و مجموع هر بارگذاری حداکثر ۱۵ مگابایت است.</p>
        <h3>تنوع‌ها و موجودی هرکدام</h3>
        <p class="muted">هر رنگ یا مدل را یک ردیف جدا ثبت کن. نام، قیمت و موجودی هر تنوع مستقل است؛ محصول فقط یک‌بار در ویترین نمایش داده می‌شود.</p>
        <div id="newProductVariants">
          <div class="new-product-variant-row" data-variant-row style="border:1px solid #e8e2d9;border-radius:14px;padding:14px;margin:12px 0">
            <div class="header"><strong>تنوع ۱</strong></div>
            <div class="grid">
              <label class="field">عنوان رنگ یا نوع *
                <input name="variantTitle" required value="معمولی" maxlength="120" placeholder="مثلاً سفید">
              </label>
              <label class="field">شناسه کالا (SKU)
                <input name="variantSku" maxlength="80">
              </label>
              <label class="field">بارکد
                <input name="variantBarcode" maxlength="80">
              </label>
              <label class="field">قیمت فروش تکی (تومان) *
                <input name="retailPrice" type="number" min="0" required>
              </label>
              <label class="field">قیمت پایه همکاری نقدی (تومان)
                <input name="wholesalePrice" type="number" min="0" value="0">
              </label>
              <label class="field">قیمت خرید (تومان)
                <input name="purchasePrice" type="number" min="0" value="0">
              </label>
              <label class="field">موجودی همین تنوع
                <input name="stockQuantity" type="number" min="0" value="0">
              </label>
              <label class="field">هشدار کمبود موجودی
                <input name="minimumStock" type="number" min="0" value="3">
              </label>
            </div>
            <button type="button" class="btn alt" data-remove-variant hidden>حذف این تنوع</button>
          </div>
        </div>
        <button type="button" class="btn alt" id="addProductVariant">＋ افزودن رنگ یا تنوع دیگر</button>
        <section class="radin-new-price-guide">
          <div class="radin-new-price-guide-head"><strong>ساختار قیمت‌گذاری هر تنوع</strong><span>۱۷ قیمت فروش</span></div>
          <div class="radin-new-price-guide-grid">
            <div><strong>۱ قیمت</strong><span>خرده‌فروشی</span></div>
            <div><strong>۴ قیمت</strong><span>عمده نقدی؛ پایه و سه پله تعداد</span></div>
            <div><strong>۴ قیمت</strong><span>عمده چکی یک‌ماهه</span></div>
            <div><strong>۴ قیمت</strong><span>عمده چکی دوماهه</span></div>
            <div><strong>۴ قیمت</strong><span>عمده چکی سه‌ماهه</span></div>
          </div>
          <p>قیمت خرید جدا از قیمت‌های فروش است. قیمت‌های پلکانی عمده پس از ثبت هر تنوع، با تنظیمات قیمت‌گذاری سرور محاسبه می‌شوند.</p>
        </section>
        <section class="radin-warranty-fields">
          <h3>ضمانت محصول</h3>
          <label class="field">
            <span>وضعیت ضمانت</span>
            <select name="warrantyEnabled" id="newProductWarranty">
              <option value="false">فاقد ضمانت</option>
              <option value="true">دارای ضمانت</option>
            </select>
          </label>
          <div class="grid" id="newProductWarrantyDetails" hidden>
            <label class="field">مدت ضمانت (ماه)
              <input name="warrantyMonths" type="number" min="1" max="120" value="12">
            </label>
            <label class="field">شرایط ضمانت
              <input name="warrantyTerms" maxlength="1000" placeholder="مثلاً ضمانت تعویض">
            </label>
          </div>
        </section>
        <p class="muted">قیمت‌ها به تومان هستند. هر رنگ با موجودی مستقل در یک محصول ثبت می‌شود.</p>
        <button class="btn" id="saveProduct" type="submit">ثبت محصول</button>
        <div id="formMessage" class="message"></div>
      </form>
    </section>

    <section class="panel">
      <div class="header">
        <div>
          <h2>فهرست محصولات</h2>
          <div class="muted">مدیریت کالاها و تصاویر ثبت‌شده</div>
        </div>
        <button class="btn alt" id="refresh" type="button">به‌روزرسانی</button>
      </div>
      <div id="productList" class="muted">در حال دریافت...</div>
    </section>
  `;

  const formPanel=document.getElementById("newProductPanel");
  const studioPanel=document.getElementById("imageStudioPanel");
  document.getElementById("openImageStudio").onclick=()=>{studioPanel.hidden=false;studioPanel.scrollIntoView({behavior:"smooth",block:"start"});};
  document.getElementById("closeImageStudio").onclick=()=>{studioPanel.hidden=true;};
  initRadinImageStudio();
  document.getElementById("openProductForm").onclick=()=>{
    formPanel.hidden=false;
    formPanel.scrollIntoView({behavior:"smooth",block:"start"});
  };
  document.getElementById("closeProductForm").onclick=()=>{
    formPanel.hidden=true;
  };

  const warrantySelect = document.getElementById("newProductWarranty");
  const warrantyDetails = document.getElementById("newProductWarrantyDetails");
  warrantySelect.addEventListener("change", () => {
    warrantyDetails.hidden = warrantySelect.value !== "true";
  });
  document.getElementById("productForm").onsubmit=saveProduct;
  const productForm=document.getElementById("productForm");
  productForm.querySelectorAll("label.field").forEach(label=>{
    const control=label.querySelector("input,select,textarea");
    if(!control)return;
    const wrapper=document.createElement("div");
    wrapper.className="new-product-editable-field";
    label.parentNode.insertBefore(wrapper,label);
    wrapper.appendChild(label);
    const editButton=document.createElement("button");
    editButton.type="button";
    editButton.className="btn alt new-product-field-edit";
    editButton.dataset.newProductFieldEdit="true";
    editButton.textContent="✎ ویرایش";
    editButton.setAttribute("aria-label","ویرایش فیلد "+label.textContent.trim().slice(0,90));
    editButton.setAttribute("aria-pressed","false");
    wrapper.appendChild(editButton);
  });
  productForm.addEventListener("click",event=>{
    const editButton=event.target.closest("[data-new-product-field-edit]");
    if(!editButton)return;
    const wrapper=editButton.closest(".new-product-editable-field");
    const control=wrapper?.querySelector("input,select,textarea");
    if(!control)return;
    control.focus();
    if(control instanceof HTMLInputElement && control.type!=="file" && control.type!=="range"){
      try{control.select();}catch{}
    }
    editButton.classList.add("is-active");
    editButton.setAttribute("aria-pressed","true");
  });
  const variantHost=document.getElementById("newProductVariants");
  document.getElementById("addProductVariant").onclick=()=>{
    const first=variantHost.querySelector("[data-variant-row]");
    const row=first.cloneNode(true);
    row.querySelectorAll("input").forEach(input=>{
      if(input.name==="variantTitle")input.value="";
      else if(input.name==="minimumStock")input.value="3";
      else input.value=input.type==="number"?"0":"";
    });
    row.querySelector(".header strong").textContent="تنوع "+(variantHost.querySelectorAll("[data-variant-row]").length+1);
    row.querySelector("[data-remove-variant]").hidden=false;
    variantHost.appendChild(row);
  };
  variantHost.addEventListener("click",event=>{
    const remove=event.target.closest("[data-remove-variant]");
    if(!remove)return;
    remove.closest("[data-variant-row]").remove();
    Array.from(variantHost.querySelectorAll("[data-variant-row]")).forEach((row,index)=>{
      row.querySelector(".header strong").textContent="تنوع "+(index+1);
      row.querySelector("[data-remove-variant]").hidden=index===0;
    });
  });
  document.getElementById("refresh").onclick=loadProducts;

  try{
    await loadCategories();
    fillProductCategorySelect();
  }catch(e){
    document.getElementById("formMessage").textContent="دسته‌بندی‌ها بارگذاری نشد: "+e.message;
  }

  await loadProducts();
}

function fillProductCategorySelect(){
 const select=document.getElementById("productCategory");
 if(!select)return;

 select.innerHTML='<option value="">بدون دسته‌بندی</option>'+
 flatCategories().map(({category,depth})=>
  `<option value="${esc(category.id)}">${"　".repeat(depth)}${depth?"↳ ":""}${esc(category.name)}</option>`
 ).join("");
}

async function uploadProductImageFiles(files){
 const form=new FormData();
 files.forEach(file=>form.append("images",file));
 const response=await fetch(API+"/admin/uploads/product-images",{method:"POST",headers:{Authorization:"Bearer "+token},body:form});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(result.message||"بارگذاری عکس انجام نشد.");
 const urls=(result.images||[]).map(image=>image.url).filter(Boolean);
 if(urls.length!==files.length)throw Error("تعداد عکس‌های ذخیره‌شده با تعداد انتخابی برابر نیست.");
 return urls;
}

async function saveProduct(e){
 e.preventDefault();
 const f=e.currentTarget;
 const v=new FormData(f);
 const btn=document.getElementById("saveProduct");
 const msg=document.getElementById("formMessage");

 const mainImageFile=f.querySelector('input[name="productMainImage"]')?.files?.[0]||null;
 const galleryImageFiles=Array.from(f.querySelector('input[name="productGalleryImages"]')?.files||[]);
 const imageFiles=[...(mainImageFile?[mainImageFile]:[]),...galleryImageFiles];
 if(galleryImageFiles.length>4){msg.textContent="حداکثر ۴ عکس برای گالری مجاز است.";return;}
 if(imageFiles.some(file=>file.size>5*1024*1024)){msg.textContent="حجم هر عکس نباید بیشتر از ۵ مگابایت باشد.";return;}
 if(imageFiles.reduce((sum,file)=>sum+file.size,0)>15*1024*1024){msg.textContent="حجم مجموع عکس‌ها نباید بیشتر از ۱۵ مگابایت باشد.";return;}

 const warrantyEnabled = v.get("warrantyEnabled") === "true";
 const warrantyMonths = warrantyEnabled ? Number(v.get("warrantyMonths")) : null;
 if (warrantyEnabled && (!Number.isInteger(warrantyMonths) || warrantyMonths < 1 || warrantyMonths > 120)) {
   msg.textContent = "مدت ضمانت باید بین ۱ تا ۱۲۰ ماه باشد.";
   return;
 }
 const warrantyTerms = warrantyEnabled ? String(v.get("warrantyTerms") || "").trim() || null : null;
 const variants=[];
 for(const [index,row] of Array.from(f.querySelectorAll("[data-variant-row]")).entries()){
  const get=name=>row.querySelector('[name="'+name+'"]')?.value??"";
  const title=String(get("variantTitle")).trim();
  if(!title){msg.textContent="عنوان رنگ یا تنوع در ردیف "+(index+1)+" الزامی است.";return;}
  const number=name=>Number(get(name)||0);
  const fields=["retailPrice","wholesalePrice","purchasePrice","stockQuantity","minimumStock"];
  const nums=fields.map(number);
  if(nums.some(n=>!Number.isSafeInteger(n)||n<0)){
   msg.textContent="قیمت و موجودی ردیف "+(index+1)+" باید عدد صحیح و غیرمنفی باشد.";
   return;
  }
  variants.push({
   title,
   sku:String(get("variantSku")).trim()||null,
   barcode:String(get("variantBarcode")).trim()||null,
   retailPrice:nums[0],
   wholesalePrice:nums[1],
   purchasePrice:nums[2],
   stockQuantity:nums[3],
   minimumStock:nums[4],
   warrantyEnabled,
   warrantyMonths,
   warrantyTerms
  });
 }
 if(!variants.length){msg.textContent="حداقل یک تنوع برای محصول ثبت کن.";return;}
 if(new Set(variants.map(x=>x.title.toLocaleLowerCase("fa"))).size!==variants.length){
  msg.textContent="عنوان رنگ یا تنوع تکراری است؛ هر رنگ را فقط یک‌بار وارد کن.";return;
 }
 const categoryId=document.getElementById("productCategory").value||null;
 const payload={
  name:String(v.get("name")).trim(),
  brand:String(v.get("brand")||"").trim()||null,
  description:String(v.get("description")||"").trim()||null,
  categoryId,
  variants
 };

 btn.disabled=true;
 btn.textContent="در حال ثبت...";
 msg.textContent="در حال ثبت محصول و "+variants.length+" تنوع...";
 try{
  const d=await api("/admin/products",{method:"POST",body:JSON.stringify(payload)});
  let imageMessage="";
  if(imageFiles.length){
   msg.textContent="محصول ثبت شد؛ در حال بارگذاری تصاویر جداگانه...";
   try{
    if(mainImageFile){
     const mainUrls=await uploadProductImageFiles([mainImageFile]);
     await api("/admin/products/"+encodeURIComponent(d.id),{method:"PATCH",body:JSON.stringify({imageUrl:mainUrls[0]})});
    }
    if(galleryImageFiles.length){
     const galleryUrls=await uploadProductImageFiles(galleryImageFiles);
     await api("/admin/products/"+encodeURIComponent(d.id),{method:"PATCH",body:JSON.stringify({images:galleryUrls})});
    }
    imageMessage=" عکس اصلی و گالری به‌صورت جداگانه ذخیره شدند.";
   }catch(imageError){
    imageMessage=" محصول ثبت شد، اما بخشی از تصاویر کامل نشد: "+imageError.message+"؛ از مدیریت تصاویر دوباره تلاش کن.";
   }
  }
  f.reset();
  document.getElementById("productCategory").value="";
  const variantHost=document.getElementById("newProductVariants");
  const rows=Array.from(variantHost.querySelectorAll("[data-variant-row]"));
  rows.slice(1).forEach(row=>row.remove());
  const first=variantHost.querySelector("[data-variant-row]");
  first.querySelector('[name="variantTitle"]').value="معمولی";
  first.querySelector('[name="wholesalePrice"]').value=0;
  first.querySelector('[name="purchasePrice"]').value=0;
  first.querySelector('[name="stockQuantity"]').value=0;
  first.querySelector('[name="minimumStock"]').value=3;
  first.querySelector("[data-remove-variant]").hidden=true;
  f.elements.warrantyEnabled.value="false";
  f.elements.warrantyMonths.value="12";
  f.elements.warrantyTerms.value="";
  document.getElementById("newProductWarrantyDetails").hidden=true;
  msg.textContent="محصول «"+d.name+"» و "+variants.length+" تنوع آن با موفقیت ثبت شد."+imageMessage;
  await loadProducts();
 }catch(err){
  msg.textContent="ثبت محصول انجام نشد: "+err.message;
 }finally{
  btn.disabled=false;
  btn.textContent="ثبت محصول";
 }
}

async function updateProductDetails(productId, variantId, product, variant, form){
  const values = new FormData(form);
  const number = key => {
    const value = Number(values.get(key));
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error("قیمت‌ها باید عدد صحیح و غیرمنفی باشند.");
    }
    return value;
  };

  const productData = {
    name: String(values.get("name")).trim(),
    brand: String(values.get("brand") || "").trim() || null,
    description: String(values.get("description") || "").trim() || null,
    categoryId: String(values.get("categoryId") || "") || null
  };
  if (!productData.name) throw new Error("نام محصول الزامی است.");

  const warrantyEnabled = values.get("warrantyEnabled") === "true";
  const warrantyMonths = warrantyEnabled ? Number(values.get("warrantyMonths")) : null;
  const warrantyTerms = warrantyEnabled
    ? String(values.get("warrantyTerms") || "").trim() || null
    : null;

  if (warrantyEnabled && (!Number.isInteger(warrantyMonths) || warrantyMonths < 1 || warrantyMonths > 120)) {
    throw new Error("مدت ضمانت باید بین ۱ تا ۱۲۰ ماه باشد.");
  }

  const variantData = {
    warrantyEnabled,
    warrantyMonths,
    warrantyTerms,
    title: String(values.get("title")).trim(),
    sku: String(values.get("sku") || "").trim() || null,
    barcode: String(values.get("barcode") || "").trim() || null,
    retailPrice: number("retailPrice"),
    wholesalePrice: number("wholesalePrice"),
    purchasePrice: number("purchasePrice"),
    minimumStock: number("minimumStock")
  };
  const stockQuantity = number("stockQuantity");
  const currentStock = Number(form.dataset.currentStock);
  const stockAdjustmentReason = String(values.get("stockAdjustmentReason") || "").trim();
  if (!Number.isSafeInteger(currentStock) || currentStock < 0) {
    throw new Error("موجودی فعلی معتبر نیست؛ فهرست محصولات را تازه‌سازی کن.");
  }
  if (stockQuantity !== currentStock && stockAdjustmentReason.length < 3) {
    throw new Error("برای اصلاح موجودی، علت را حداقل با ۳ حرف وارد کن.");
  }
  if (!variantData.title) throw new Error("عنوان تنوع الزامی است.");

  await api("/admin/products/" + encodeURIComponent(productId), {
    method: "PATCH",
    body: JSON.stringify(productData)
  });
  await api("/admin/variants/" + encodeURIComponent(variantId), {
    method: "PATCH",
    body: JSON.stringify(variantData)
  });
  if (stockQuantity !== currentStock) {
    await api("/admin/variants/" + encodeURIComponent(variantId) + "/stock-movements", {
      method: "POST",
      body: JSON.stringify({
        type: "ADJUSTMENT",
        quantity: stockQuantity,
        reason: stockAdjustmentReason
      })
    });
  }
}

async function loadProducts(){
 const host=document.getElementById("productList");
 if(!host)return;
 host.textContent="در حال دریافت محصولات...";
 try{
  const d=await api("/admin/products");
  const a=Array.isArray(d)?d:(d.products||[]);
  const overview=document.getElementById("productOverviewStats");
  if(overview){
    const activeProducts=a.filter(p=>p.isActive!==false);
    const activeVariants=activeProducts.flatMap(p=>(p.variants||[]).filter(v=>v.isActive!==false));
    const availableUnits=activeVariants.reduce((sum,v)=>sum+Math.max(0,Number(v.stockQuantity||0)-Number(v.reservedQuantity||0)),0);
    const lowStock=activeVariants.filter(v=>Math.max(0,Number(v.stockQuantity||0)-Number(v.reservedQuantity||0))<=Number(v.minimumStock??3)).length;
    const missingImages=activeProducts.filter(p=>!p.imageUrl).length;
    const metric=(label,value,detail,icon,tone)=>'<article class="radin-product-metric '+tone+'"><span class="radin-product-metric-icon" aria-hidden="true">'+icon+'</span><div><small>'+label+'</small><strong>'+quantity(value)+'</strong><span>'+detail+'</span></div></article>';
    overview.innerHTML=[
      metric("محصولات فعال",activeProducts.length,"کالاهای فعال در ویترین","▦","sand"),
      metric("تنوع‌های فعال",activeVariants.length,"رنگ‌ها و مدل‌های قابل فروش","◇","violet"),
      metric("موجودی قابل فروش",availableUnits,"پس از کسر رزروها","▤","mint"),
      metric("نیازمند بررسی موجودی",lowStock,"تنوع در حد هشدار یا کمتر","!","rose"),
      metric("بدون تصویر اصلی",missingImages,"نیازمند تکمیل تصویر کالا","▧","blue")
    ].join("");
  }
  const studioProductSelect=document.getElementById("studioProductId");
  if(studioProductSelect){const selected=studioProductSelect.value;studioProductSelect.innerHTML='<option value="">انتخاب محصول</option>'+a.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");if(a.some(p=>p.id===selected))studioProductSelect.value=selected;}
  const hero=document.getElementById("productHeroVisual");
  if(hero){
    const heroProducts=a.filter(p=>p.imageUrl).slice(0,3);
    hero.innerHTML=heroProducts.length
      ? '<div class="products-hero-copy"><span class="products-hero-kicker">RADIN · PRODUCT CONTROL</span><strong>همه‌چیزِ هر کالا،<br>در دسترس و قابل مدیریت</strong><small>قیمت، موجودی، تنوع و تصاویر؛ یکجا و روشن.</small></div><div class="products-hero-gallery">'+heroProducts.map((p,index)=>'<figure class="products-hero-product hero-product-'+index+'"><img src="'+esc(p.imageUrl)+'" alt="'+esc(p.name)+'" loading="lazy"><figcaption>'+esc(p.name)+'</figcaption></figure>').join("")+'</div>'
      : '<div class="products-hero-copy"><span class="products-hero-kicker">RADIN · PRODUCT CONTROL</span><strong>مدیریت حرفه‌ای محصولات رادین</strong><small>قیمت، موجودی، تنوع و تصاویر؛ یکجا و روشن.</small></div><div class="products-hero-orbit" aria-hidden="true"><span></span><i></i></div>';
  }
  if(!a.length){host.textContent="هنوز محصولی ثبت نشده است.";return}
  const searchInput=document.getElementById("productSearch");
    const stockFilter=document.getElementById("productStockFilter");
  let activeFolderId=null;
function folderIcon(name) {
 const n=String(name||"");
 let paths;
 if(/موبایل|گوشی|تلفن/.test(n)) paths='<rect x="20" y="7" width="24" height="50" rx="5"/><path d="M27 13h10M29 50h6"/><circle cx="32" cy="45" r="1"/>';
 else if(/کامپیوتر|لپ.?تاپ|سخت.?افزار/.test(n)) paths='<rect x="11" y="10" width="42" height="31" rx="4"/><path d="M6 49h52l-5 5H11zM25 47h14"/>';
 else if(/کنسول|بازی|گیم/.test(n)) paths='<path d="M17 23h30a9 9 0 0 1 8 12l-3 10a5 5 0 0 1-8 2l-7-6H27l-7 6a5 5 0 0 1-8-2L9 35a9 9 0 0 1 8-12Z"/><path d="M21 30v10m-5-5h10m17-3h.1m6 7h.1"/>';
 else if(/دوربین|نظارتی|مداربسته/.test(n)) paths='<path d="M10 24h34l9 8-9 8H10z"/><circle cx="31" cy="32" r="8"/><path d="M17 40 13 52h24l-4-12M44 24l5-8"/>';
 else if(/شبکه|مودم|روتر/.test(n)) paths='<circle cx="32" cy="14" r="5"/><circle cx="13" cy="47" r="5"/><circle cx="51" cy="47" r="5"/><path d="m29 19-13 23m19-23 13 23M18 47h28"/><path d="M26 14h-7m26 0h-7"/>';
 else if(/کابل|شارژر|برق/.test(n)) paths='<path d="M24 10v15m16-15v15M19 25h26v8a13 13 0 0 1-13 13v8"/><path d="M28 10v8m8-8v8"/>';
 else if(/صدا|هدفون|هندزفری|اسپیکر/.test(n)) paths='<path d="M12 34v-5a20 20 0 0 1 40 0v5"/><rect x="9" y="31" width="10" height="19" rx="4"/><rect x="45" y="31" width="10" height="19" rx="4"/><path d="M45 49c-2 5-7 7-14 7"/>';
 else if(/باتری|یو.?پی.?اس/.test(n)) paths='<rect x="13" y="18" width="38" height="34" rx="5"/><path d="M25 18v-5h14v5m-8 8-6 11h8l-3 9 10-14h-8l3-6"/>';
 else paths='<path d="M32 7 37 23 53 28 37 33 32 49 27 33 11 28 27 23z"/><path d="m49 43 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>';
 return '<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
}
  let folderHost=document.getElementById("productFolders");
  if(!folderHost){
    folderHost=document.createElement("div");
    folderHost.id="productFolders";
    host.parentNode.insertBefore(folderHost,host);
  }
  folderHost.onclick=event=>{
  if(event.target.closest("[data-product-folder-root]")){activeFolderId=null;renderFilteredProducts();return;}
  if(event.target.closest("[data-product-folder-back]")){const current=categories.find(c=>c.id===activeFolderId);activeFolderId=current?.parentId||null;renderFilteredProducts();return;}
  const btn=event.target.closest("[data-open-product-folder]");
  if(btn){activeFolderId=btn.dataset.openProductFolder;renderFilteredProducts();}
 };
    const renderFilteredProducts=()=>{
      const query=normalizeSearchText(searchInput?.value||"");
      const stock=stockFilter?.value||"all";
      const filtered=a.filter(p=>{
        const category=categories.find(c=>c.id===(p.categoryId||p.category?.id));
          const searchable=[
            p.name,p.brand,p.description,p.category?.name,category?.name,
            ...(p.variants||[]).flatMap(v=>[v.title,v.sku,v.description])
          ].join(" ");
          const productText=normalizeSearchText(searchable);
        const totalStock=(p.variants||[]).filter(v=>v.isActive!==false).reduce((sum,v)=>sum+Number(v.stockQuantity||0),0);
        const matchesText=!query||query.split(" ").filter(Boolean).every(word=>productText.includes(word));
        const matchesStock=stock==="all"||(stock==="available"&&totalStock>0)||(stock==="empty"&&totalStock<=0);
        return matchesText&&matchesStock;
      });
   const belongs=(product,id)=>{
    let node=categories.find(c=>c.id===(product.categoryId||product.category?.id));
    while(node){if(node.id===id)return true;node=categories.find(c=>c.id===node.parentId);}
    return false;
   };
   const folders=categories.filter(c=>(c.parentId||null)===(activeFolderId||null)&&c.isActive!==false);
   const path=[];
   let current=categories.find(c=>c.id===activeFolderId);
   while(current){path.unshift(current);current=categories.find(c=>c.id===current.parentId);}
   folderHost.innerHTML=query?'':'<div class="folder-breadcrumb">'+(activeFolderId?'<button type="button" data-product-folder-back>← بازگشت</button>':'')+'<button type="button" data-product-folder-root>همه پوشه‌ها</button>'+path.map(c=>'<span>‹</span><button type="button" data-open-product-folder="'+esc(c.id)+'">'+esc(c.name)+'</button>').join('')+'</div><div class="product-folder-grid">'+folders.map(c=>'<button type="button" class="product-folder" data-open-product-folder="'+esc(c.id)+'"><span class="folder-icon">'+folderIcon(c.name)+'</span><span class="folder-info"><strong>'+esc(c.name)+'</strong><small>'+categories.filter(x=>x.parentId===c.id&&x.isActive!==false).length+' زیرمجموعه · '+quantity(filtered.filter(p=>belongs(p,c.id)).length)+' محصول</small><span class="folder-open-hint">مشاهده محصولات <b aria-hidden="true">←</b></span></span></button>').join('')+'</div>';
   const visibleProducts=query?filtered:activeFolderId?filtered.filter(p=>(p.categoryId||p.category?.id)===activeFolderId):filtered.filter(p=>!(p.categoryId||p.category?.id));
   const canReorder=!query&&stock==="all";

      if(!visibleProducts.length){
        host.innerHTML=query?'<div class="muted">محصولی با این شرایط پیدا نشد.</div>':'<div class="muted">برای مشاهده محصولات، پوشه موردنظر را باز کنید.</div>';
        return;
      }
      host.innerHTML=visibleProducts.map((p,index)=>`
   <article class="item product-card">
            <div class="product-card-head">
  <div class="product-card-thumb">
    ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">` : '<span>بدون تصویر</span>'}
  </div>
  <div class="product-card-info">
    <strong>${esc(p.name)}</strong>
    <div class="muted">${esc(p.brand||"برند ثبت نشده")}</div>
    <div class="product-card-stats">
      ${(p.variants||[]).map(v=>`<div class="product-variant-summary ${v.isActive===false?"is-inactive":""}"><strong>${esc(v.title||"تنوع بدون عنوان")}</strong><div class="product-variant-summary-prices"><span class="price-retail">فروش: ${money(v.retailPrice)}</span><span class="price-wholesale">عمده: ${money(v.wholesalePrice)}</span><span class="price-cost">خرید: ${money(v.purchasePrice)}</span><span class="stock-chip">موجودی: ${quantity(v.stockQuantity)} عدد</span></div><div class="product-variant-summary-actions"><button type="button" class="btn alt" data-open-variant-editor="${esc(p.id)}" data-variant-id="${esc(v.id)}">✎ ویرایش این تنوع</button><button type="button" class="btn danger" data-toggle-variant-active="${esc(v.id)}" data-next-active="${v.isActive===false?"true":"false"}">${v.isActive===false?"بازگردانی تنوع":"حذف امن تنوع"}</button></div></div>`).join("")}
    </div>
  </div>
</div>
<div class="product-card-actions">
  <span class="product-active-state ${p.isActive===false?"inactive":""}">${p.isActive===false?"غیرفعال":"فعال در ویترین"}</span>
  <button type="button" class="btn alt product-edit-action" data-open-product-details="${esc(p.id)}" aria-label="ویرایش ${esc(p.name)}">✎ ویرایش محصول، قیمت و موجودی</button>
  <button type="button" class="btn danger product-delete-action" data-toggle-product-active="${esc(p.id)}" data-next-active="${p.isActive===false?"true":"false"}" aria-label="${p.isActive===false?"بازگردانی":"حذف امن"} ${esc(p.name)}">${p.isActive===false?"↶ بازگردانی محصول":"⌫ حذف امن محصول"}</button>
  ${canReorder?`<button type="button" class="btn alt" data-product-order="${esc(p.id)}" data-direction="UP" ${index===0?"disabled":""}>↑ جابه‌جایی به بالا</button><button type="button" class="btn alt" data-product-order="${esc(p.id)}" data-direction="DOWN" ${index===visibleProducts.length-1?"disabled":""}>↓ جابه‌جایی به پایین</button>`:""}
</div>
<details class="product-details">
  <summary>مدیریت تصاویر، دسته‌بندی و جزئیات</summary>

<section class="product-edit-section">
<h3>ویرایش مشخصات محصول و تنوع‌ها</h3>
<div class="product-edit-forms">
${(p.variants||[]).map(v=>`
<form class="product-edit-form" data-edit-product-form data-product-id="${esc(p.id)}" data-variant-id="${esc(v.id)}" data-current-stock="${esc(v.stockQuantity??0)}">
<strong>مشخصات محصول</strong>
<label class="field">نام محصول<input name="name" required maxlength="180" value="${esc(p.name)}"></label>
<label class="field">برند<input name="brand" maxlength="120" value="${esc(p.brand||"")}"></label>
<label class="field">توضیحات<textarea name="description" maxlength="4000">${esc(p.description||"")}</textarea></label>
<label class="field">دسته‌بندی<select name="categoryId"><option value="">بدون دسته‌بندی</option>${flatCategories().map(({category,depth})=>`<option value="${esc(category.id)}" ${category.id===(p.categoryId||p.category?.id)?"selected":""}>${"　".repeat(depth)}${depth?"↳ ":""}${esc(category.name)}</option>`).join("")}</select></label>
<div class="radin-variant-admin-heading"><strong>تنوع: ${esc(v.title)}</strong><span>${v.isActive===false?"غیرفعال در ویترین":"فعال در ویترین"}</span><button class="btn alt" type="button" data-toggle-variant-active="${esc(v.id)}" data-next-active="${v.isActive===false?"true":"false"}">${v.isActive===false?"↶ بازگردانی تنوع":"⌫ حذف امن تنوع"}</button></div>
<label class="field">عنوان تنوع<input name="title" required maxlength="120" value="${esc(v.title||"")}"></label>
<label class="field">کد داخلی (SKU)<input name="sku" value="${esc(v.sku||"")}"></label>
<label class="field">بارکد<input name="barcode" value="${esc(v.barcode||"")}"></label>
<label class="field">قیمت خرید (تومان)<input name="purchasePrice" type="number" min="0" step="1" required value="${esc(v.purchasePrice||0)}"></label>
<label class="field">قیمت فروش (تومان)<input name="retailPrice" type="number" min="0" step="1" required value="${esc(v.retailPrice||0)}"></label>
<label class="field">قیمت پایه عمده / همکاری (تومان)<input name="wholesalePrice" type="number" min="0" step="1" required value="${esc(v.wholesalePrice||0)}"></label>
<section class="radin-17-price-display">
  <div class="radin-17-price-title">
    <strong>جدول کامل ۱۷ قیمت فروش</strong>
    <span>محاسبه‌شده توسط سرور · فقط‌خواندنی</span>
  </div>
  <div class="radin-17-price-group">
    <h4>خرده‌فروشی</h4>
    <div class="radin-17-price-row"><span>قیمت فروش تکی</span><strong>${money(v.retailPrice)}</strong></div>
  </div>
  <div class="radin-17-price-group">
    <h4>عمده نقدی</h4>
    <div class="radin-17-price-row"><span>قیمت پایه</span><strong>${money(v.wholesalePrice)}</strong></div>
    <div class="radin-17-price-row"><span>۱ تا ۹ عدد</span><strong>${money(v.wholesaleCashTier1Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰ تا ۹۹ عدد</span><strong>${money(v.wholesaleCashTier2Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰۰ عدد به بالا</span><strong>${money(v.wholesaleCashTier3Price)}</strong></div>
  </div>
  <div class="radin-17-price-group">
    <h4>عمده چکی · یک‌ماهه</h4>
    <div class="radin-17-price-row"><span>قیمت پایه</span><strong>${money(v.wholesaleCheque1MonthBasePrice)}</strong></div>
    <div class="radin-17-price-row"><span>۱ تا ۹ عدد</span><strong>${money(v.wholesaleCheque1MonthTier1Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰ تا ۹۹ عدد</span><strong>${money(v.wholesaleCheque1MonthTier2Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰۰ عدد به بالا</span><strong>${money(v.wholesaleCheque1MonthTier3Price)}</strong></div>
  </div>
  <div class="radin-17-price-group">
    <h4>عمده چکی · دوماهه</h4>
    <div class="radin-17-price-row"><span>قیمت پایه</span><strong>${money(v.wholesaleCheque2MonthBasePrice)}</strong></div>
    <div class="radin-17-price-row"><span>۱ تا ۹ عدد</span><strong>${money(v.wholesaleCheque2MonthTier1Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰ تا ۹۹ عدد</span><strong>${money(v.wholesaleCheque2MonthTier2Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰۰ عدد به بالا</span><strong>${money(v.wholesaleCheque2MonthTier3Price)}</strong></div>
  </div>
  <div class="radin-17-price-group">
    <h4>عمده چکی · سه‌ماهه</h4>
    <div class="radin-17-price-row"><span>قیمت پایه</span><strong>${money(v.wholesaleCheque3MonthBasePrice)}</strong></div>
    <div class="radin-17-price-row"><span>۱ تا ۹ عدد</span><strong>${money(v.wholesaleCheque3MonthTier1Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰ تا ۹۹ عدد</span><strong>${money(v.wholesaleCheque3MonthTier2Price)}</strong></div>
    <div class="radin-17-price-row"><span>۱۰۰ عدد به بالا</span><strong>${money(v.wholesaleCheque3MonthTier3Price)}</strong></div>
  </div>
  <p class="radin-settings-hint">قیمت پایه عمده از فیلد قابل ویرایش بالای همین فرم کنترل می‌شود. تخفیف پله‌های عمده نقدی و نرخ چک از تنظیمات قیمت‌گذاری رادین قابل تغییر است؛ قیمت‌های این جدول به‌صورت خودکار توسط سرور محاسبه می‌شوند.</p>
  <button type="button" class="btn alt" data-open-pricing-settings>تنظیم درصد پله‌های عمده و نرخ چک</button>
</section>
<section class="radin-warranty-fields">
<h3>مدیریت ضمانت این کالا</h3>
<label class="field">وضعیت ضمانت
<select name="warrantyEnabled">
<option value="false" ${v.warrantyEnabled ? "" : "selected"}>فاقد ضمانت</option>
<option value="true" ${v.warrantyEnabled ? "selected" : ""}>دارای ضمانت</option>
</select>
</label>
<label class="field">مدت ضمانت (ماه)
<input name="warrantyMonths" type="number" min="1" max="120" value="${esc(v.warrantyMonths || 12)}">
</label>
<label class="field">شرایط ضمانت
<input name="warrantyTerms" maxlength="1000" value="${esc(v.warrantyTerms || "")}" placeholder="مثلاً ضمانت تعویض">
</label>
<p class="muted">تغییر این موارد فقط روی فروش‌های بعدی اثر دارد؛ اطلاعات سفارش‌های قبلی محفوظ می‌ماند.</p>
</section>
<label class="field">موجودی نهایی این تنوع<input name="stockQuantity" type="number" min="0" step="1" required value="${esc(v.stockQuantity??0)}"></label>
<label class="field">علت اصلاح موجودی<input name="stockAdjustmentReason" maxlength="300" minlength="3" required value="اصلاح موجودی از فرم ویرایش محصول"></label>
<label class="field">حداقل موجودی برای هشدار<input name="minimumStock" type="number" min="0" step="1" required value="${esc(v.minimumStock??3)}"></label>
<section class="radin-stock-movement-panel" data-stock-panel="${esc(v.id)}" data-reserved="${esc(v.reservedQuantity||0)}">
  <h4>گردش و کنترل موجودی</h4>
  <p>موجودی کل: <strong data-stock-current>${quantity(v.stockQuantity)}</strong> عدد</p>
  <p>موجودی قابل فروش: <strong data-stock-available>${quantity(Math.max(0,Number(v.stockQuantity||0)-Number(v.reservedQuantity||0)))}</strong> عدد</p>
  <label class="field">نوع عملیات
    <select data-stock-type>
      <option value="IN">ورود به انبار</option>
      <option value="OUT">خروج از انبار</option>
      <option value="ADJUSTMENT">اصلاح موجودی نهایی</option>
    </select>
  </label>
  <label class="field">تعداد / موجودی نهایی
    <input data-stock-quantity type="number" min="0" step="1" value="1" required>
  </label>
  <label class="field">علت عملیات
    <input data-stock-reason maxlength="300" minlength="3" placeholder="مثلاً شمارش انبار یا کالای آسیب‌دیده" required>
  </label>
  <button class="btn" type="button" data-stock-submit="${esc(v.id)}">ثبت گردش انبار</button>
  <button class="btn alt" type="button" data-stock-history="${esc(v.id)}">نمایش تاریخچه</button>
  <div class="message" data-stock-message></div>
  <div data-stock-history-list></div>
</section>
<button class="btn" type="submit">ذخیره تغییرات این تنوع</button>
<span class="message" data-edit-message></span>
</form>
`).join("")}
</div>
</section>
<section class="product-add-variant-panel" style="border:1px solid #eadfce;border-radius:12px;padding:14px;margin:14px 0">
 <h3>افزودن رنگ یا تنوع به همین محصول</h3>
 <p class="muted">برای محصول ثبت‌شده هم می‌توانی رنگ تازه اضافه کنی؛ محصول تکراری ساخته نمی‌شود و موجودی رنگ جدید جدا می‌ماند.</p>
 <form data-add-variant-form data-product-id="${esc(p.id)}">
  <div class="grid">
   <label class="field">عنوان رنگ یا نوع *<input name="title" required maxlength="120" placeholder="مثلاً مشکی"></label>
   <label class="field">شناسه کالا (SKU)<input name="sku" maxlength="80"></label>
   <label class="field">بارکد<input name="barcode" maxlength="80"></label>
   <label class="field">قیمت فروش تکی (تومان) *<input name="retailPrice" type="number" min="0" required></label>
   <label class="field">قیمت پایه همکاری (تومان)<input name="wholesalePrice" type="number" min="0" value="0"></label>
   <label class="field">قیمت خرید (تومان)<input name="purchasePrice" type="number" min="0" value="0"></label>
   <label class="field">موجودی اولیه همین تنوع<input name="stockQuantity" type="number" min="0" value="0"></label>
   <label class="field">هشدار کمبود موجودی<input name="minimumStock" type="number" min="0" value="3"></label>
  </div>
  <button class="btn" type="submit">افزودن تنوع به همین محصول</button>
  <span class="message" data-add-variant-message></span>
 </form>
</section>

<div class="image-editor" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px">
 <section class="product-image-entry">
  <h3>عکس اصلی محصول</h3>
  ${p.imageUrl ? `<img data-product-image data-url="${esc(p.imageUrl)}" src="${esc(p.imageUrl)}" alt="${esc(p.name)}" style="width:100%;max-width:220px;height:180px;object-fit:contain;background:#fff;border-radius:10px;display:block;margin:8px 0" loading="lazy"><button type="button" class="btn alt" data-delete-image="${esc(p.id)}" data-image-url="${esc(p.imageUrl)}">حذف از محصول</button>` : '<p class="muted">عکس اصلی هنوز ثبت نشده است.</p>'}
  <label class="field">انتخاب یا جایگزینی عکس اصلی<input type="file" accept="image/jpeg,image/png,image/webp" data-main-image-file></label>
  <button type="button" class="btn" data-upload-main-image="${esc(p.id)}">ذخیره عکس اصلی</button>
  <label class="field">یا نشانی اینترنتی عکس اصلی<input type="url" data-main-image-url value="${esc(p.imageUrl||"")}" placeholder="https://..."></label>
  <button type="button" class="btn alt" data-save-main-image-url="${esc(p.id)}">ذخیره نشانی عکس اصلی</button>
 </section>
 <section class="product-image-entry">
  <h3>گالری تصاویر تکمیلی (${(p.images||[]).length}/۴)</h3>
  <div class="product-image-list">
   ${(p.images||[]).map((url,index)=>`<div style="border:1px solid #ddd;border-radius:10px;padding:10px;margin:8px 0"><strong>عکس گالری ${index+1}</strong><img data-product-image data-url="${esc(url)}" src="${esc(url)}" alt="${esc(p.name)}" style="width:100%;max-width:180px;height:130px;object-fit:contain;background:#fff;border-radius:8px;display:block;margin:8px 0" loading="lazy"><button type="button" class="btn alt" data-move-gallery="${esc(p.id)}" data-gallery-index="${index}" data-direction="up" ${index===0?"disabled":""}>↑ جابه‌جایی به بالا</button><button type="button" class="btn alt" data-move-gallery="${esc(p.id)}" data-gallery-index="${index}" data-direction="down" ${index===(p.images||[]).length-1?"disabled":""}>↓ جابه‌جایی به پایین</button><button type="button" class="btn alt" data-set-main-image="${esc(p.id)}" data-image-url="${esc(url)}">انتقال به عکس اصلی</button><button type="button" class="btn alt" data-delete-image="${esc(p.id)}" data-image-url="${esc(url)}">حذف از محصول</button></div>`).join("")}
  </div>
  <label class="field">افزودن عکس به گالری (حداکثر ۴ عکس)<input type="file" accept="image/jpeg,image/png,image/webp" multiple data-gallery-image-files></label>
  <button type="button" class="btn" data-upload-gallery-images="${esc(p.id)}">افزودن به گالری</button>
 </section>
 <span class="message" data-image-message style="grid-column:1/-1"></span>
</div>
    <p class="muted">برای ساخت زیر‌دسته، والد موردنظر را انتخاب کنید. هر دسته‌ای می‌تواند زیر‌دسته داشته باشد و تعداد سطوح محدود نیست.</p>
     <label class="field">دسته‌بندی محصول
<select data-product-category>
<option value="">بدون دسته‌بندی</option>
${flatCategories().map(({category,depth}) =>
`<option value="${esc(category.id)}" ${category.id===(p.categoryId||p.category?.id)?"selected":""}>${"　".repeat(depth)}${depth?"↳ ":""}${esc(category.name)}</option>`
).join("")}
</select>
</label>
<button type="button" class="btn" data-save-category="${esc(p.id)}">ذخیره دسته‌بندی</button>
<span class="message" data-category-message></span><br>
     ${(p.variants||[]).map(v=>`
      تنوع: ${esc(v.title)} |
      فروش: ${money(v.retailPrice)} |
      همکاری: ${money(v.wholesalePrice)} |
      موجودی: ${quantity(v.stockQuantity)} عدد
     `).join("<br>")}
    </div>
   </details></article>`).join("");
    };
    if(searchInput)searchInput.oninput=renderFilteredProducts;
    const voiceButton=document.getElementById("voiceProductSearch");
    if(voiceButton&&searchInput){
      voiceButton.onclick=()=>{
        const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
        if(!SpeechRecognition){alert("مرورگر شما جست‌وجوی صوتی را پشتیبانی نمی‌کند.");return;}
        const recognition=new SpeechRecognition();
        recognition.lang="fa-IR";
        recognition.interimResults=false;
        recognition.maxAlternatives=1;
        voiceButton.textContent="🎙️ در حال شنیدن";
        voiceButton.disabled=true;
        recognition.onresult=event=>{searchInput.value=event.results[0][0].transcript;renderFilteredProducts();};
        recognition.onerror=()=>alert("تشخیص صدا انجام نشد. اجازه میکروفون را بررسی کنید.");
        recognition.onend=()=>{voiceButton.textContent="🎙️";voiceButton.disabled=false;};
        try{recognition.start();}catch(error){voiceButton.textContent="🎙️";voiceButton.disabled=false;}
      };
    }
    if(stockFilter)stockFilter.onchange=renderFilteredProducts;
    renderFilteredProducts();
      host.onsubmit=async event=>{
  const addForm=event.target.closest("[data-add-variant-form]");
  if(addForm){
    event.preventDefault();
    const button=addForm.querySelector('button[type="submit"]');
    const message=addForm.querySelector("[data-add-variant-message]");
    const values=new FormData(addForm);
    const number=key=>{const value=Number(values.get(key)||0);if(!Number.isSafeInteger(value)||value<0)throw new Error("قیمت و موجودی باید عدد صحیح و غیرمنفی باشند.");return value;};
    const title=String(values.get("title")||"").trim();
    if(!title){message.textContent="عنوان رنگ الزامی است.";return;}
    const product=a.find(item=>item.id===addForm.dataset.productId);
    if((product?.variants||[]).some(item=>normalizeSearchText(item.title)===normalizeSearchText(title))){message.textContent="این رنگ یا عنوان تنوع قبلاً برای محصول ثبت شده است.";return;}
    const payload={title,sku:String(values.get("sku")||"").trim()||null,barcode:String(values.get("barcode")||"").trim()||null,retailPrice:number("retailPrice"),wholesalePrice:number("wholesalePrice"),purchasePrice:number("purchasePrice"),stockQuantity:number("stockQuantity"),minimumStock:number("minimumStock")};
    button.disabled=true;message.textContent="در حال افزودن تنوع...";
    try{
      await api("/admin/products/"+encodeURIComponent(addForm.dataset.productId)+"/variants",{method:"POST",body:JSON.stringify(payload)});
      message.textContent="تنوع جدید به همین محصول اضافه شد.";
      await loadProducts();
    }catch(error){message.textContent="افزودن تنوع انجام نشد: "+error.message;button.disabled=false;}
    return;
  }
  const form=event.target.closest("[data-edit-product-form]");
  if(!form)return;
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  const message=form.querySelector("[data-edit-message]");
  button.disabled=true;
  message.textContent="در حال ذخیره تغییرات...";
  try{
    await updateProductDetails(form.dataset.productId,form.dataset.variantId,null,null,form);
    message.textContent="تغییرات با موفقیت ذخیره شد.";
    await loadProducts();
  }catch(error){
    message.textContent="ذخیره انجام نشد: "+error.message;
    button.disabled=false;
  }
};
host.onclick=async event=>{
const productOrder=event.target.closest("[data-product-order]");
if(productOrder){
 productOrder.disabled=true;
 try{
  const result=await api("/admin/products/reorder",{method:"POST",body:JSON.stringify({productId:productOrder.dataset.productOrder,direction:productOrder.dataset.direction})});
  if(result.moved){
   const currentIndex=visibleProducts.findIndex(item=>item.id===productOrder.dataset.productOrder);
   const neighbor=visibleProducts[currentIndex+(productOrder.dataset.direction==="UP"?-1:1)];
   if(neighbor){
    const sourceIndex=a.findIndex(item=>item.id===productOrder.dataset.productOrder);
    const targetIndex=a.findIndex(item=>item.id===neighbor.id);
    if(sourceIndex>=0&&targetIndex>=0)[a[sourceIndex],a[targetIndex]]=[a[targetIndex],a[sourceIndex]];
   }
   renderFilteredProducts();
  }else{
   await loadProducts();
  }
 }catch(error){
  alert("جابه‌جایی محصول انجام نشد: "+error.message);
  productOrder.disabled=false;
 }
 return;
}
const openVariantEditor=event.target.closest("[data-open-variant-editor]");
if(openVariantEditor){
 const card=openVariantEditor.closest(".product-card");
 const details=card?.querySelector(".product-details");
 if(details){
  details.open=true;
  details.scrollIntoView({behavior:"smooth",block:"start"});
  const form=Array.from(details.querySelectorAll("[data-edit-product-form]")).find(item=>item.dataset.variantId===openVariantEditor.dataset.variantId);
  const field=form?.querySelector('input[name="retailPrice"]');
  if(field)setTimeout(()=>field.focus({preventScroll:true}),250);
 }
 return;
}
const openDetails=event.target.closest("[data-open-product-details]");
if(openDetails){const details=openDetails.closest(".product-card")?.querySelector(".product-details");if(details){details.open=true;details.scrollIntoView({behavior:"smooth",block:"start"});const firstEditor=details.querySelector("[data-edit-product-form] input[name='retailPrice']");if(firstEditor)setTimeout(()=>firstEditor.focus({preventScroll:true}),250);}return;}
const toggleActive=event.target.closest("[data-toggle-product-active]");
if(toggleActive){
 const productId=toggleActive.dataset.toggleProductActive;
 const nextActive=toggleActive.dataset.nextActive==="true";
 const promptText=nextActive?"محصول دوباره در ویترین مشتریان نمایش داده شود؟":"حذف امن محصول: کالا از ویترین مشتریان خارج می‌شود، اما اطلاعات، تنوع‌ها، سفارش‌ها، سوابق حسابداری و گردش انبار حذف نمی‌شوند و امکان بازگردانی وجود دارد. ادامه می‌دهی؟";
 if(!confirm(promptText))return;
 toggleActive.disabled=true;
 try{await api("/admin/products/"+encodeURIComponent(productId),{method:"PATCH",body:JSON.stringify({isActive:nextActive})});await loadProducts();}
 catch(error){alert("تغییر وضعیت محصول انجام نشد: "+error.message);toggleActive.disabled=false;}
 return;
}
const pricingSettingsButton=event.target.closest("[data-open-pricing-settings]");
if(pricingSettingsButton){document.getElementById("pricingTab")?.click();return;}
const toggleVariant=event.target.closest("[data-toggle-variant-active]");
if(toggleVariant){
  const nextActive=toggleVariant.dataset.nextActive==="true";
  const product=a.find(item=>(item.variants||[]).some(variant=>variant.id===toggleVariant.dataset.toggleVariantActive));
  const activeVariants=(product?.variants||[]).filter(variant=>variant.isActive!==false);
  if(!nextActive&&activeVariants.length===1&&!confirm("این آخرین تنوع فعال محصول است. با غیرفعال‌کردن آن، محصول از ویترین مشتریان پنهان می‌شود؛ سوابق و اطلاعات تنوع حفظ می‌شوند. ادامه می‌دهی؟"))return;
  toggleVariant.disabled=true;
  try{
    await api("/admin/variants/"+encodeURIComponent(toggleVariant.dataset.toggleVariantActive),{method:"PATCH",body:JSON.stringify({isActive:nextActive})});
    await loadProducts();
  }catch(error){
    alert("تغییر وضعیت تنوع انجام نشد: "+error.message);
    toggleVariant.disabled=false;
  }
  return;
}
const stockSubmit=event.target.closest("[data-stock-submit]");
if(stockSubmit){
  const panel=stockSubmit.closest("[data-stock-panel]");
  const type=panel.querySelector("[data-stock-type]").value;
  const quantityValue=Number(panel.querySelector("[data-stock-quantity]").value);
  const reason=panel.querySelector("[data-stock-reason]").value.trim();
  const message=panel.querySelector("[data-stock-message]");
  if(!Number.isSafeInteger(quantityValue)||quantityValue<0||(type!=="ADJUSTMENT"&&quantityValue<1)){
    message.textContent="تعداد واردشده معتبر نیست.";return;
  }
  if(reason.length<3){message.textContent="علت عملیات را حداقل با ۳ حرف وارد کن.";return;}
  stockSubmit.disabled=true;
  message.textContent="در حال ثبت گردش...";
  try{
    const result=await api("/admin/variants/"+encodeURIComponent(stockSubmit.dataset.stockSubmit)+"/stock-movements",{
      method:"POST",
      body:JSON.stringify({type,quantity:quantityValue,reason})
    });
    const reserved=Number(panel.dataset.reserved||0);
    panel.querySelector("[data-stock-current]").textContent=quantity(result.stockQuantity);
    panel.querySelector("[data-stock-available]").textContent=quantity(Math.max(0,Number(result.stockQuantity)-reserved));
    panel.querySelector("[data-stock-reason]").value="";
    panel.querySelector("[data-stock-quantity]").value=type==="ADJUSTMENT"?result.stockQuantity:1;
    message.textContent="گردش با موفقیت ثبت شد. موجودی جدید: "+quantity(result.stockQuantity);
    const historyButton=panel.querySelector("[data-stock-history]");
    if(historyButton)historyButton.click();
  }catch(error){
    message.textContent="ثبت انجام نشد: "+error.message;
  }finally{stockSubmit.disabled=false;}
  return;
}
const stockHistory=event.target.closest("[data-stock-history]");
if(stockHistory){
  const panel=stockHistory.closest("[data-stock-panel]");
  const list=panel.querySelector("[data-stock-history-list]");
  const message=panel.querySelector("[data-stock-message]");
  stockHistory.disabled=true;
  list.textContent="در حال دریافت تاریخچه...";
  try{
    const data=await api("/admin/variants/"+encodeURIComponent(stockHistory.dataset.stockHistory)+"/stock-movements?take=50");
    const labels={IN:"ورود به انبار",OUT:"خروج از انبار",ADJUSTMENT:"اصلاح موجودی"};
    const rows=data.movements||[];
    list.innerHTML=rows.length?`<div class="radin-stock-history"><h4>آخرین گردش‌ها</h4><div class="radin-stock-history-list">${rows.map(item=>`
      <article class="item">
        <strong>${esc(labels[item.type]||item.type)}</strong>
        <span>${item.type==="ADJUSTMENT"?"موجودی نهایی":"تعداد"}: ${quantity(item.quantity)}</span>
        <p>${esc(item.reason)}</p>
        <small>${esc(new Date(item.createdAt).toLocaleString("fa-IR"))}</small>
      </article>`).join("")}</div></div>`:"<p class='muted'>برای این تنوع هنوز گردش دستی ثبت نشده است.</p>";
    message.textContent="";
  }catch(error){
    list.textContent="دریافت تاریخچه ناموفق بود: "+error.message;
  }finally{stockHistory.disabled=false;}
  return;
}
const categoryButton=event.target.closest("[data-save-category]");
if(categoryButton){
const item=categoryButton.closest(".item");
const select=item.querySelector("[data-product-category]");
const message=item.querySelector("[data-category-message]");
categoryButton.disabled=true;
message.textContent="در حال ذخیره...";
try{
await api("/admin/products/"+encodeURIComponent(categoryButton.dataset.saveCategory),{
method:"PATCH",
body:JSON.stringify({categoryId:select.value||null})
});
message.textContent="دسته‌بندی با موفقیت تغییر کرد.";
await loadProducts();
}catch(error){
message.textContent="ذخیره انجام نشد: "+error.message;
}finally{categoryButton.disabled=false;}
return;
}
const mainButton=event.target.closest("[data-set-main-image]");
if(mainButton){
 const item=mainButton.closest(".item");
 const message=item.querySelector("[data-image-message]");
 const selectedUrl=mainButton.dataset.imageUrl;
 const currentMain=item.querySelector("[data-main-image-url]")?.value||"";
 const allImages=Array.from(item.querySelectorAll("[data-product-image]")).map(img=>img.dataset.url).filter(url=>url&&url!==currentMain);
 const images=[...new Set(allImages.filter(url=>url!==selectedUrl))].slice(0,4);
 mainButton.disabled=true;
 message.textContent="در حال تغییر تصویر اصلی...";
 try{
  await api("/admin/products/"+encodeURIComponent(mainButton.dataset.setMainImage),{
   method:"PATCH",
   body:JSON.stringify({imageUrl:selectedUrl,images})
  });
  message.textContent="تصویر اصلی تغییر کرد.";
  await loadProducts();
 }catch(error){
  message.textContent="تغییر انجام نشد: "+error.message;
  mainButton.disabled=false;
 }
 return;
}
const moveGalleryButton=event.target.closest("[data-move-gallery]");
if(moveGalleryButton){
 const message=moveGalleryButton.closest(".item").querySelector("[data-image-message]");
 moveGalleryButton.disabled=true;
 try{
  const data=await api("/admin/products"),rows=Array.isArray(data)?data:(data.products||[]),product=rows.find(p=>p.id===moveGalleryButton.dataset.moveGallery);
  if(!product)throw Error("محصول پیدا نشد.");
  const images=[...(product.images||[])],index=Number(moveGalleryButton.dataset.galleryIndex),next=index+(moveGalleryButton.dataset.direction==="up"?-1:1);
  if(next<0||next>=images.length)throw Error("جایگاه انتخابی معتبر نیست.");
  [images[index],images[next]]=[images[next],images[index]];
  await api("/admin/products/"+encodeURIComponent(product.id),{method:"PATCH",body:JSON.stringify({images})});
  message.textContent="ترتیب عکس‌های گالری ذخیره شد.";await loadProducts();
 }catch(error){message.textContent="تغییر ترتیب انجام نشد: "+error.message;moveGalleryButton.disabled=false;}
 return;
}
const deleteButton=event.target.closest("[data-delete-image]");
if(deleteButton){
 const item=deleteButton.closest(".item");
 const message=item.querySelector("[data-image-message]");
 const imageUrl=deleteButton.dataset.imageUrl;
 if(!confirm("این عکس از محصول جدا شود؟ اگر محصول دیگری از آن استفاده کند، فایل اصلی محفوظ می‌ماند. فایل‌های قدیمی داخل مخزن ثابت سایت نیز برای جلوگیری از انتشار ناخواسته حذف نمی‌شوند."))return;
 deleteButton.disabled=true;
 message.textContent="در حال حذف عکس...";
 try{
  const result=await api("/admin/products/"+encodeURIComponent(deleteButton.dataset.deleteImage)+"/images",{
   method:"DELETE",
   body:JSON.stringify({url:imageUrl})
  });
  message.textContent=result.message||"عکس حذف شد.";
  await loadProducts();
 }catch(error){
  message.textContent="حذف انجام نشد: "+error.message;
  deleteButton.disabled=false;
 }
 return;
}
const uploadMainButton=event.target.closest("[data-upload-main-image]");
if(uploadMainButton){
 const item=uploadMainButton.closest(".item"),message=item.querySelector("[data-image-message]"),file=item.querySelector("[data-main-image-file]")?.files?.[0];
 if(!file){message.textContent="یک عکس برای تصویر اصلی انتخاب کن.";return;}
 if(file.size>5*1024*1024){message.textContent="حجم عکس نباید بیشتر از ۵ مگابایت باشد.";return;}
 uploadMainButton.disabled=true;message.textContent="در حال ذخیره عکس اصلی...";
 try{const [url]=await uploadProductImageFiles([file]);await api("/admin/products/"+encodeURIComponent(uploadMainButton.dataset.uploadMainImage),{method:"PATCH",body:JSON.stringify({imageUrl:url})});message.textContent="عکس اصلی با موفقیت ذخیره شد.";await loadProducts();}
 catch(error){message.textContent="ذخیره عکس اصلی انجام نشد: "+error.message;}
 finally{uploadMainButton.disabled=false;}
 return;
}
const uploadGalleryButton=event.target.closest("[data-upload-gallery-images]");
if(uploadGalleryButton){
 const item=uploadGalleryButton.closest(".item"),message=item.querySelector("[data-image-message]"),picker=item.querySelector("[data-gallery-image-files]");
 const files=Array.from(picker?.files||[]),galleryCount=item.querySelectorAll("[data-set-main-image]").length;
 if(!files.length){message.textContent="ابتدا عکس‌های گالری را انتخاب کن.";return;}
 if(galleryCount+files.length>4){message.textContent="گالری هر محصول حداکثر ۴ عکس دارد.";return;}
 if(files.some(file=>file.size>5*1024*1024)){message.textContent="حجم هر عکس نباید بیشتر از ۵ مگابایت باشد.";return;}
 if(files.reduce((sum,file)=>sum+file.size,0)>15*1024*1024){message.textContent="حجم مجموع این بارگذاری نباید بیشتر از ۱۵ مگابایت باشد.";return;}
 uploadGalleryButton.disabled=true;message.textContent="در حال افزودن عکس‌ها به گالری...";
 try{const urls=await uploadProductImageFiles(files);const productData=await api("/admin/products");const rows=Array.isArray(productData)?productData:(productData.products||[]);const product=rows.find(p=>p.id===uploadGalleryButton.dataset.uploadGalleryImages);if(!product)throw Error("محصول پیدا نشد.");const images=[...(product.images||[]),...urls];if(images.length>4)throw Error("گالری هر محصول حداکثر ۴ عکس دارد.");await api("/admin/products/"+encodeURIComponent(product.id),{method:"PATCH",body:JSON.stringify({images})});message.textContent="عکس‌ها به گالری اضافه شدند.";await loadProducts();}
 catch(error){message.textContent="افزودن به گالری انجام نشد: "+error.message;}
 finally{uploadGalleryButton.disabled=false;}
 return;
}
const saveMainUrlButton=event.target.closest("[data-save-main-image-url]");
if(saveMainUrlButton){
 const item=saveMainUrlButton.closest(".item"),message=item.querySelector("[data-image-message]"),url=item.querySelector("[data-main-image-url]").value.trim();
 saveMainUrlButton.disabled=true;
 try{await api("/admin/products/"+encodeURIComponent(saveMainUrlButton.dataset.saveMainImageUrl),{method:"PATCH",body:JSON.stringify({imageUrl:url||null})});message.textContent="نشانی عکس اصلی ذخیره شد.";await loadProducts();}
 catch(error){message.textContent="ذخیره نشانی انجام نشد: "+error.message;}
 finally{saveMainUrlButton.disabled=false;}
 return;
}
const button=event.target.closest("[data-save-image]");
        if(!button)return;
        const item=button.closest(".item");
        const input=item.querySelector("[data-image-url]");
        const message=item.querySelector("[data-image-message]");
        const imageUrl=input.value.trim();
        button.disabled=true;
        message.textContent="در حال ذخیره...";
        try{
          await api("/admin/products/"+encodeURIComponent(button.dataset.saveImage),{
            method:"PATCH",
            body:JSON.stringify({imageUrl:imageUrl||null})
          });
          message.textContent="تصویر با موفقیت ذخیره شد.";
        }catch(error){
          message.textContent="ذخیره انجام نشد: "+error.message;
        }finally{button.disabled=false;}
      };
 }catch(e){
  host.textContent="دریافت محصولات انجام نشد: "+e.message;
 }
}

async function categoriesPage(){
 const main=document.getElementById("main");
 main.innerHTML=`
 <section class="panel">
  <h2>افزودن دسته‌بندی جدید</h2>
  <form id="categoryForm">
   <label class="field">نام دسته‌بندی
    <input name="name" required maxlength="120" placeholder="مثلاً لوازم جانبی موبایل">
   </label>
   <label class="field">نوع دسته‌بندی
    <select name="parentId" id="categoryParent">
     <option value="">دسته اصلی</option>
    </select>
   </label>
   <p class="muted">برای ساخت زیر‌دسته، والد موردنظر را انتخاب کنید. هر دسته‌ای می‌تواند زیر‌دسته داشته باشد و تعداد سطوح محدود نیست.</p>
   <button class="btn" type="submit" id="saveCategory">افزودن دسته</button>
   <div id="categoryMessage" class="message"></div>
  </form>
 </section>
 <section class="panel">
  <div class="header">
   <h2>فهرست دسته‌بندی‌ها</h2>
   <button class="btn alt" id="refreshCategories">به‌روزرسانی</button>
  </div>
  <div id="categoryList" class="muted">در حال دریافت...</div>
 </section>`;

 document.getElementById("categoryForm").onsubmit=saveCategory;
 document.getElementById("refreshCategories").onclick=refreshCategoryList;

 await refreshCategoryList();
}

async function refreshCategoryList(){
 const host=document.getElementById("categoryList");
 if(!host)return;
 host.textContent="در حال دریافت دسته‌بندی‌ها...";

 try{
  await loadCategories();

  const select=document.getElementById("categoryParent");
  if(select){
   select.innerHTML='<option value="">دسته اصلی (بدون والد)</option>'+
   flatCategories()
    .filter(({category})=>category.isActive)
    .map(({category,depth})=>
     `<option value="${esc(category.id)}">${" 　".repeat(depth)}${depth?"↳ ":""}${esc(category.name)}</option>`
    ).join("");
  }

  if(!categories.length){
   host.textContent="هنوز دسته‌بندی‌ای ثبت نشده است.";
   return;
  }

  const visited=new Set();

  function descendantsOf(id){
   const result=new Set();
   let frontier=[id];

   while(frontier.length){
    const next=categories
     .filter(c=>frontier.includes(c.parentId))
     .map(c=>c.id)
     .filter(childId=>!result.has(childId));

    next.forEach(childId=>result.add(childId));
    frontier=next;
   }

   return result;
  }

  function renderBranch(parentId,depth){
   return categories
    .filter(c=>(c.parentId||null)===(parentId||null))
    .sort((a,b)=>(a.sortOrder??0)-(b.sortOrder??0)||a.name.localeCompare(b.name,"fa"))
    .map((c,index,siblings)=>{
     if(visited.has(c.id))return "";
     visited.add(c.id);

     const excluded=descendantsOf(c.id);
     const possibleParents=flatCategories()
      .filter(({category})=>
       category.isActive &&
       category.id!==c.id &&
       !excluded.has(category.id)
      );

     const currentParent=c.parentId
      ?categories.find(item=>item.id===c.parentId)
      :null;

     if(currentParent && !currentParent.isActive &&
        !possibleParents.some(item=>item.category.id===currentParent.id)){
      possibleParents.push({category:currentParent,depth:0});
     }

     const parentOptions=
      '<option value="">بدون دسته مادر</option>'+
      possibleParents.map(({category,depth:parentDepth})=>
       `<option value="${esc(category.id)}" ${category.id===c.parentId?"selected":""}>${"　".repeat(parentDepth)}${esc(category.name)}${category.isActive?"":" (غیرفعال)"}</option>`
      ).join("");

     return `
      <div class="item" style="margin-right:${depth*16}px">
       <div class="header">
        <div>
         <strong>${depth?"↳ ":"📁 "}${esc(c.name)}</strong>
         <div class="muted">${c.isActive?"وضعیت: فعال":"وضعیت: غیرفعال"}</div>
        </div>
        <button class="btn alt" type="button"
         data-toggle-category="${esc(c.id)}">
         ${c.isActive?"غیرفعال‌کردن":"فعال‌سازی"}
        </button>
        <button class="btn alt" type="button" data-category-order="${esc(c.id)}" data-direction="UP" ${index===0?"disabled":""}>↑ جابه‌جایی به بالا</button>
        <button class="btn alt" type="button" data-category-order="${esc(c.id)}" data-direction="DOWN" ${index===siblings.length-1?"disabled":""}>↓ جابه‌جایی به پایین</button>
       </div>

       <details>
        <summary style="cursor:pointer;padding:9px;color:#b85b00">ویرایش دسته</summary>
        <form data-category-edit="${esc(c.id)}">
         <label class="field">نام دسته
          <input name="name" required minlength="2" maxlength="100" value="${esc(c.name)}">
         </label>
         <label class="field">دسته مادر
          <select name="parentId">${parentOptions}</select>
         </label>
         <button class="btn" type="submit">ذخیره تغییرات</button>
        </form>
       </details>

       ${renderBranch(c.id,depth+1)}
      </div>
     `;
    }).join("");
  }

  let tree=renderBranch(null,0);

  categories.forEach(c=>{
   if(!visited.has(c.id)){
    tree+=renderBranch(c.parentId,0);
   }
  });

  host.innerHTML=tree || "دسته‌بندی‌ای برای نمایش وجود ندارد.";

  host.onclick=async(e)=>{
   const reorderButton=e.target.closest("[data-category-order]");
   if(reorderButton){
    reorderButton.disabled=true;
    try{
     await api("/admin/categories/reorder",{method:"POST",body:JSON.stringify({categoryId:reorderButton.dataset.categoryOrder,direction:reorderButton.dataset.direction})});
     await refreshCategoryList();
    }catch(error){
     alert("جابه‌جایی دسته انجام نشد: "+error.message);
     reorderButton.disabled=false;
    }
    return;
   }
   const button=e.target.closest("[data-toggle-category]");
   if(!button)return;

   const category=categories.find(c=>c.id===button.dataset.toggleCategory);
   if(!category)return;

   button.disabled=true;

   try{
    await api("/admin/categories/"+encodeURIComponent(category.id),{
     method:"PATCH",
     body:JSON.stringify({isActive:!category.isActive})
    });
    await refreshCategoryList();
   }catch(err){
    alert("تغییر وضعیت انجام نشد: "+err.message);
    button.disabled=false;
   }
  };

  host.onsubmit=async(e)=>{
   const form=e.target.closest("form[data-category-edit]");
   if(!form)return;

   e.preventDefault();

   const id=form.dataset.categoryEdit;
   const category=categories.find(c=>c.id===id);
   if(!category)return;

   const name=form.elements.name.value.trim();
   const parentId=form.elements.parentId.value||null;
   const changes={};

   if(name!==category.name)changes.name=name;
   if(parentId!==(category.parentId||null))changes.parentId=parentId;

   if(!Object.keys(changes).length){
    alert("تغییری برای ذخیره وجود ندارد.");
    return;
   }

   const button=form.querySelector('button[type="submit"]');
   button.disabled=true;

   try{
    await api("/admin/categories/"+encodeURIComponent(id),{
     method:"PATCH",
     body:JSON.stringify(changes)
    });
    await refreshCategoryList();
   }catch(err){
    alert("ویرایش انجام نشد: "+err.message);
    button.disabled=false;
   }
  };

 }catch(e){
  host.textContent="دریافت دسته‌بندی‌ها انجام نشد: "+e.message;
 }
}

async function saveCategory(e){
 e.preventDefault();
 const f=e.currentTarget;
 const name=f.elements.name.value.trim();
 const parentId=f.elements.parentId.value||null;
 const btn=document.getElementById("saveCategory");
 const msg=document.getElementById("categoryMessage");
 if(!name)return;

 btn.disabled=true;
 btn.textContent="در حال ثبت...";
 msg.textContent="";

 try{
  await api("/admin/categories",{
   method:"POST",
   body:JSON.stringify({name,parentId})
  });
  f.reset();
  msg.textContent="دسته‌بندی «"+name+"» با موفقیت اضافه شد.";
  await refreshCategoryList();
 }catch(err){
  msg.textContent="افزودن دسته انجام نشد: "+err.message;
 }finally{
  btn.disabled=false;
  btn.textContent="افزودن دسته";
 }
}



async function serviceCasesPage(){
 const main=document.getElementById("main");
 if(!main)return;
 const role=currentStaff?.role||"";
 const canAssessService=["OWNER","ORDER_MANAGER","WAREHOUSE"].includes(role);
 const canAssignService=["OWNER","ORDER_MANAGER"].includes(role);
 const canManageService=["OWNER","ORDER_MANAGER","WAREHOUSE"].includes(role);
 const canDeliverService=canManageService;
 const labels={
  NEW:"جدید",RECEIVED:"دریافت دستگاه",DIAGNOSING:"در حال کارشناسی",
  WAITING_FOR_PARTS:"در انتظار قطعه",IN_REPAIR:"در حال تعمیر",
  READY_FOR_DELIVERY:"آماده تحویل",DELIVERED:"تحویل‌شده",
  REJECTED:"ردشده",CANCELLED:"لغوشده"
 };
 const types={
  REPAIR:"تعمیر",WARRANTY_INSPECTION:"بررسی ضمانت",
  REPLACEMENT:"تعویض",TECHNICAL_SUPPORT:"پشتیبانی فنی"
 };
 const transitions={
  NEW:["RECEIVED","CANCELLED"],
  RECEIVED:["DIAGNOSING","REJECTED","CANCELLED"],
  DIAGNOSING:["WAITING_FOR_PARTS","IN_REPAIR","READY_FOR_DELIVERY","REJECTED","CANCELLED"],
  WAITING_FOR_PARTS:["IN_REPAIR","CANCELLED"],
  IN_REPAIR:["WAITING_FOR_PARTS","READY_FOR_DELIVERY","CANCELLED"],
  READY_FOR_DELIVERY:["IN_REPAIR"]
 };
 let items=[],query="",status="",busy=false;
 const date=v=>v?new Date(v).toLocaleString("fa-IR"):"—";
 const svcMoney=v=>{
  try{return new Intl.NumberFormat("fa-IR").format(BigInt(v||0))+" تومان";}
  catch{return money(v);}
 };
 const field=(label,id,placeholder,type="text")=>
  `<label class="field">${label}<input id="${id}" type="${type}" placeholder="${placeholder||""}"></label>`;
 main.innerHTML=`
 <section class="panel" style="max-width:1100px;margin:auto">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
   <div><h2>خدمات پس از فروش</h2><p class="muted">پرونده تعمیر، ضمانت و پشتیبانی</p></div>
   <button class="btn" id="svcNew">+ پرونده جدید</button>
  </div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:18px 0">
   <input id="svcSearch" type="search" placeholder="شماره پرونده، مشتری، موبایل، سریال یا IMEI">
   <select id="svcStatus"><option value="">همه وضعیت‌ها</option>
    ${Object.entries(labels).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}
   </select>
   <button class="btn alt" id="svcRefresh">بروزرسانی</button>
  </div>
  <div id="svcList"><p class="muted">در حال دریافت پرونده‌ها...</p></div>
  <div id="svcCreate"></div><div id="svcDetail"></div>
 </section>`;
 const list=main.querySelector("#svcList");
 const create=main.querySelector("#svcCreate");
 const detail=main.querySelector("#svcDetail");

 function render(){
  if(!items.length){list.innerHTML='<p class="muted">پرونده‌ای پیدا نشد.</p>';return;}
  list.innerHTML=items.map(x=>`
   <article style="border:1px solid var(--border,#ddd);border-radius:12px;padding:13px;margin:9px 0">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
     <strong>${esc(x.caseNumber)} · ${esc(x.title)}</strong>
     <span>${esc(labels[x.status]||x.status)}</span>
    </div>
    <p class="muted">${esc(x.customer?.fullName||"مشتری")} · ${esc(x.customer?.mobile||"")} · ${esc(types[x.type]||x.type)} · ${date(x.createdAt)}</p>
    <button class="btn alt" data-open="${esc(x.id)}">مدیریت پرونده</button>
   </article>`).join("");
 }
 async function load(){
  if(busy)return;
  busy=true;list.innerHTML='<p class="muted">در حال بارگذاری...</p>';
  try{
   const q=new URLSearchParams({take:"100"});
   if(query)q.set("search",query);
   if(status)q.set("status",status);
   const d=await api("/admin/service-cases?"+q.toString());
   items=d.items||[];render();
  }catch(e){list.innerHTML=`<p class="message">${esc(e.message)}</p>`;}
  finally{busy=false;}
 }
 function newForm(){
  create.innerHTML=`
   <div style="border-top:1px solid var(--border,#ddd);margin-top:20px;padding-top:16px">
    <h3>تشکیل پرونده جدید</h3>
    <form id="svcForm">
     ${field("شماره موبایل مشتری","svcMobile","شماره مشتری","tel")}
     ${field("عنوان پرونده","svcTitle","مثلاً تعمیر گوشی")}
     <label class="field">نوع درخواست<select id="svcType">
      ${Object.entries(types).filter(([k])=>!k.startsWith("AUTO_")).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}
     </select></label>
     ${field("شناسه سفارش (اختیاری)","svcOrder","شناسه سفارش")}
     ${field("شناسه قلم سفارش (اختیاری)","svcItem","شناسه قلم سفارش")}
     ${field("شناسه دستگاه (اختیاری)","svcUnit","شناسه دستگاه")}
     <label class="field">شرح مشکل<textarea id="svcComplaint" rows="3" required></textarea></label>
     <button class="btn" type="submit">ثبت پرونده</button>
     <button class="btn alt" type="button" id="svcCancel">انصراف</button>
    </form>
   </div>`;
  create.querySelector("#svcCancel").onclick=()=>create.innerHTML="";
  create.querySelector("#svcForm").onsubmit=async e=>{
   e.preventDefault();const btn=e.submitter;btn.disabled=true;
   try{
    const val=id=>create.querySelector("#"+id).value.trim();
    const body={
     mobile:val("svcMobile"),title:val("svcTitle"),type:val("svcType"),
     customerComplaint:val("svcComplaint"),
     orderId:val("svcOrder")||null,orderItemId:val("svcItem")||null,
     inventoryUnitId:val("svcUnit")||null
    };
    const result=await api("/admin/service-cases",{method:"POST",body:JSON.stringify(body)});
    create.innerHTML=`<p class="message">پرونده ${esc(result.caseNumber||"جدید")} ثبت شد.</p>`;
    await load();
    if(result.id)openCase(result.id);
   }catch(err){alert(err.message);}
   finally{btn.disabled=false;}
  };
 }
 async function openCase(id){
  detail.innerHTML='<p class="muted">در حال دریافت پرونده...</p>';
  try{
   const [x,summary,options]=await Promise.all([
    api("/admin/service-cases/"+encodeURIComponent(id)),
    api("/admin/service-cases/"+encodeURIComponent(id)+"/summary"),
    role==="SELLER"?Promise.resolve({staff:[],variants:[]}):api("/admin/service-case-options")
   ]);
   const staff=options.staff||[];
   const variants=(options.variants||[]).filter(v=>Number(v.stockQuantity)>0);
   const next=transitions[x.status]||[];
   const closed=["DELIVERED","REJECTED","CANCELLED"].includes(x.status);
   detail.innerHTML=`
   <div style="border-top:1px solid var(--border,#ddd);margin-top:20px;padding-top:16px">
    <h3>${esc(x.caseNumber)} · ${esc(x.title)}</h3>
    <p>مشتری: ${esc(x.customer?.fullName||"—")} · ${esc(x.customer?.mobile||"")}</p>
    <p>نوع: ${esc(types[x.type]||x.type)} · وضعیت: <strong>${esc(labels[x.status]||x.status)}</strong></p>
    <p>مسئول فعلی: ${esc(x.assignedTo?.fullName||"تعیین نشده")}</p>
    <p>شرح مشکل: ${esc(x.customerComplaint)}</p>
    ${canAssessService?`<h4>کارشناسی و ضمانت</h4>
    <form id="svcAssessment">
     <label class="field">تشخیص<textarea id="svcDiagnosis" rows="2">${esc(x.diagnosis||"")}</textarea></label>
     <label class="field">نتیجه یا اقدام انجام‌شده<textarea id="svcResolution" rows="2">${esc(x.resolution||"")}</textarea></label>
     <label class="field">وضعیت ضمانت<select id="svcWarranty">
      <option value="">تعیین‌نشده</option>
      <option value="true" ${x.warrantyCovered===true?"selected":""}>شامل ضمانت</option>
      <option value="false" ${x.warrantyCovered===false?"selected":""}>خارج از ضمانت</option>
     </select></label>
     <label class="field">توضیح تصمیم ضمانت<textarea id="svcWarrantyNote" rows="2">${esc(x.warrantyDecisionNote||"")}</textarea></label>
     <label class="field">زمان تقریبی آماده‌شدن<input id="svcEstimate" type="datetime-local" value="${x.estimatedCompletionAt?new Date(x.estimatedCompletionAt).toISOString().slice(0,16):""}"></label>
     <button class="btn" ${closed?"disabled":""}>ذخیره کارشناسی</button>
    </form>`:""}

    ${canAssignService?`<h4>تخصیص مسئول</h4>
    <form id="svcAssign">
     <select id="svcAssignee">
      <option value="">بدون مسئول</option>
      ${staff.map(v=>`<option value="${esc(v.id)}" ${x.assignedToId===v.id?"selected":""}>${esc(v.fullName)} · ${esc(v.role)}</option>`).join("")}
     </select>
     <button class="btn alt" ${closed?"disabled":""}>ثبت مسئول</button>
    </form>`:""}

    ${canManageService?`<h4>تغییر وضعیت</h4>
    <form id="svcStatusForm">
     <select id="svcNextStatus" ${next.length?"":"disabled"}>
      ${next.map(v=>`<option value="${v}">${labels[v]}</option>`).join("")}
     </select>
     <input id="svcStatusNote" placeholder="توضیح تغییر وضعیت (اختیاری)">
     <button class="btn alt" ${next.length?"":"disabled"}>ثبت وضعیت</button>
    </form>`:""}

    ${!closed && canManageService?`
    <h4>ثبت قطعه مصرفی</h4>
    <form id="svcPartForm">
     <select id="svcVariant" required>
      <option value="">انتخاب قطعه موجودی‌دار</option>
      ${variants.map(v=>`<option value="${esc(v.id)}">${esc(v.title)} · موجودی ${quantity(v.stockQuantity)}</option>`).join("")}
     </select>
     <label class="field">تعداد<input id="svcPartQty" type="number" min="1" value="1" required></label>
     <label class="field">قیمت هر واحد برای مشتری<input id="svcPartPrice" type="number" min="0" value="0"></label>
     <input id="svcPartNote" placeholder="توضیح قطعه (اختیاری)">
     <button class="btn alt">ثبت مصرف قطعه</button>
     <p class="muted">فقط قطعات غیرسریالی در این فرم قابل ثبت هستند.</p>
    </form>

    <h4>ثبت اجرت یا هزینه جانبی</h4>
    <form id="svcCostForm">
     <select id="svcCostType"><option value="LABOR">اجرت تعمیر</option><option value="OTHER">هزینه جانبی</option></select>
     <input id="svcCostDesc" required minlength="2" placeholder="شرح هزینه">
     <input id="svcCostAmount" type="number" min="1" required placeholder="مبلغ به تومان">
     <label><input id="svcCostBill" type="checkbox" checked> دریافت از مشتری</label>
     <input id="svcCostNote" placeholder="توضیح (اختیاری)">
     <button class="btn alt">ثبت هزینه</button>
    </form>`:""}

    ${x.status==="READY_FOR_DELIVERY" && canDeliverService?`
    <h4>ثبت رسید تحویل</h4>
    <form id="svcDeliver">
     <input id="svcRecipient" required minlength="2" placeholder="نام تحویل‌گیرنده">
     <input id="svcRecipientMobile" placeholder="شماره موبایل تحویل‌گیرنده">
     <textarea id="svcDeliveryNote" rows="2" placeholder="توضیحات تحویل"></textarea>
     <button class="btn">ثبت تحویل و بستن پرونده</button>
    </form>`:""}

    <h4>خلاصه مالی</h4>
    ${summary.partsCost != null ? `<p>بهای تمام‌شده قطعات: ${svcMoney(summary.partsCost)}</p>` : ""}
    <p>مبلغ قطعات برای مشتری: ${svcMoney(summary.partsCharge)}</p>
    <p>هزینه‌های قابل دریافت: ${svcMoney(summary.extraCharge)}</p>
    <strong>جمع قابل دریافت: ${svcMoney(summary.customerTotal)}</strong>
    <p>دریافت‌شده: ${svcMoney(summary.paidTotal)} · مانده: <strong>${svcMoney(summary.balance)}</strong></p>
    ${(summary.payments||[]).map(p=>`<p class="muted">${svcMoney(p.amount)} · ${{CASH:"نقدی",BANK_TRANSFER:"انتقال بانکی",CARD_TO_CARD:"کارت‌به‌کارت"}[p.method]||p.method} · ${date(p.createdAt)}</p>`).join("")||'<p class="muted">دریافتی ثبت نشده است.</p>'}
    ${!closed && summary.balance!=="0"?`
    <h4>ثبت دریافت وجه</h4>
    <form id="svcPaymentForm">
     <input type="hidden" id="svcPaymentKey" value="${crypto.randomUUID()}">
     <input id="svcPaymentAmount" type="number" min="1" max="${esc(summary.balance)}" step="1" required placeholder="مبلغ دریافتی به تومان">
     <select id="svcPaymentMethod">
      <option value="CASH">نقدی</option>
      <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
      <option value="BANK_TRANSFER">انتقال بانکی</option>
     </select>
     <input id="svcPaymentRef" maxlength="120" placeholder="شماره پیگیری (اختیاری)">
     <input id="svcPaymentNote" maxlength="500" placeholder="توضیح (اختیاری)">
     <button class="btn">ثبت دریافت</button>
     <p class="muted">چک در این فرم ثبت نمی‌شود؛ دریافت فقط پس از وصول واقعی در صندوق یا بانک ثبت خواهد شد.</p>
    </form>`:""}
    <h4>قطعات مصرفی</h4>
    ${(x.parts||[]).map(p=>`<p>${esc(p.variant?.title||"قطعه")} · ${quantity(p.quantity)}${role!=="SELLER" && p.totalCost!=null ? ` · بهای تمام‌شده ${svcMoney(p.totalCost)}` : ""}</p>`).join("")||'<p class="muted">قطعه‌ای ثبت نشده.</p>'}
    <h4>هزینه‌ها</h4>
    ${(x.costs||[]).map(c=>`<p>${esc(c.description)} · ${svcMoney(c.amount)} · ${c.customerCharge?"قابل دریافت":"غیرقابل دریافت از مشتری"}</p>`).join("")||'<p class="muted">هزینه‌ای ثبت نشده.</p>'}
    <h4>رسید تحویل</h4>
    ${x.deliveredAt?`<p>تحویل‌گیرنده: ${esc(x.deliveredToName||"—")} · ${esc(x.deliveredToMobile||"")} · ${date(x.deliveredAt)}</p><p>${esc(x.deliveryNote||"")}</p>`:'<p class="muted">هنوز تحویل ثبت نشده.</p>'}
    <h4>تاریخچه اقدامات</h4>
    ${(x.events||[]).map(v=>`<p class="muted">${date(v.createdAt)} · ${esc(v.title)} ${esc(v.details||"")}</p>`).join("")||'<p class="muted">تاریخچه‌ای ثبت نشده.</p>'}
    <button class="btn alt" id="svcCloseDetail">بستن جزئیات</button>
   </div>`;

   const form=(id,fn)=>detail.querySelector("#"+id)?.addEventListener("submit",async e=>{
    e.preventDefault();const btn=e.submitter;if(btn)btn.disabled=true;
    try{await fn();await load();await openCase(idCase);}
    catch(err){alert(err.message);}
    finally{if(btn)btn.disabled=false;}
   });
   const idCase=id;
   form("svcAssessment",async()=>{
    const val=k=>detail.querySelector("#"+k).value.trim();
    const w=val("svcWarranty");
    await api(`/admin/service-cases/${encodeURIComponent(id)}/assessment`,{
     method:"PATCH",body:JSON.stringify({
      diagnosis:val("svcDiagnosis")||null,resolution:val("svcResolution")||null,
      warrantyCovered:w===""?null:w==="true",
      warrantyDecisionNote:val("svcWarrantyNote")||null,
      estimatedCompletionAt:val("svcEstimate")?new Date(val("svcEstimate")).toISOString():null
     })
    });
   });
   form("svcAssign",async()=>{
    await api(`/admin/service-cases/${encodeURIComponent(id)}/assign`,{
     method:"PATCH",body:JSON.stringify({assignedToId:detail.querySelector("#svcAssignee").value||null})
    });
   });
   form("svcStatusForm",async()=>{
    await api(`/admin/service-cases/${encodeURIComponent(id)}/status`,{
     method:"PATCH",body:JSON.stringify({
      status:detail.querySelector("#svcNextStatus").value,
      note:detail.querySelector("#svcStatusNote").value.trim()||null
     })
    });
   });
   form("svcPartForm",async()=>{
    await api(`/admin/service-cases/${encodeURIComponent(id)}/parts`,{
     method:"POST",body:JSON.stringify({
      variantId:detail.querySelector("#svcVariant").value,
      quantity:Number(detail.querySelector("#svcPartQty").value),
      customerUnitPrice:String(detail.querySelector("#svcPartPrice").value||0),
      note:detail.querySelector("#svcPartNote").value.trim()||null
     })
    });
   });
   form("svcCostForm",async()=>{
    await api(`/admin/service-cases/${encodeURIComponent(id)}/costs`,{
     method:"POST",body:JSON.stringify({
      type:detail.querySelector("#svcCostType").value,
      description:detail.querySelector("#svcCostDesc").value.trim(),
      amount:String(detail.querySelector("#svcCostAmount").value),
      customerCharge:detail.querySelector("#svcCostBill").checked,
      note:detail.querySelector("#svcCostNote").value.trim()||null
     })
    });
   });
   form("svcPaymentForm",async()=>{
    await api(`/admin/service-cases/${encodeURIComponent(id)}/payments`,{
     method:"POST",body:JSON.stringify({
      amount:String(detail.querySelector("#svcPaymentAmount").value),
      idempotencyKey:detail.querySelector("#svcPaymentKey").value,
      method:detail.querySelector("#svcPaymentMethod").value,
      reference:detail.querySelector("#svcPaymentRef").value.trim()||null,
      note:detail.querySelector("#svcPaymentNote").value.trim()||null
     })
    });
   });
   form("svcDeliver",async()=>{
    await api(`/admin/service-cases/${encodeURIComponent(id)}/deliver`,{
     method:"POST",body:JSON.stringify({
      recipientName:detail.querySelector("#svcRecipient").value.trim(),
      recipientMobile:detail.querySelector("#svcRecipientMobile").value.trim()||null,
      note:detail.querySelector("#svcDeliveryNote").value.trim()||null
     })
    });
   });
   detail.querySelector("#svcCloseDetail").onclick=()=>detail.innerHTML="";
  }catch(e){detail.innerHTML=`<p class="message">${esc(e.message)}</p>`;}
 }
 list.onclick=e=>{
  const b=e.target.closest("[data-open]");
  if(b)openCase(b.dataset.open);
 };
 main.querySelector("#svcNew").onclick=newForm;
 main.querySelector("#svcRefresh").onclick=load;
 main.querySelector("#svcSearch").oninput=e=>{
  query=normalizeSearchText(e.target.value);load();
 };
 main.querySelector("#svcStatus").onchange=e=>{status=e.target.value;load();};
 await load();
}

async function customerReturnsPage(){
 const main=document.getElementById("main");
 let returns=[];
 let orders=[];
 let returnOrderPage=1;
 const returnOrderPageSize=20;
 let returnOrderSearch="";
 let returnOrderPagination={page:1,pageSize:returnOrderPageSize,total:0,totalPages:0,hasPreviousPage:false,hasNextPage:false};
 let returnPage=1;
 const returnPageSize=25;
 let returnPagination={page:1,pageSize:returnPageSize,total:0,totalPages:1,hasPreviousPage:false,hasNextPage:false};
 let returnSummary={};
 let creating=false;
 let selectedOrderId="";
 let intakeRequests=[];
 let intakeDraft=null;
 const statusLabels={
  REQUESTED:"درخواست ثبت‌شده",RECEIVED:"کالا دریافت‌شده",
  INSPECTING:"در حال کارشناسی",REVIEWED:"کارشناسی‌شده",
  COMPLETED:"تکمیل‌شده",REJECTED:"ردشده",CANCELLED:"لغوشده"
 };
 const decisionLabels={
  REFUND:"بازپرداخت وجه",STORE_CREDIT:"اعتبار خرید",
  EXCHANGE:"تعویض کالا",NO_REFUND:"بدون بازپرداخت"
 };
 const dispositionLabels={
  RESTOCK:"بازگشت به موجودی سالم",REPAIR:"ارسال برای تعمیر",
  REPLACE:"نیازمند تعویض",SCRAP:"اسقاط",PARTS:"استفاده به‌عنوان قطعه"
 };
 const methodLabels={
  CASH:"نقدی",BANK_TRANSFER:"انتقال بانکی",CARD_TO_CARD:"کارت‌به‌کارت"
 };
 const unitLabel=u=>[
  u.radinUnitCode,
  u.serialNumber,
  u.imei1,
  u.imei2
 ].filter(Boolean).map(esc).join(" | ") || "شناسه ثبت نشده";
 const dateLabel=v=>v?new Date(v).toLocaleString("fa-IR"):"—";
 const field=(label,content)=>`<label class="radin-return-field">${label}${content}</label>`;

 async function load(page=returnPage){
  returnPage=Number.isSafeInteger(page)&&page>0?page:1;
  const r=await api(`/admin/customer-returns?page=${returnPage}&pageSize=${returnPageSize}`);
  returns=Array.isArray(r.returns)?r.returns:[];
  returnPagination=r.pagination||returnPagination;
  returnSummary=r.summary||{};
 }
 async function loadIntakes(){
  intakeRequests=[];
  if(currentStaff?.role!=="OWNER")return;
  const result=await api("/admin/club/feedback?feedbackPage=1&feedbackPageSize=100");
  intakeRequests=(result.items||[]).filter(x=>String(x.title||"").startsWith("[RETURN-REQUEST] "));
 }
 async function loadReturnOrders(page=returnOrderPage,search=returnOrderSearch){
  returnOrderPage=Number.isSafeInteger(page)&&page>0?page:1;
  returnOrderSearch=String(search||"").trim().slice(0,100);
  const params=new URLSearchParams({
   picker:"return",page:String(returnOrderPage),
   pageSize:String(returnOrderPageSize),search:returnOrderSearch
  });
  const result=await api(`/admin/orders?${params.toString()}`);
  orders=Array.isArray(result.items)?result.items:[];
  returnOrderPagination=result.pagination||returnOrderPagination;
  selectedOrderId="";
 }

 function createForm(){
  const order=orders.find(x=>x.id===selectedOrderId);
  return `
   <section class="panel radin-return-create">
    <div class="radin-return-heading">
     <div><h3>ثبت درخواست مرجوعی</h3><p>فقط سفارش‌های تحویل‌شده قابل انتخاب هستند.</p></div>
     <button class="btn alt" type="button" data-return-action="close-create">بستن</button>
    </div>
    <form data-return-create>
     <div class="radin-return-order-picker">
      <label class="radin-return-field">جست‌وجوی سفارش تحویل‌شده
       <input id="returnOrderSearch" type="search" maxlength="100" value="${esc(returnOrderSearch)}" placeholder="شماره سفارش، نام یا شماره موبایل مشتری">
      </label>
      <button class="btn alt" type="button" data-return-action="search-orders">جست‌وجو</button>
      <div class="radin-return-toolbar">
       <button class="btn alt" type="button" data-return-action="previous-order-page" ${returnOrderPagination.hasPreviousPage?"":"disabled"}>سفارش‌های جدیدتر</button>
       <span class="muted">${returnOrderPagination.total.toLocaleString("fa-IR")} سفارش · صفحه ${returnOrderPagination.page.toLocaleString("fa-IR")} از ${returnOrderPagination.totalPages.toLocaleString("fa-IR")}</span>
       <button class="btn alt" type="button" data-return-action="next-order-page" ${returnOrderPagination.hasNextPage?"":"disabled"}>سفارش‌های قدیمی‌تر</button>
      </div>
      ${field("سفارش تحویل‌شده",`
       <select name="orderId" id="returnOrderSelect" required>
        <option value="">انتخاب سفارش از نتایج جست‌وجو</option>
        ${orders.map(o=>`<option value="${esc(o.id)}" ${o.id===selectedOrderId?"selected":""}>
         ${esc(o.orderNumber||o.id)} — ${esc(o.customerName||"مشتری")} — ${money(o.totalAmount)} تومان
        </option>`).join("")}
       </select>`)}
     </div>
     ${intakeDraft?`<p class="radin-return-warning">درخواست مشتری: ${esc(intakeDraft.product||"کالا")} · تعداد درخواستی: ${esc(intakeDraft.quantity||"ثبت‌نشده")}؛ لطفاً قلم و تعداد را با اقلام واقعی سفارش تطبیق دهید.</p>`:""}
     ${field("علت کلی مرجوعی",`<textarea name="reason" required minlength="2" maxlength="500" rows="2" placeholder="علت درخواست مشتری">${esc(intakeDraft?.reason||"")}</textarea>`)}
     ${field("توضیحات تکمیلی (اختیاری)",'<textarea name="note" maxlength="2000" rows="2" placeholder="توضیحات پرونده"></textarea>')}
     <div class="radin-return-items">
      <strong>اقلام سفارش</strong>
      ${!order?'<p class="muted">ابتدا سفارش را انتخاب کنید.</p>':
       (order.items||[]).map(item=>{
        const units=Array.isArray(item.inventoryUnits)?item.inventoryUnits:[];
        const tracked=item.variant?.serialTrackingEnabled===true;
        return `<article class="radin-return-item">
         <strong>${esc(item.productTitle||"کالا")} ${item.variantTitle?"— "+esc(item.variantTitle):""}</strong>
         <div class="muted">تعداد خرید: ${quantity(item.quantity)} | قیمت واحد: ${money(item.unitPrice)} تومان</div>
         ${tracked?`
          <div class="radin-return-unit-list">
           <b>دستگاه‌های فروخته‌شده؛ دستگاه موردنظر را انتخاب کنید:</b>
           ${units.map(u=>`<label class="radin-return-unit">
            <input type="checkbox" name="unit-${esc(item.id)}" value="${esc(u.id)}">
            <span>${unitLabel(u)}</span>
           </label>`).join("")}
           ${units.length===0?'<p class="muted">دستگاه فروخته‌شده قابل انتخاب پیدا نشد.</p>':""}
          </div>`:`
          ${field("تعداد مرجوعی",`<input type="number" name="qty-${esc(item.id)}" min="0" max="${Number(item.quantity)||0}" value="0" step="1">`)}
         `}
         <input type="hidden" name="item-${esc(item.id)}" value="${tracked?"tracked":"plain"}">
        </article>`;
       }).join("")}
     </div>
     <button class="btn" type="submit" ${!order?"disabled":""}>ثبت پرونده مرجوعی</button>
    </form>
   </section>`;
 }

 function inspectForm(r){
  return `<details class="radin-return-details">
   <summary>ثبت نتیجه کارشناسی</summary>
   <form data-return-inspect="${esc(r.id)}">
    <div class="radin-return-items">
     ${(r.items||[]).map(item=>`
      <article class="radin-return-item">
       <strong>${esc(item.orderItem?.productTitle||"کالا")}</strong>
       <div class="muted">تعداد: ${quantity(item.quantity)} | مبلغ: ${money(item.lineTotal)} تومان</div>
       ${item.inventoryUnit?`<div class="muted">شناسه دستگاه: ${unitLabel(item.inventoryUnit)}</div>`:""}
       ${field("نتیجه بررسی کالا",`
        <select name="disp-${esc(item.id)}" required>
         ${Object.entries(dispositionLabels).map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}
        </select>`)}
       ${field("یادداشت کارشناسی",`<input name="note-${esc(item.id)}" maxlength="1500" placeholder="شرح وضعیت کالا">`)}
      </article>`).join("")}
    </div>
    ${field("تصمیم مالی",`
     <select name="decision" required>
      ${Object.entries(decisionLabels).map(([v,l])=>`<option value="${v}">${l}</option>`).join("")}
     </select>`)}
    ${field("مبلغ بازپرداخت (تومان)",'<input name="refundAmount" type="number" min="0" step="1" value="0">')}
    ${field("مبلغ اعتبار خرید (تومان)",'<input name="storeCreditAmount" type="number" min="0" step="1" value="0">')}
    ${field("یادداشت پرونده",'<textarea name="note" rows="2" maxlength="2000"></textarea>')}
    <button class="btn" type="submit">ثبت نتیجه کارشناسی</button>
   </form>
  </details>`;
 }

 function completeForm(r){
  if(r.decision==="EXCHANGE"){
   return '<p class="radin-return-warning">تکمیل تعویض تا زمان اتصال سفارش جایگزین در سیستم ممکن نیست.</p>';
  }
  return `<details class="radin-return-details">
   <summary>تکمیل عملیات انبار و مالی</summary>
   <form data-return-complete="${esc(r.id)}">
    ${r.decision==="REFUND"?`
     ${field("روش بازپرداخت",`
      <select name="refundMethod" required>
       <option value="CASH">نقدی</option>
       <option value="BANK_TRANSFER">انتقال بانکی</option>
       <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
      </select>`)}
     ${field("شماره پیگیری بازپرداخت",'<input name="refundReference" maxlength="200" placeholder="اختیاری">')}
     <p class="radin-return-warning">این مرحله فقط سند بازپرداخت را در انتظار تأیید ثبت می‌کند؛ خروج پول از صندوق یا بانک با تأیید جداگانه مدیر انجام می‌شود.</p>
    `:r.decision==="STORE_CREDIT"?'<p class="muted">اعتبار خرید در حساب مشتری ثبت می‌شود و پرداخت نقدی انجام نمی‌شود.</p>':'<p class="muted">این پرونده بدون بازپرداخت مالی تکمیل می‌شود.</p>'}
    <button class="btn" type="submit">تکمیل پرونده</button>
   </form>
  </details>`;
 }

 function card(r){
  const payment=(r.refundPayments||[]).find(p=>p.type==="REFUND");
  const items=(r.items||[]).map(i=>`
   <div class="radin-return-line">
    <b>${esc(i.orderItem?.productTitle||"کالا")}</b>
    <span>تعداد: ${quantity(i.quantity)} | ${money(i.lineTotal)} تومان</span>
    ${i.inventoryUnit?`<small>شناسه: ${unitLabel(i.inventoryUnit)}</small>`:""}
    ${i.disposition?`<small>نتیجه: ${esc(dispositionLabels[i.disposition]||i.disposition)}</small>`:""}
    ${i.inspectionNote?`<small>یادداشت: ${esc(i.inspectionNote)}</small>`:""}
   </div>`).join("");
  let actions="";
  if(r.status==="REQUESTED"){
   actions=`<button class="btn" data-return-action="receive" data-id="${esc(r.id)}">ثبت دریافت کالا</button>
    <button class="btn alt" data-return-action="cancel" data-id="${esc(r.id)}">لغو درخواست</button>`;
  }else if(r.status==="RECEIVED"||r.status==="INSPECTING"){
   actions=inspectForm(r)+
    `<button class="btn alt" data-return-action="reject" data-id="${esc(r.id)}">رد مرجوعی و تحویل کالا به مشتری</button>`;
  }else if(r.status==="REVIEWED"){
   actions=completeForm(r);
  }else if(r.status==="COMPLETED"&&r.decision==="REFUND"&&payment?.status==="PENDING"){
   actions=`<div class="radin-return-warning">سند بازپرداخت ${money(payment.amount)} تومان در انتظار تأیید مدیر است.</div>
    <button class="btn" data-return-action="confirm-refund" data-id="${esc(r.id)}">تأیید انجام بازپرداخت و ثبت در صندوق/بانک</button>`;
  }
  return `<article class="item radin-return-card">
   <div class="radin-return-top">
    <div><strong>${esc(r.returnNumber||r.id)}</strong>
     <div class="muted">${esc(r.customer?.fullName||"مشتری حضوری")} — ${esc(r.customer?.mobile||"")}</div>
    </div>
    <span class="radin-return-status">${esc(statusLabels[r.status]||r.status)}</span>
   </div>
   <div class="radin-return-meta">
    <span>سفارش: ${esc(r.order?.orderNumber||r.orderId)}</span>
    <span>تاریخ: ${dateLabel(r.createdAt)}</span>
   </div>
   <p><b>علت:</b> ${esc(r.reason||"—")}</p>
   ${r.note?`<p><b>توضیحات:</b> ${esc(r.note)}</p>`:""}
   <div class="radin-return-lines">${items}</div>
   ${r.decision?`<div class="radin-return-finance">
    تصمیم: <b>${esc(decisionLabels[r.decision]||r.decision)}</b>
    ${r.refundAmount&&BigInt(r.refundAmount)>0n?` | بازپرداخت: ${money(r.refundAmount)} تومان`:""}
    ${r.storeCreditAmount&&BigInt(r.storeCreditAmount)>0n?` | اعتبار: ${money(r.storeCreditAmount)} تومان`:""}
   </div>`:""}
   ${payment?`<div class="radin-return-payment">
    سند بازپرداخت: ${money(payment.amount)} تومان — ${esc(methodLabels[payment.method]||payment.method)}
    — وضعیت: ${payment.status==="CONFIRMED"?"تأییدشده":payment.status==="PENDING"?"در انتظار تأیید":"نامشخص"}
    ${payment.reference?` — پیگیری: ${esc(payment.reference)}`:""}
   </div>`:""}
   ${r.creditEntry?`<div class="radin-return-payment">اعتبار ثبت‌شده مشتری: ${money(r.creditEntry.amount)} تومان</div>`:""}
   <div class="radin-return-actions">${actions}</div>
  </article>`;
 }

 function render(){
  main.innerHTML=`
   <section class="panel">
    <div class="radin-return-heading">
     <div><h2>مدیریت مرجوعی مشتریان</h2>
      <p>ثبت درخواست، دریافت کالا، کارشناسی، تعیین تکلیف انبار و تسویه مالی</p>
     </div>
     <button class="btn" data-return-action="new">ثبت مرجوعی جدید</button>
    </div>
    <div class="radin-return-stats">
     <div><b>${returnPagination.total.toLocaleString("fa-IR")}</b><span>کل پرونده‌ها</span></div>
     <div><b>${(returnSummary.REQUESTED||0).toLocaleString("fa-IR")}</b><span>درخواست جدید</span></div>
     <div><b>${((returnSummary.RECEIVED||0)+(returnSummary.INSPECTING||0)).toLocaleString("fa-IR")}</b><span>در انتظار کارشناسی</span></div>
     <div><b>${(returnSummary.REVIEWED||0).toLocaleString("fa-IR")}</b><span>آماده تکمیل</span></div>
    </div>
    <div class="radin-return-toolbar">
     <button class="btn alt" data-return-action="refresh">به‌روزرسانی</button>
     <span class="muted">صفحه ${returnPagination.page.toLocaleString("fa-IR")} از ${returnPagination.totalPages.toLocaleString("fa-IR")}</span>
    </div>
   </section>
   ${currentStaff?.role==="OWNER"?`
   <section class="panel radin-return-intakes">
    <div class="radin-return-heading"><div><h3>درخواست‌های مرجوعی مشتریان</h3><p>درخواست‌ها ابتدا بررسی می‌شوند؛ تبدیل به پرونده رسمی فقط با اقدام مدیر انجام می‌شود.</p></div><button class="btn alt" data-return-action="refresh-intakes">به‌روزرسانی درخواست‌ها</button></div>
    ${intakeRequests.length?intakeRequests.map(x=>{
      const lines=String(x.body||"").split("\n");
      const line=key=>lines.find(v=>v.startsWith(key))||"";
      return `<article class="radin-return-item"><strong>${esc(String(x.title||"").replace("[RETURN-REQUEST] ",""))}</strong>
       <p>${esc(x.customer?.fullName||"مشتری")} · ${esc(x.customer?.mobile||"")} · ${esc(x.status||"NEW")}</p>
       <p>${esc(line("کالا: "))} · ${esc(line("تعداد درخواستی: "))}</p>
       <p style="white-space:pre-wrap">${esc(line("علت درخواست: ").replace("علت درخواست: ",""))}</p>
       <button class="btn" data-return-action="review-intake" data-id="${esc(x.id)}">بررسی و تطبیق با سفارش</button>
      </article>`;
    }).join(""):'<p class="muted">درخواست مرجوعی مشتری ثبت نشده است.</p>'}
   </section>`: ""}
   ${creating?createForm():""}
   <section class="panel">
    <h3>پرونده‌های مرجوعی</h3>
    <div class="radin-return-list">
     ${returns.length?returns.map(card).join(""):'<p class="muted">در این صفحه پرونده‌ای وجود ندارد.</p>'}
    </div>
    <div class="radin-return-toolbar">
     <button class="btn alt" data-return-action="previous-page" ${returnPagination.hasPreviousPage?"":"disabled"}>صفحه قبل</button>
     <span class="muted">${returnPagination.total.toLocaleString("fa-IR")} پرونده</span>
     <button class="btn alt" data-return-action="next-page" ${returnPagination.hasNextPage?"":"disabled"}>صفحه بعد</button>
    </div>
   </section>`;
 }

 async function refresh(){
  try{await load();await loadIntakes();render();}
  catch(e){main.innerHTML=`<section class="panel"><p class="error">${esc(e.message)}</p><button class="btn" data-return-action="refresh">تلاش دوباره</button></section>`;}
 }

 main.onclick=async e=>{
  const b=e.target.closest("[data-return-action]");
  if(!b)return;
  const action=b.dataset.returnAction,id=b.dataset.id;
  try{
   if(action==="new"){intakeDraft=null;creating=true;await loadReturnOrders(1,"");render();return;}
   if(action==="search-orders"){await loadReturnOrders(1,main.querySelector("#returnOrderSearch")?.value||"");render();return;}
   if(action==="previous-order-page"){await loadReturnOrders(returnOrderPage-1);render();return;}
   if(action==="next-order-page"){await loadReturnOrders(returnOrderPage+1);render();return;}
   if(action==="close-create"){creating=false;intakeDraft=null;render();return;}
   if(action==="refresh"){await refresh();return;}
   if(action==="refresh-intakes"){await loadIntakes();render();return;}
   if(action==="review-intake"){
    const intake=intakeRequests.find(x=>x.id===id);
    if(!intake)throw Error("درخواست پیدا نشد؛ فهرست را به‌روزرسانی کنید.");
    const body=String(intake.body||"");
    const readLine=key=>(body.split("\n").find(line=>line.startsWith(key))||"").slice(key.length).trim();
    const orderId=readLine("شناسه سفارش:");
    const orderNumber=readLine("شماره سفارش:");
    if(!orderId||!orderNumber)throw Error("شناسه یا شماره سفارش در درخواست پیدا نشد.");
    await loadReturnOrders(1,orderNumber);
    const order=orders.find(x=>String(x.id)===orderId);
    if(!order)throw Error("سفارش مرتبط در فهرست سفارش‌های قابل بررسی پیدا نشد؛ شماره سفارش را دستی جست‌وجو کنید.");
    selectedOrderId=order.id;
    intakeDraft={id:intake.id,product:readLine("کالا:"),quantity:readLine("تعداد درخواستی:"),reason:readLine("علت درخواست:")};
    creating=true;render();return;
   }
   if(action==="cancel"){
    if(!confirm("درخواست مرجوعی لغو شود؟ سوابق آن حفظ خواهد شد."))return;
    await api(`/admin/customer-returns/${encodeURIComponent(id)}/cancel`,{method:"PATCH",body:JSON.stringify({note:"لغو توسط مدیر"})});
   }
   if(action==="receive"){
    if(!confirm("آیا کالا واقعاً از مشتری دریافت شده است؟ دستگاه‌های سریال‌دار وارد قرنطینه می‌شوند."))return;
    await api(`/admin/customer-returns/${encodeURIComponent(id)}/receive`,{method:"PATCH",body:JSON.stringify({})});
   }
   if(action==="reject"){
    const reason=prompt("دلیل رد مرجوعی را وارد کنید:");
    if(reason===null)return;
    if(reason.trim().length<2)throw Error("دلیل رد باید حداقل دو نویسه باشد.");
    if(!confirm("آیا کالا واقعاً به مشتری تحویل داده شده است؟ فقط پس از تحویل فیزیکی تأیید کنید."))return;
    await api(`/admin/customer-returns/${encodeURIComponent(id)}/reject`,{
     method:"PATCH",
     body:JSON.stringify({
      reason:reason.trim(),
      returnedToCustomer:true
     })
    });
   }
   if(action==="confirm-refund"){
    if(!confirm("فقط در صورتی تأیید کنید که وجه واقعاً به مشتری پرداخت شده باشد. این کار خروجی صندوق/بانک را ثبت می‌کند."))return;
    await api(`/admin/customer-returns/${encodeURIComponent(id)}/confirm-refund`,{method:"PATCH",body:JSON.stringify({note:"تأیید مدیر پس از انجام واقعی بازپرداخت"})});
   }
   await refresh();
  }catch(err){alert(err.message||"عملیات انجام نشد.");}
 };

 main.onchange=e=>{
  if(e.target.id==="returnOrderSelect"){
   selectedOrderId=e.target.value;
   render();
  }
 };

 main.onsubmit=async e=>{
  const form=e.target;
  if(!form.matches("[data-return-create],[data-return-inspect],[data-return-complete]"))return;
  e.preventDefault();
  const fd=new FormData(form);
  const num=v=>String(v||"0").trim();
  try{
   if(form.matches("[data-return-create]")){
    const order=orders.find(x=>x.id===fd.get("orderId"));
    if(!order)throw Error("سفارش را انتخاب کنید.");
    const items=[];
    for(const item of order.items||[]){
     const kind=fd.get("item-"+item.id);
     if(kind==="tracked"){
      const ids=fd.getAll("unit-"+item.id);
      if(ids.length)items.push({orderItemId:item.id,quantity:ids.length,inventoryUnitIds:ids});
     }else{
      const qty=Number(fd.get("qty-"+item.id)||0);
      if(qty>0)items.push({orderItemId:item.id,quantity:qty});
     }
    }
    if(!items.length)throw Error("حداقل یک قلم یا دستگاه را انتخاب کنید.");
    const created=await api("/admin/customer-returns",{
     method:"POST",
     body:JSON.stringify({
      orderId:fd.get("orderId"),reason:fd.get("reason"),
      note:fd.get("note")||null,items
     })
    });
    if(intakeDraft?.id){
     try{await api(`/admin/club/feedback/${encodeURIComponent(intakeDraft.id)}`,{method:"PATCH",body:JSON.stringify({status:"ANSWERED",adminReply:"درخواست شما بررسی و پرونده رسمی مرجوعی "+(created.return?.returnNumber||"")+" ثبت شد. ادامه بررسی از مسیر پرونده مرجوعی انجام می‌شود."})});}
     catch(_){alert("پرونده مرجوعی ثبت شد، اما به‌روزرسانی وضعیت پیام مشتری انجام نشد؛ آن را جداگانه در پیام‌های کاربران اصلاح کنید.");}
    }
    creating=false;selectedOrderId="";intakeDraft=null;
   }else if(form.matches("[data-return-inspect]")){
    const id=form.dataset.returnInspect;
    const r=returns.find(x=>x.id===id);
    if(!r)throw Error("پرونده پیدا نشد؛ صفحه را به‌روزرسانی کنید.");
    const items=(r.items||[]).map(i=>({
     id:i.id,
     disposition:fd.get("disp-"+i.id),
     inspectionNote:fd.get("note-"+i.id)||null
    }));
    const decision=fd.get("decision");
    const refundAmount=num(fd.get("refundAmount"));
    const storeCreditAmount=num(fd.get("storeCreditAmount"));
    if(!/^\d+$/.test(refundAmount)||!/^\d+$/.test(storeCreditAmount))throw Error("مبلغ‌ها باید عدد صحیح باشند.");
    await api(`/admin/customer-returns/${encodeURIComponent(id)}/inspect`,{
     method:"PATCH",
     body:JSON.stringify({
      decision,refundAmount,storeCreditAmount,
      note:fd.get("note")||null,items
     })
    });
   }else if(form.matches("[data-return-complete]")){
    const id=form.dataset.returnComplete;
    const r=returns.find(x=>x.id===id);
    if(!r)throw Error("پرونده پیدا نشد؛ صفحه را به‌روزرسانی کنید.");
    if(!confirm("نتیجه کارشناسی قطعی است؟ عملیات انبار و سند مالی این پرونده ثبت می‌شود."))return;
    await api(`/admin/customer-returns/${encodeURIComponent(id)}/complete`,{
     method:"PATCH",
     body:JSON.stringify({
      ...(r.decision==="REFUND"?{
       refundMethod:fd.get("refundMethod"),
       refundReference:fd.get("refundReference")||null
      }:{})
     })
    });
   }
   await refresh();
  }catch(err){alert(err.message||"ثبت اطلاعات انجام نشد.");}
 };

 await refresh();
}

/*
 * Offline QR generator: qrcode-generator 2.0.4
 * Copyright (c) 2009 Kazuhiko Arase; MIT License.
 * Source: https://github.com/kazuhikoarase/qrcode-generator
 *
 * MIT License
 * Copyright (c) 2009 Kazuhiko Arase
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(col * cellSize, row * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));


function radinBrandQrDataUrl() {
  if (typeof qrcode !== "function") throw new Error("موتور داخلی QR رادین بارگذاری نشده است.");
  const qr = qrcode(0, "H");
  qr.addData("https://radin-store.pages.dev/", "Byte");
  qr.make();
  const dataUrl = qr.createDataURL(6, 4);
  if (!dataUrl || !dataUrl.startsWith("data:image/gif;base64,")) throw new Error("تصویر QR برند ساخته نشد.");
  return dataUrl;
}

async function ordersPage(page=1){
 page=Number.isSafeInteger(page)&&page>0?page:1;
 const main=document.getElementById("main");
 main.innerHTML=`
  <section class="panel radin-orders-intro">
   <div class="header">
    <div><h2>مدیریت سفارش‌های رادین</h2><p class="muted">پیگیری، بررسی پرداخت، آماده‌سازی و ارسال سفارش‌ها</p></div>
    <button class="btn alt" id="refreshOrders" type="button">↻ به‌روزرسانی سفارش‌ها</button>
   </div>
   <div class="radin-section-hero radin-orders-hero">
    <div class="radin-section-hero-copy">
     <span class="radin-section-kicker">RADIN · ORDER MANAGEMENT</span>
     <strong>از ثبت سفارش تا تحویل مطمئن</strong>
     <small>همه جزئیات هر سفارش، مرتب و در دسترس شماست.</small>
    </div>
    <div class="radin-orders-hero-art" aria-hidden="true"><span>✓</span><i>▤</i><b>رادین</b></div>
   </div>
   <div id="ordersList" class="muted">در حال دریافت سفارش‌ها...</div>
  </section>`;
 document.getElementById("refreshOrders").onclick=ordersPage;
 const host=document.getElementById("ordersList");
 const canManageOrders=["OWNER","ORDER_MANAGER"].includes(currentStaff?.role);
 const statusLabels={PENDING_REVIEW:"در انتظار بررسی",CONFIRMED:"تأییدشده",PREPARING:"در حال آماده‌سازی",SHIPPED:"ارسال‌شده",DELIVERED:"تحویل‌شده",CANCELLED:"لغوشده",EXPIRED:"منقضی‌شده"};
 const paymentLabels={UNPAID:"پرداخت‌نشده",PAID:"پرداخت‌شده",REFUNDED:"بازپرداخت‌شده"};
 const methodLabels={STANDARD:"عادی",CHEQUE:"چکی"};
  const pricingLabels={RETAIL:"خرده‌فروشی",RETAIL_CREDIT:"اعتباری خرده‌فروشی",WHOLESALE_CASH:"عمده نقدی",WHOLESALE_CHEQUE:"عمده چکی"};
  const creditLabels={NOT_REQUIRED:"نیازی به بررسی ندارد",PENDING_REVIEW:"در انتظار بررسی اعتبار",APPROVED:"اعتبار تأییدشده",REJECTED:"اعتبار ردشده"};
 try{
  const d=await api(`/admin/orders?page=${page}&pageSize=25`);
  const a=Array.isArray(d)?d:(d.items||d.orders||[]);
  const pagination=d.pagination||{page:1,pageSize:a.length,total:a.length,totalPages:1,hasPreviousPage:false,hasNextPage:false};
  host.innerHTML=(a.length?a.map(o=>{
   const items=Array.isArray(o.items)?o.items:[];
   const date=o.createdAt?new Date(o.createdAt).toLocaleString("fa-IR"):"ثبت نشده";
   const canCancel=canManageOrders&&o.paymentStatus==="UNPAID"&&["PENDING_REVIEW","CONFIRMED","PREPARING"].includes(o.status);
   const nextOrderStep=canManageOrders?({
    PENDING_REVIEW:{status:"CONFIRMED",label:"تأیید سفارش"},
    CONFIRMED:{status:"PREPARING",label:"شروع آماده‌سازی"},
    PREPARING:{status:"SHIPPED",label:"ثبت ارسال"},
    SHIPPED:{status:"DELIVERED",label:"تأیید تحویل"}
   }[o.status]||null):null;
   const chequeNeedsReview=o.paymentMethod==="CHEQUE"&&(!o.chequeDueDate||BigInt(o.chequeAmount||0)<=0n||o.creditStatus!=="APPROVED");
   const confirmationBlocked=nextOrderStep?.status==="CONFIRMED"&&(o.creditStatus==="PENDING_REVIEW"||chequeNeedsReview);
   const retailCreditPending=o.pricingType==="RETAIL_CREDIT"&&o.creditStatus==="PENDING_REVIEW";
      const creditReviewCard=retailCreditPending?(canManageOrders?`
        <section class="radin-order-credit">
          <strong>بررسی اعتبار خرده‌فروشی</strong>
          <div>پیش‌پرداخت موردنیاز: <b>${money(o.downPaymentAmount||"0")}</b> تومان</div>
          <div>مبلغ چک: <b>${money(o.chequeAmount||"0")}</b> تومان</div>
          <label>تاریخ سررسید چک
            <input type="date" data-credit-date="${esc(o.id)}">
          </label>
          <label>یادداشت بررسی مدیر
            <textarea rows="2" data-credit-note="${esc(o.id)}" placeholder="نتیجه بررسی و توضیحات..."></textarea>
          </label>
          <div class="radin-credit-actions">
            <button class="btn" type="button" data-credit-review="APPROVED" data-order-id="${esc(o.id)}">تأیید اعتبار</button>
            <button class="btn alt" type="button" data-credit-review="REJECTED" data-order-id="${esc(o.id)}">رد درخواست</button>
          </div>
        </section>`:`<section class="radin-order-credit"><strong>در انتظار بررسی مدیر</strong><div>درخواست اعتبار خرده‌فروشی ثبت شده و پس از بررسی مدیر، نتیجه در همین سفارش نمایش داده می‌شود.</div><div>مبلغ چک: <b>${money(o.chequeAmount||"0")}</b> تومان</div></section>`):"";
      const downRequired = BigInt(o.downPaymentAmount || "0");
      const downPayments = (Array.isArray(o.payments) ? o.payments : [])
        .filter(p => p.type === "DOWN_PAYMENT");
      const confirmedTotal = downPayments
        .filter(p => p.status === "CONFIRMED")
        .reduce((sum, p) => sum + BigInt(p.amount || "0"), 0n);
      const pendingTotal = downPayments
        .filter(p => p.status === "PENDING")
        .reduce((sum, p) => sum + BigInt(p.amount || "0"), 0n);
      const remainingDeposit = downRequired - confirmedTotal - pendingTotal;
      const paymentMethodLabels = {
        CASH: "نقدی",
        BANK_TRANSFER: "انتقال بانکی",
        CARD_TO_CARD: "کارت‌به‌کارت"
      };
      const paymentStatusLabels = {
        PENDING: "در انتظار تأیید",
        CONFIRMED: "تأیید و دریافت‌شده",
        REJECTED: "ردشده"
      };
      const paymentRows = downPayments.length
        ? downPayments.map(payment => `
          <div class="item" style="background:#fffaf3;margin-top:8px">
            <strong>${money(payment.amount)} تومان</strong>
            <div>روش: ${esc(paymentMethodLabels[payment.method] || payment.method || "نامشخص")}</div>
            <div>وضعیت: ${esc(paymentStatusLabels[payment.status] || payment.status || "نامشخص")}</div>
            <div>شناسه پیگیری: ${esc(payment.reference || "ثبت نشده")}</div>
            <div>توضیحات: ${esc(payment.note || "بدون توضیحات")}</div>
            ${payment.status === "PENDING" && retailCreditPending && canManageOrders ? `
              <div class="radin-credit-actions">
                <button class="btn" type="button" data-payment-review="CONFIRMED"
                  data-order-id="${esc(o.id)}" data-payment-id="${esc(payment.id)}">تأیید دریافت</button>
                <button class="btn alt" type="button" data-payment-review="REJECTED"
                  data-order-id="${esc(o.id)}" data-payment-id="${esc(payment.id)}">رد دریافت</button>
              </div>` : ""}
          </div>`).join("")
        : '<p class="muted">هنوز پیش‌پرداختی ثبت نشده است.</p>';

      const paymentCard = o.pricingType === "RETAIL_CREDIT" ? `
        <section class="radin-order-credit radin-order-payments">
          <strong>${canManageOrders?"ثبت و مدیریت پیش‌پرداخت":"ثبت پیش‌پرداخت"}</strong>
          <div>مبلغ موردنیاز: <b>${money(downRequired.toString())}</b> تومان</div>
          <div>مبلغ تأییدشده: <b>${money(confirmedTotal.toString())}</b> تومان</div>
          <div>مبلغ در انتظار تأیید: <b>${money(pendingTotal.toString())}</b> تومان</div>
          <div>مانده ثبت‌نشده: <b>${money((remainingDeposit > 0n ? remainingDeposit : 0n).toString())}</b> تومان</div>
          <hr>
          <strong>ثبت دریافت جدید</strong>
          ${retailCreditPending && remainingDeposit > 0n ? `
            <label>مبلغ دریافت (تومان)
              <input type="number" min="1" step="1" data-payment-amount="${esc(o.id)}"
                placeholder="مبلغ دریافتی">
            </label>
            <label>روش دریافت
              <select data-payment-method="${esc(o.id)}">
                <option value="CASH">نقدی</option>
                <option value="BANK_TRANSFER">انتقال بانکی</option>
                <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
              </select>
            </label>
            <label>شماره پیگیری (اختیاری)
              <input type="text" data-payment-reference="${esc(o.id)}">
            </label>
            <label>توضیحات (اختیاری)
              <textarea rows="2" data-payment-note="${esc(o.id)}"></textarea>
            </label>
            <button class="btn" type="button" data-payment-submit="${esc(o.id)}">ثبت پیش‌پرداخت</button>
          ` : retailCreditPending ? '<div class="muted">مبلغ موردنیاز با دریافت‌های ثبت‌شده تکمیل شده است.</div>' : '<div class="muted">ثبت دریافت جدید در این مرحله غیرفعال است.</div>'}
          <hr>
          <strong>سوابق دریافت‌ها</strong>
          ${paymentRows}
        </section>` : "";

      const chequeActive = o.paymentMethod==="CHEQUE" && o.paymentStatus==="UNPAID" && ["PENDING_REVIEW","CONFIRMED","PREPARING"].includes(o.status);
   const chequeAlert = !chequeActive ? "" : o.chequeDecisionReminderSentAt
    ? '<div style="color:#b45309;font-weight:bold">نیازمند تصمیم مدیر: مهلت ۴۸ ساعته سفارش چکی رسیده است؛ سفارش را لغو یا حفظ کنید.</div>'
    : o.chequeReminderSentAt
     ? '<div style="color:#a16207;font-weight:bold">یادآوری مدیر: سفارش چکی بیش از ۲۴ ساعت در انتظار تعیین تکلیف است.</div>'
     : "";
   const shippingMethodLabels = {
    SNAPBOX:"اسنپ‌باکس (گرگان و حومه، پس‌کرایه)",POST:"پست (پس‌کرایه)",TIPAX:"تیپاکس (پس‌کرایه)",
    CHAPAR:"چاپار (پس‌کرایه)",MAHEX:"ماهکس (پس‌کرایه)",FREIGHT:"باربری (پس‌کرایه)"
   };
   const shippingCard = o.shippingMethod ? `
    <section class="radin-order-credit radin-order-shipping">
     <strong>اطلاعات ارسال و کد رهگیری</strong>
     <div>روش انتخابی مشتری: <b>${esc(shippingMethodLabels[o.shippingMethod]||o.shippingMethod)}</b></div>
     <div>هزینه حمل: مستقیماً توسط شرکت حمل از گیرنده دریافت می‌شود و در حسابداری رادین ثبت نمی‌شود.</div>
     ${canManageOrders && ["PREPARING","SHIPPED"].includes(o.status) ? `
      <form data-shipping-form="${esc(o.id)}">
       <label>کد رهگیری شرکت حمل
        <input name="trackingCode" required minlength="3" maxlength="120" value="${esc(o.shippingTrackingCode||"")}" placeholder="کد دریافتی از شرکت حمل">
       </label>
       <button class="btn" type="submit">ذخیره کد رهگیری</button>
      </form>` : `<div>کد رهگیری: <b>${esc(o.shippingTrackingCode||"پس از آماده‌سازی و تحویل بسته ثبت می‌شود")}</b></div>`}
    </section>` : '<section class="radin-order-credit"><strong>روش ارسال برای این سفارش ثبت نشده است (سفارش قدیمی).</strong></section>';
   return `
   <article class="item radin-order-card">
    <details>
     <summary class="radin-order-summary">
      <div class="radin-order-summary-title"><strong>سفارش ${esc(o.orderNumber||o.id)}</strong><span class="radin-order-status-chip">${esc(statusLabels[o.status]||o.status||"نامشخص")}</span></div>
      <div class="radin-order-summary-meta"><span>مشتری: ${esc(o.customerName||"ثبت نشده")}</span><b>مبلغ: ${money(o.totalAmount)} تومان</b></div>
     </summary>
     <div class="muted" style="line-height:2.2;padding:10px">
      <hr><strong>اطلاعات سفارش</strong><br>
      شماره: ${esc(o.orderNumber||o.id)}<br>
      تاریخ: ${esc(date)}<br>
      وضعیت: ${esc(statusLabels[o.status]||o.status||"نامشخص")}<br>
      پرداخت: ${esc(paymentLabels[o.paymentStatus]||o.paymentStatus||"نامشخص")}<br>
      روش پرداخت: ${esc(methodLabels[o.paymentMethod]||"نامشخص")}<br>
      نوع قیمت‌گذاری: ${esc(pricingLabels[o.pricingType]||"نامشخص")}<br>
      وضعیت اعتبار: ${esc(creditLabels[o.creditStatus]||"نامشخص")}<br>
      ${o.pricingType==="RETAIL_CREDIT"?`پیش‌پرداخت ۳۳٪: ${money(o.downPaymentAmount||"0")} تومان<br>مبلغ چک: ${money(o.chequeAmount||"0")} تومان<br>سررسید چک: ${o.chequeDueDate?esc(new Date(o.chequeDueDate).toLocaleDateString("fa-IR")):"هنوز تعیین نشده"}<br>${currentStaff?.role !== "SELLER" ? "یادداشت بررسی: " + esc(o.creditReviewNote||"ثبت نشده") + "<br>" : ""}`:""}
      ${o.pricingType==="WHOLESALE_CHEQUE"?`مدت محاسبه چک: ${quantity(o.chequeMonths||0)} ماه<br>مبلغ چک: ${money(o.chequeAmount||"0")} تومان<br>`:""}
      ${chequeAlert}
      مبلغ کل: ${money(o.totalAmount)}
      <hr><strong>اطلاعات مشتری</strong><br>
      نام حساب مشتری: ${esc(o.customerName||"")}<br>
      موبایل حساب مشتری: ${esc(o.mobile||"")}<br>
      <hr><strong>اطلاعات گیرنده و نشانی ثبت‌شده سفارش</strong><br>
      عنوان نشانی: ${esc(o.addressTitle||"ثبت نشده")}<br>
      نام گیرنده: ${esc(o.recipientName||o.customerName||"ثبت نشده")}<br>
      موبایل گیرنده: ${esc(o.recipientMobile||o.mobile||"ثبت نشده")}<br>
      استان: ${esc(o.province||"ثبت نشده")}<br>
      شهر: ${esc(o.city||"")}<br>
      نشانی کامل: ${esc(o.address||"")}<br>
      پلاک: ${esc(o.plaque||"ثبت نشده")}<br>
      واحد: ${esc(o.unit||"ثبت نشده")}<br>
      کد پستی: ${esc(o.postalCode||"ثبت نشده")}<br>
      توضیحات: ${esc(o.notes||"بدون توضیحات")}
      <hr><strong>اقلام سفارش (${quantity(items.length)} مورد)</strong>
      ${items.length?items.map((it,i)=>`
       <div class="item" style="background:#fffaf3">
        <strong>${quantity(i+1)}. ${esc(it.productTitle||"کالا")}</strong><br>
        تنوع: ${esc(it.variantTitle||"—")}<br>
        تعداد: ${quantity(it.quantity)} عدد<br>
        قیمت واحد: ${money(it.unitPrice)}<br>
        جمع: ${money(it.lineTotal)}<br>
        <strong>ضمانت:</strong> ${it.warrantyEnabled
          ? `دارای ضمانت - ${quantity(it.warrantyMonths || 0)} ماه<br>
             شروع: ${it.warrantyStartAt ? esc(new Date(it.warrantyStartAt).toLocaleDateString("fa-IR")) : "پس از تحویل فعال می‌شود"}<br>
             پایان: ${it.warrantyEndAt ? esc(new Date(it.warrantyEndAt).toLocaleDateString("fa-IR")) : "پس از فعال‌سازی مشخص می‌شود"}<br>
             شرایط: ${esc(it.warrantyTerms || "طبق شرایط ضمانت رادین")}`
          : "فاقد ضمانت"}
       </div>`).join(""):"اقلامی ثبت نشده است."}
     </div>
    </details>
    ${shippingCard}
    ${nextOrderStep?'<div class="radin-order-actions"><button class="btn radin-order-status-next" type="button" data-order-status="'+nextOrderStep.status+'" data-order-id="'+esc(o.id)+'" '+(confirmationBlocked?'disabled title="ابتدا بررسی اعتبار و اطلاعات چک را تکمیل کنید"':'')+'>'+nextOrderStep.label+'</button>'+(confirmationBlocked?'<div class="muted">برای تأیید این سفارش، ابتدا بررسی اعتبار و تاریخ و مبلغ چک را تکمیل کنید.</div>':'')+'</div>':''}
    <button class="btn" type="button" data-order-print="${esc(o.id)}">چاپ فاکتور فروش</button>
    ${creditReviewCard}${paymentCard}${canCancel?`<button class="btn alt" type="button" data-cancel-order="${esc(o.id)}">لغو سفارش</button>`:""}
   </article>`;
  }).join(""):'<p class="muted">هنوز سفارشی ثبت نشده است.</p>')+`
   <nav class="radin-orders-pagination" aria-label="صفحه‌های سفارش‌ها">
    <button class="btn alt" id="orders-prev" type="button" ${pagination.hasPreviousPage?"":"disabled"}>سفارش‌های جدیدتر</button>
    <span>صفحه ${quantity(pagination.page)} از ${quantity(Math.max(1,pagination.totalPages))} · مجموع ${quantity(pagination.total)} سفارش</span>
    <button class="btn alt" id="orders-next" type="button" ${pagination.hasNextPage?"":"disabled"}>سفارش‌های قدیمی‌تر</button>
   </nav>`;
  host.querySelector("#orders-prev")?.addEventListener("click",()=>ordersPage(page-1));
  host.querySelector("#orders-next")?.addEventListener("click",()=>ordersPage(page+1));
  async function printOrderInvoice(order) {
   const w = window.open("", "_blank");
   if (!w) { alert("مرورگر اجازه بازشدن پنجره چاپ را نداد."); return; }
   let brandQr;
   try { brandQr = await radinBrandQrDataUrl(); }
   catch (error) { w.close(); alert(error.message || "ساخت QR رسمی رادین ناموفق بود."); return; }
   const dateText = value => value ? new Date(value).toLocaleDateString("fa-IR") : "ثبت نشده";
   const rows = (order.items || []).map((it, i) => {
     const warranty = it.warrantyEnabled
       ? `دارای ضمانت - ${quantity(it.warrantyMonths || 0)} ماه<br>شروع: ${it.warrantyStartAt ? dateText(it.warrantyStartAt) : "پس از تحویل فعال می‌شود"}<br>پایان: ${it.warrantyEndAt ? dateText(it.warrantyEndAt) : "پس از فعال‌سازی مشخص می‌شود"}<br>شرایط: ${esc(it.warrantyTerms || "طبق شرایط ضمانت رادین")}`
       : "فاقد ضمانت";
     return `<tr><td>${quantity(i + 1)}</td><td>${esc(it.productTitle || "کالا")}<br>${esc(it.variantTitle || "—")}</td><td>${quantity(it.quantity)}</td><td>${money(it.unitPrice)}</td><td>${money(it.lineTotal)}</td><td>${warranty}</td></tr>`;
   }).join("");
   w.document.write(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>فاکتور فروش رادین</title>
   <style>
   body{font-family:Tahoma,Arial;padding:24px;color:#222;line-height:2}h2{text-align:center}.sub{text-align:center;color:#777}
   .info{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:18px 0}table{width:100%;border-collapse:collapse;margin-top:18px}
   th,td{border:1px solid #bbb;padding:8px;text-align:right;vertical-align:top}th{background:#f5eee4}
   .total{font-size:18px;font-weight:bold;margin-top:20px}.note{margin-top:24px;border-top:1px solid #ddd;padding-top:12px}
   .identity{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center;gap:14px;margin-top:24px;padding:14px;border:1px solid #e5d8c9;border-radius:12px}
   .seal,.signature,.brand-qr{text-align:center}.seal{color:#a85b2b}.seal svg{width:108px;height:108px;display:block;margin:auto}
   .sign-line{display:block;border-bottom:1px solid #555;height:44px;margin:8px}.brand-qr img{width:90px;height:90px;object-fit:contain}
   .identity small{display:block;color:#777;font-size:10px;line-height:1.8}.identity-note{font-size:10px;color:#777;text-align:center;margin-top:7px}
   @media print{body{padding:8px}.identity{break-inside:avoid}}
   </style></head><body>
   <h2>فروشگاه رادین</h2><div class="sub">انتخاب هوشمندانه، خرید مطمئن</div><h3 style="text-align:center">فاکتور فروش / سفارش</h3>
   <div class="info"><div>شماره سفارش: ${esc(order.orderNumber || order.id)}</div><div>تاریخ ثبت: ${dateText(order.createdAt)}</div>
   <div>نام مشتری: ${esc(order.customerName || "—")}</div><div>شماره همراه: ${esc(order.mobile || "—")}</div>
   <div>وضعیت سفارش: ${esc(order.status || "—")}</div><div>وضعیت پرداخت: ${esc(order.paymentStatus || "—")}</div></div>
   <table><thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th><th>ضمانت</th></tr></thead>
   <tbody>${rows || '<tr><td colspan="6">اقلامی ثبت نشده است.</td></tr>'}</tbody></table>
   <div class="total">مبلغ کل سفارش: ${money(order.totalAmount)} تومان</div>
   <div class="note"><strong>توضیحات:</strong> ${esc(order.notes || "—")}<br>تاریخ شروع ضمانت، در صورت داشتن ضمانت، مطابق زمان تحویل سفارش محاسبه می‌شود.</div>
   <section class="identity">
     <div class="seal"><svg viewBox="0 0 160 160" role="img" aria-label="مهر اختصاصی رادین"><circle cx="80" cy="80" r="70" fill="none" stroke="#a85b2b" stroke-width="3"/><circle cx="80" cy="80" r="61" fill="none" stroke="#a85b2b" stroke-width="1.5" stroke-dasharray="3 3"/><text x="80" y="69" text-anchor="middle" font-size="27" font-weight="bold" fill="#a85b2b">رادین</text><path d="M42 82H118" stroke="#a85b2b" stroke-width="1.5"/><text x="80" y="101" text-anchor="middle" font-size="10" fill="#a85b2b">انتخاب هوشمندانه</text><text x="80" y="115" text-anchor="middle" font-size="10" fill="#a85b2b">خرید مطمئن</text></svg><small>مهر اختصاصی فروشگاه</small></div>
     <div class="signature"><strong>امضای مسئول مجاز فروش</strong><span class="sign-line"></span><small>محل تأیید صادرکننده فاکتور</small></div>
     <div class="brand-qr"><img src="${brandQr}" alt="QR وب‌سایت رسمی رادین"><small>ورود به وب‌سایت رسمی رادین</small></div>
   </section>
   <div class="identity-note">QR این سند فقط به وب‌سایت رادین هدایت می‌شود؛ مهر گرافیکی به‌تنهایی امضای الکترونیکی معتبر قانونی محسوب نمی‌شود.</div>
   </body></html>`);
   w.document.close();
  }

  host.addEventListener("click",async event=>{
   const shippingForm=event.target.closest("[data-shipping-form]");
   if(shippingForm&&event.target.closest('button[type="submit"]')){
    event.preventDefault();
    const orderId=shippingForm.dataset.shippingForm;
    const input=shippingForm.elements.namedItem("trackingCode");
    const trackingCode=String(input?.value||"").trim();
    if(trackingCode.length<3){alert("کد رهگیری معتبر وارد کنید.");return;}
    const submit=shippingForm.querySelector('button[type="submit"]');
    if(submit){submit.disabled=true;submit.textContent="در حال ذخیره...";}
    try{
     await api("/admin/orders/"+encodeURIComponent(orderId)+"/shipping",{method:"PATCH",body:JSON.stringify({trackingCode})});
     alert("کد رهگیری ذخیره شد و در حساب مشتری نمایش داده می‌شود.");
     await ordersPage();
    }catch(error){
     alert("ذخیره کد رهگیری انجام نشد: "+error.message);
     if(submit){submit.disabled=false;submit.textContent="ذخیره کد رهگیری";}
    }
    return;
   }
   const statusBtn=event.target.closest("[data-order-status]");
   if(statusBtn&&!statusBtn.disabled){
    const orderId=statusBtn.dataset.orderId;
    const nextStatus=statusBtn.dataset.orderStatus;
    const questions={
     CONFIRMED:"آیا سفارش بررسی شده و آماده تأیید است؟",
     PREPARING:"آیا آماده‌سازی این سفارش را آغاز می‌کنید؟",
     SHIPPED:"آیا سفارش واقعاً تحویل شرکت حمل‌ونقل شده و ارسال آن قطعی است؟",
     DELIVERED:"تأیید تحویل قطعی است؛ وضعیت فروش، اسناد مالی و شروع ضمانت کالاهای مشمول ثبت می‌شود. آیا سفارش واقعاً به مشتری تحویل شده است؟"
    };
    if(!window.confirm(questions[nextStatus]||"وضعیت سفارش تغییر کند؟"))return;
    statusBtn.disabled=true;
    statusBtn.textContent="در حال ثبت...";
    try{
     await api("/admin/orders/"+encodeURIComponent(orderId)+"/status",{
      method:"PATCH",
      body:JSON.stringify({status:nextStatus})
     });
     await ordersPage();
    }catch(error){
     alert("تغییر وضعیت سفارش انجام نشد: "+error.message);
     statusBtn.disabled=false;
     statusBtn.textContent=nextStatus==="CONFIRMED"?"تأیید سفارش":nextStatus==="PREPARING"?"شروع آماده‌سازی":nextStatus==="SHIPPED"?"ثبت ارسال":"تأیید تحویل";
    }
    return;
   }
   const printBtn = event.target.closest("[data-order-print]");
   if (printBtn) {
     const order = a.find(item => item.id === printBtn.dataset.orderPrint);
     if (order) void printOrderInvoice(order);
     return;
   }

   const reviewBtn=event.target.closest("[data-credit-review]");
    if(reviewBtn&&!reviewBtn.disabled){
      const orderId=reviewBtn.dataset.orderId;
      const decision=reviewBtn.dataset.creditReview;
      const card=reviewBtn.closest(".radin-order-credit");
      const dateInput=card?.querySelector("[data-credit-date]");
      const noteInput=card?.querySelector("[data-credit-note]");
      const dueDate=dateInput?.value||"";
      const note=noteInput?.value||"";
      if(decision==="APPROVED"&&!dueDate){
        alert("برای تأیید اعتبار، تاریخ سررسید چک را وارد کنید.");
        return;
      }
      const question=decision==="APPROVED"
        ?"آیا اعتبار این سفارش را با تاریخ چک انتخاب‌شده تأیید می‌کنید؟"
        :"آیا درخواست اعتبار این سفارش رد شود؟";
      if(!window.confirm(question))return;
      reviewBtn.disabled=true;
      reviewBtn.textContent="در حال ثبت...";
      try{
        await api("/admin/orders/"+encodeURIComponent(orderId)+"/credit-review",{
          method:"PATCH",
          body:JSON.stringify({
            decision,
            chequeDueDate:decision==="APPROVED"?dueDate:null,
            note
          })
        });
        alert(decision==="APPROVED"?"اعتبار سفارش تأیید شد.":"درخواست اعتبار رد شد.");
        await ordersPage();
      }catch(e){
        alert("ثبت نتیجه بررسی انجام نشد: "+e.message);
        reviewBtn.disabled=false;
        reviewBtn.textContent=decision==="APPROVED"?"تأیید اعتبار":"رد درخواست";
      }
      return;
    }
    const paymentSubmit = event.target.closest("[data-payment-submit]");
   if (paymentSubmit && !paymentSubmit.disabled) {
     const orderId = paymentSubmit.dataset.paymentSubmit;
     const card = paymentSubmit.closest(".radin-order-payments");
     const amount = card?.querySelector("[data-payment-amount]")?.value?.trim() || "";
     const method = card?.querySelector("[data-payment-method]")?.value || "CASH";
     const reference = card?.querySelector("[data-payment-reference]")?.value?.trim() || "";
     const note = card?.querySelector("[data-payment-note]")?.value?.trim() || "";

     if (!/^\d+$/.test(amount) || BigInt(amount) <= 0n) {
       alert("مبلغ دریافت باید یک عدد صحیح و بیشتر از صفر باشد.");
       return;
     }
     if (!window.confirm("آیا ثبت این دریافت را تأیید می‌کنید؟")) return;

     paymentSubmit.disabled = true;
     paymentSubmit.textContent = "در حال ثبت...";
     try {
       await api("/admin/orders/" + encodeURIComponent(orderId) + "/payments", {
         method: "POST",
         body: JSON.stringify({ amount, method, reference, note })
       });
       alert("دریافت ثبت شد و در انتظار تأیید مدیر است.");
       await ordersPage();
     } catch (e) {
       alert("ثبت دریافت انجام نشد: " + e.message);
       paymentSubmit.disabled = false;
       paymentSubmit.textContent = "ثبت پیش‌پرداخت";
     }
     return;
   }

   const paymentReview = event.target.closest("[data-payment-review]");
   if (paymentReview && !paymentReview.disabled) {
     const orderId = paymentReview.dataset.orderId;
     const paymentId = paymentReview.dataset.paymentId;
     const decision = paymentReview.dataset.paymentReview;
     const question = decision === "CONFIRMED"
       ? "آیا این مبلغ واقعاً دریافت شده و تأیید می‌کنید؟"
       : "آیا این رسید یا دریافت را رد می‌کنید؟";
     if (!window.confirm(question)) return;

     paymentReview.disabled = true;
     paymentReview.textContent = "در حال ثبت...";
     try {
       await api(
         "/admin/orders/" + encodeURIComponent(orderId) +
         "/payments/" + encodeURIComponent(paymentId) + "/review",
         {
           method: "PATCH",
           body: JSON.stringify({ decision })
         }
       );
       alert(decision === "CONFIRMED" ? "دریافت تأیید شد." : "دریافت رد شد.");
       await ordersPage();
     } catch (e) {
       alert("ثبت نتیجه دریافت انجام نشد: " + e.message);
       paymentReview.disabled = false;
       paymentReview.textContent = decision === "CONFIRMED" ? "تأیید دریافت" : "رد دریافت";
     }
     return;
   }

   const btn=event.target.closest("[data-cancel-order]");
   if(!btn||btn.disabled)return;
   if(!window.confirm("آیا از لغو این سفارش مطمئن هستید؟ موجودی کالا به انبار برمی‌گردد."))return;
   btn.disabled=true;btn.textContent="در حال لغو...";
   try{
    await api("/admin/orders/"+encodeURIComponent(btn.dataset.cancelOrder)+"/status",{method:"PATCH",body:JSON.stringify({status:"CANCELLED"})});
    await ordersPage();
   }catch(e){alert("لغو سفارش انجام نشد: "+e.message);btn.disabled=false;btn.textContent="لغو سفارش";}
  });
  host.addEventListener("submit",async event=>{
   const form=event.target.closest("[data-shipping-form]");
   if(!form)return;
   event.preventDefault();
   const orderId=form.dataset.shippingForm;
   const trackingCode=String(form.elements.namedItem("trackingCode")?.value||"").trim();
   if(trackingCode.length<3){alert("کد رهگیری معتبر وارد کنید.");return;}
   const submit=form.querySelector('button[type="submit"]');
   if(submit){submit.disabled=true;submit.textContent="در حال ذخیره...";}
   try{
    await api("/admin/orders/"+encodeURIComponent(orderId)+"/shipping",{method:"PATCH",body:JSON.stringify({trackingCode})});
    alert("کد رهگیری ذخیره شد و در حساب مشتری نمایش داده می‌شود.");
    await ordersPage();
   }catch(error){
    alert("ذخیره کد رهگیری انجام نشد: "+error.message);
    if(submit){submit.disabled=false;submit.textContent="ذخیره کد رهگیری";}
   }
  });
 }catch(e){host.textContent="دریافت سفارش‌ها انجام نشد: "+e.message;}
}

async function wholesaleApplicationsPage(selectedStatus="",page=1){
  page=Number.isSafeInteger(page)&&page>0?page:1;
  const main=document.getElementById("main");
  if(!main)return;

  const labels={PENDING:"در انتظار بررسی",APPROVED:"تأییدشده",REJECTED:"ردشده"};
  const creditLabels={
    NOT_REQUIRED:"نیازی به اعتبارسنجی ندارد",
    PENDING:"در انتظار اعتبارسنجی",
    VERIFIED:"اعتبارسنجی موفق",
    FAILED:"اعتبارسنجی ناموفق"
  };

  main.innerHTML=`
    <section class="panel wholesale-admin">
      <div class="header">
        <div>
          <h2>درخواست‌های همکاری</h2>
          <div class="muted">بررسی درخواست همکاری نقدی و اعتباری مشتریان</div>
        </div>
        <button class="btn alt" id="refreshWholesale" type="button">به‌روزرسانی</button>
      </div>
      <div class="wholesale-admin-notice">
        درخواست نقدی مستقل از اعتبارسنجی چکی است.
        برای تأیید درخواست اعتباری، نتیجه موفق اعتبارسنجی الزامی است.
        در نسخه‌های بعدی، استعلام‌های واقعی به فرایند فعال‌سازی خودکار اعتبار متصل می‌شوند.
      </div>
      <label class="field">
        فیلتر وضعیت
        <select id="wholesaleStatusFilter">
          <option value="">همه درخواست‌ها</option>
          <option value="PENDING">در انتظار بررسی</option>
          <option value="APPROVED">تأییدشده</option>
          <option value="REJECTED">ردشده</option>
        </select>
      </label>
      <div id="wholesaleApplicationsList" class="muted">در حال دریافت درخواست‌ها...</div>
    </section>`;

  const filter=document.getElementById("wholesaleStatusFilter");
  const host=document.getElementById("wholesaleApplicationsList");
  filter.value=selectedStatus;
  document.getElementById("refreshWholesale").onclick=()=>wholesaleApplicationsPage(filter.value,page);
  filter.onchange=()=>wholesaleApplicationsPage(filter.value,1);

  try{
    const statusQuery=selectedStatus?"&status="+encodeURIComponent(selectedStatus):"";
    const data=await api(`/admin/wholesale-applications?page=${page}&pageSize=25${statusQuery}`);
    const rows=Array.isArray(data)?data:(data.items||[]);
    const pagination=data.pagination||{page:1,pageSize:rows.length,total:rows.length,totalPages:1,hasPreviousPage:false,hasNextPage:false};

    if(!rows.length){
      host.innerHTML='<p class="muted">درخواستی با این وضعیت ثبت نشده است.</p>';
      return;
    }

    host.innerHTML=`
      <div class="wholesale-admin-count">تعداد کل درخواست‌ها: ${quantity(pagination.total)}</div>
      ${rows.map(item=>{
        const isCredit=item.type==="CREDIT";
        const type=isCredit?"همکاری اعتباری":"همکاری نقدی";
        const date=item.createdAt?new Date(item.createdAt).toLocaleString("fa-IR"):"ثبت نشده";
        const checkedDate=item.creditCheckedAt?new Date(item.creditCheckedAt).toLocaleString("fa-IR"):"ثبت نشده";
        const reviewer=item.reviewedBy?.fullName||"ثبت نشده";
        const checkStatus=item.creditCheckStatus||"NOT_REQUIRED";
        const checkLabel=creditLabels[checkStatus]||"نامشخص";
        const creditEditor=isCredit?`
          <div class="wholesale-credit-review">
            <strong>اعتبارسنجی خرید چکی</strong>
            <div class="muted">وضعیت فعلی: ${esc(checkLabel)}</div>
            ${item.creditCheckedAt?`<div class="muted">زمان بررسی: ${esc(checkedDate)}</div>`:""}
            <label class="field">نتیجه اعتبارسنجی
              <select data-credit-status>
                <option value="">بدون تغییر</option>
                <option value="VERIFIED" ${checkStatus==="VERIFIED"?"selected":""}>موفق و تأییدشده</option>
                <option value="FAILED" ${checkStatus==="FAILED"?"selected":""}>ناموفق</option>
              </select>
            </label>
            <label class="field">توضیحات اعتبارسنجی
              <textarea data-credit-note rows="2" maxlength="1000" placeholder="نتیجه استعلام یا علت مغایرت...">${esc(item.creditCheckNote||"")}</textarea>
            </label>
          </div>`:"";
        const actions=item.status==="PENDING"?`
          <div class="wholesale-admin-actions">
            <button class="btn" type="button" data-review-id="${esc(item.id)}" data-review-status="APPROVED">تأیید درخواست</button>
            <button class="btn alt" type="button" data-review-id="${esc(item.id)}" data-review-status="REJECTED">رد درخواست</button>
          </div>`:"";
        return `
          <article class="item wholesale-admin-card">
            <div class="wholesale-admin-card-head">
              <strong>${esc(item.businessName||"کسب‌وکار ثبت‌نشده")}</strong>
              <span class="wholesale-status wholesale-status-${esc(item.status)}">${esc(labels[item.status]||"نامشخص")}</span>
            </div>
            <div class="wholesale-admin-details">
              <div><b>نوع درخواست:</b> ${type}</div>
              <div><b>نام متقاضی:</b> ${esc(item.fullName||"ثبت نشده")}</div>
              <div><b>موبایل:</b> ${esc(item.mobile||"ثبت نشده")}</div>
              <div><b>شهر:</b> ${esc(item.city||"ثبت نشده")}</div>
              <div><b>نشانی:</b> ${esc(item.address||"ثبت نشده")}</div>
              <div><b>تاریخ ثبت:</b> ${esc(date)}</div>
              ${item.status!=="PENDING"?`
                <div><b>بررسی‌کننده:</b> ${esc(reviewer)}</div>
                <div><b>یادداشت مدیر:</b> ${esc(item.adminNote||"بدون یادداشت")}</div>
              `:""}
              ${isCredit&&item.status!=="PENDING"?`
                <div><b>وضعیت اعتبارسنجی:</b> ${esc(checkLabel)}</div>
                <div><b>توضیحات اعتبارسنجی:</b> ${esc(item.creditCheckNote||"بدون توضیح")}</div>
                <div><b>زمان اعتبارسنجی:</b> ${esc(checkedDate)}</div>
              `:""}
            </div>
            ${creditEditor}
            ${actions}
          </article>`;
      }).join("")}
      <div class="radin-orders-pagination">
        <button class="btn alt" id="wholesalePrev" type="button" ${pagination.hasPreviousPage?"":"disabled"}>صفحه قبل</button>
        <span class="muted">صفحه ${quantity(pagination.page)} از ${quantity(Math.max(1,pagination.totalPages))} · ${quantity(pagination.total)} درخواست</span>
        <button class="btn alt" id="wholesaleNext" type="button" ${pagination.hasNextPage?"":"disabled"}>صفحه بعد</button>
      </div>`;

    document.getElementById("wholesalePrev").onclick=()=>wholesaleApplicationsPage(selectedStatus,page-1);
    document.getElementById("wholesaleNext").onclick=()=>wholesaleApplicationsPage(selectedStatus,page+1);

    host.addEventListener("click",async event=>{
      const button=event.target.closest("[data-review-id]");
      if(!button||button.disabled)return;
      const nextStatus=button.dataset.reviewStatus;
      const action=nextStatus==="APPROVED"?"تأیید":"رد";
      const card=button.closest(".wholesale-admin-card");
      const creditSelect=card?.querySelector("[data-credit-status]");
      const creditNoteField=card?.querySelector("[data-credit-note]");
      const creditStatus=creditSelect?.value||"";
      const creditNote=creditNoteField?.value?.trim()||null;

      if(creditSelect&&nextStatus==="APPROVED"&&creditStatus!=="VERIFIED"){
        alert("برای تأیید همکاری اعتباری، ابتدا نتیجه موفق اعتبارسنجی را ثبت کنید.");
        creditSelect.focus();
        return;
      }
      if(creditSelect&&creditStatus==="FAILED"&&nextStatus==="APPROVED"){
        alert("درخواست دارای اعتبارسنجی ناموفق قابل تأیید نیست.");
        return;
      }
      if(!window.confirm("درخواست همکاری را "+action+" می‌کنید؟"))return;
      const note=window.prompt("یادداشت مدیر (اختیاری):","");
      if(note===null)return;
      button.disabled=true;
      button.textContent="در حال ثبت...";
      try{
        const payload={status:nextStatus,adminNote:note.trim()||null};
        if(creditSelect&&creditStatus)payload.creditCheckStatus=creditStatus;
        if(creditSelect)payload.creditCheckNote=creditNote;
        await api("/admin/wholesale-applications/"+encodeURIComponent(button.dataset.reviewId),{
          method:"PATCH",body:JSON.stringify(payload)
        });
        alert("بررسی درخواست با موفقیت ثبت شد.");
        await wholesaleApplicationsPage(selectedStatus,page);
      }catch(error){
        alert("ثبت بررسی انجام نشد: "+error.message);
        button.disabled=false;
        button.textContent=action+" درخواست";
      }
    });
  }catch(error){
    host.innerHTML='<p class="message">دریافت درخواست‌ها ناموفق بود: '+esc(error.message)+'</p>';
  }
}
loginPage();


async function pricingSettingsPage(){
  const main=document.getElementById("main");
  if(!main)return;

  main.innerHTML=`
    <section class="panel radin-settings-intro">
      <div class="header">
        <div>
          <h2>تنظیمات قیمت‌گذاری رادین</h2>
          <div class="muted">مدیریت نرخ چک و تخفیف‌های مستقل فروشگاه</div>
        </div>
        <span class="radin-settings-mark">RADIN PRICING</span>
      </div>
      <p class="muted">تغییر این تنظیمات به‌تنهایی قیمت محصولات ثبت‌شده را تغییر نمی‌دهد. اعمال گروهی روی محصولات باید جداگانه و با تأیید مدیر انجام شود.</p>
    </section>

    <form id="pricingSettingsForm">
      <section class="panel radin-settings-card">
        <div class="radin-settings-heading">
          <span class="radin-settings-number">01</span>
          <div><h3>نرخ فروش چکی</h3><p class="muted">محاسبه مرکب برای سررسیدهای یک، دو و سه‌ماهه</p></div>
        </div>
        <label class="field">نرخ افزایش ماهانه چک (درصد)
          <input name="monthlyRate" type="number" min="0" max="100" step="0.01" value="4" required>
        </label>
        <div class="radin-settings-hint">نرخ پیش‌فرض ۴٪ در ماه است. قیمت چکی از قیمت عمده نقدی همان پله محاسبه می‌شود.</div>
      </section>

      <section class="panel radin-settings-card">
        <div class="radin-settings-heading">
          <span class="radin-settings-number">02</span>
          <div><h3>تخفیف پلکانی عمده؛ نقدی و چکی</h3><p class="muted">درصد هر پله برای هر دو روش یکسان است؛ در خرید چکی، افزایش مرکب ماهانه پس از تخفیف محاسبه می‌شود.</p></div>
        </div>
        <div class="grid">
          <label class="field">تعداد ۱ تا ۹ عدد (درصد)
            <input name="tier1" type="number" min="0" max="100" step="0.01" value="4" required>
          </label>
          <label class="field">تعداد ۱۰ تا ۹۹ عدد (درصد)
            <input name="tier2" type="number" min="0" max="100" step="0.01" value="7" required>
          </label>
          <label class="field">تعداد ۱۰۰ عدد به بالا (درصد)
            <input name="tier3" type="number" min="0" max="100" step="0.01" value="10" required>
          </label>
        </div>
        <div class="radin-settings-hint">مقادیر آغازین مورد تأیید: ۴٪ برای ۱ تا ۹ عدد، ۷٪ برای ۱۰ تا ۹۹ عدد و ۱۰٪ برای ۱۰۰ عدد به بالا.</div>
      </section>

      <section class="panel radin-settings-card">
        <div class="radin-settings-heading">
          <span class="radin-settings-number">03</span>
          <div><h3>ماشین‌حساب زنده پلکانی</h3><p class="muted">پیش‌نمایش قیمت نقدی و چکی برای تعدادهای مختلف</p></div>
        </div>
        <label class="field">قیمت پایه همکاری نقدی برای آزمایش (تومان)
          <input name="previewWholesaleBase" type="number" min="0" step="1" value="1000000">
        </label>
        <div class="radin-settings-hint">درصدهای همین فرم روی مبلغ آزمایشی محاسبه می‌شوند؛ این پیش‌نمایش چیزی را ذخیره نمی‌کند یا قیمت واقعی کالاها را تغییر نمی‌دهد.</div>
        <div id="tierPreviewOutput" aria-live="polite"></div>
      </section>

      <section class="panel radin-settings-card">
        <div class="radin-settings-heading">
          <span class="radin-settings-number">04</span>
          <div><h3>تخفیف خرده‌فروشی</h3><p class="muted">کاملاً مستقل از تخفیف همکاران</p></div>
        </div>
        <label class="radin-settings-toggle"><input name="retailEnabled" type="checkbox"> فعال‌سازی تخفیف خرده‌فروشی</label>
        <div class="grid">
          <label class="field">نوع تخفیف
            <select name="retailType"><option value="PERCENT">درصدی</option><option value="AMOUNT">مبلغ ثابت (تومان)</option></select>
          </label>
          <label class="field">مقدار تخفیف
            <input name="retailValue" type="number" min="0" step="1" value="0" required>
          </label>
        </div>
      </section>

      <section class="panel radin-settings-card">
        <div class="radin-settings-heading">
          <span class="radin-settings-number">05</span>
          <div><h3>تخفیف عمده‌فروشی</h3><p class="muted">مستقل از تخفیف مشتریان عادی</p></div>
        </div>
        <label class="radin-settings-toggle"><input name="wholesaleEnabled" type="checkbox"> فعال‌سازی تخفیف عمده‌فروشی</label>
        <div class="grid">
          <label class="field">نوع تخفیف
            <select name="wholesaleType"><option value="PERCENT">درصدی</option><option value="AMOUNT">مبلغ ثابت (تومان)</option></select>
          </label>
          <label class="field">مقدار تخفیف
            <input name="wholesaleValue" type="number" min="0" step="1" value="0" required>
          </label>
        </div>
      </section>

      

      <section class="panel radin-settings-card">
        <div class="radin-settings-heading">
          <span class="radin-settings-number">06</span>
          <div><h3>تخفیف سبد انتخابی مشتری</h3><p class="muted">سهم تخفیف از سود واقعی کالاها، با محاسبه بهای تمام‌شده FIFO</p></div>
        </div>
        <label class="radin-settings-toggle"><input name="customBasketEnabled" type="checkbox" checked> فعال‌سازی سبد انتخابی مشتری</label>
        <label class="field">سهم مشتری از سود واقعی (درصد)
          <input name="customBasketProfitShare" type="number" min="0" max="100" step="0.01" value="17" required>
        </label>
        <div class="radin-settings-hint">مقدار مورد توافق رادین ۱۷٪ از سود واقعی مثبت است؛ این تخفیف از قیمت فروش محاسبه نمی‌شود.</div>
      </section>

      <section class="panel radin-settings-actions">
        <button class="btn" id="savePricingSettings" type="submit">ذخیره تنظیمات</button>
        <button class="btn alt" id="reloadPricingSettings" type="button">بارگذاری دوباره</button>
        <div id="pricingSettingsMessage" class="message" role="status"></div>
      </section>
    </form>`;

  const form=document.getElementById("pricingSettingsForm");
  const message=document.getElementById("pricingSettingsMessage");
  const saveButton=document.getElementById("savePricingSettings");

  function setValue(name,value){
    const field=form.elements[name];
    if(field)field.value=String(value??0);
  }

  async function loadSettings(){
    message.textContent="در حال دریافت تنظیمات...";
    try{
      const data=await api("/admin/pricing-settings");
      setValue("monthlyRate",Number(data.monthlyChequeRateBps??400)/100);
      setValue("tier1",Number(data.cashTier1DiscountBps??0)/100);
      setValue("tier2",Number(data.cashTier2DiscountBps??0)/100);
      setValue("tier3",Number(data.cashTier3DiscountBps??0)/100);
      form.elements.retailEnabled.checked=Boolean(data.retailDiscountEnabled);
      setValue("retailType",data.retailDiscountType||"PERCENT");
      setValue("retailValue",data.retailDiscountValue??0);
      form.elements.wholesaleEnabled.checked=Boolean(data.wholesaleDiscountEnabled);
      setValue("wholesaleType",data.wholesaleDiscountType||"PERCENT");
      setValue("wholesaleValue",data.wholesaleDiscountValue??0);
      form.elements.customBasketEnabled.checked=data.customBasketEnabled!==false;
      setValue("customBasketProfitShare",Number(data.customBasketProfitShareBps??1700)/100);
      message.textContent="تنظیمات با موفقیت دریافت شد.";
      renderPricingPreview();
      return true;
    }catch(error){
      message.textContent="دریافت تنظیمات انجام نشد: "+error.message;
      renderPricingPreview();
      return false;
    }
  }

  function percentToBps(name){
    const value=Number(form.elements[name].value);
    if(!Number.isFinite(value)||value<0||value>100)throw Error("درصدها باید بین صفر تا ۱۰۰ باشند.");
    return Math.round(value*100);
  }

  function amountValue(name){
    const value=String(form.elements[name].value).trim();
    if(!/^\d{1,18}$/.test(value))throw Error("مبلغ تخفیف باید عدد صحیح و معتبر باشد.");
    return value;
  }

  function roundPreviewRatio(numerator,denominator){
    return (numerator+denominator/2n)/denominator;
  }

  function formatPreviewMoney(value){
    return new Intl.NumberFormat("fa-IR").format(value)+" تومان";
  }

  function renderPricingPreview(){
    const host=document.getElementById("tierPreviewOutput");
    if(!host)return;
    try{
      const raw=String(form.elements.previewWholesaleBase.value||"").trim();
      if(!/^\d{1,18}$/.test(raw)){
        host.innerHTML='<p class="muted">یک قیمت پایه صحیح و غیرمنفی وارد کنید.</p>';
        return;
      }
      let base=BigInt(raw);
      if(form.elements.wholesaleEnabled.checked){
        if(form.elements.wholesaleType.value==="PERCENT"){
          const bps=BigInt(percentToBps("wholesaleValue"));
          base=roundPreviewRatio(base*(10000n-bps),10000n);
        }else{
          const discount=BigInt(amountValue("wholesaleValue"));
          base=base>discount?base-discount:0n;
        }
      }
      const tiers=[
        base,
        roundPreviewRatio(base*(10000n-BigInt(percentToBps("tier1"))),10000n),
        roundPreviewRatio(base*(10000n-BigInt(percentToBps("tier2"))),10000n),
        roundPreviewRatio(base*(10000n-BigInt(percentToBps("tier3"))),10000n)
      ];
      const monthly=BigInt(percentToBps("monthlyRate"));
      const cheque=(cash,months)=>roundPreviewRatio(
        cash*(10000n+monthly)**BigInt(months),
        10000n**BigInt(months)
      );
      const rows=[
        ["نقدی",tiers],
        ["چک یک‌ماهه",tiers.map(value=>cheque(value,1))],
        ["چک دوماهه",tiers.map(value=>cheque(value,2))],
        ["چک سه‌ماهه",tiers.map(value=>cheque(value,3))]
      ];
      const headers=["قیمت پایه","۱ تا ۹ عدد","۱۰ تا ۹۹ عدد","۱۰۰ عدد به بالا"];
      host.innerHTML='<div style="overflow-x:auto;border:1px solid #eee7df;border-radius:12px"><table style="width:100%;min-width:560px;border-collapse:collapse;font-size:12px"><thead><tr><th style="padding:10px;background:#fff5ec;text-align:right">نوع فروش</th>'+headers.map(x=>'<th style="padding:10px;background:#fff5ec;text-align:center">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr><th style="padding:10px;text-align:right;border-top:1px solid #eee">'+row[0]+'</th>'+row[1].map(value=>'<td style="padding:10px 8px;text-align:center;white-space:nowrap;border-top:1px solid #eee">'+formatPreviewMoney(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    }catch(error){
      host.innerHTML='<p class="message">پیش‌نمایش قابل محاسبه نیست: '+esc(error.message)+'</p>';
    }
  }

  ["previewWholesaleBase","monthlyRate","tier1","tier2","tier3","wholesaleEnabled","wholesaleType","wholesaleValue"].forEach(name=>{
    const field=form.elements[name];
    if(field){
      field.addEventListener("input",renderPricingPreview);
      field.addEventListener("change",renderPricingPreview);
    }
  });

  form.onsubmit=async event=>{
    event.preventDefault();
    saveButton.disabled=true;
    message.textContent="در حال ذخیره تنظیمات...";
    try{
      const payload={
        monthlyChequeRateBps:percentToBps("monthlyRate"),
        cashTier1DiscountBps:percentToBps("tier1"),
        cashTier2DiscountBps:percentToBps("tier2"),
        cashTier3DiscountBps:percentToBps("tier3"),
        retailDiscountEnabled:form.elements.retailEnabled.checked,
        retailDiscountType:form.elements.retailType.value,
        retailDiscountValue:amountValue("retailValue"),
        wholesaleDiscountEnabled:form.elements.wholesaleEnabled.checked,
        wholesaleDiscountType:form.elements.wholesaleType.value,
        wholesaleDiscountValue:amountValue("wholesaleValue"),
        customBasketEnabled:form.elements.customBasketEnabled.checked,
        customBasketProfitShareBps:percentToBps("customBasketProfitShare")
      };
      const result=await api("/admin/pricing-settings",{
        method:"PATCH",
        body:JSON.stringify(payload)
      });
      const reloaded=await loadSettings();
      message.textContent=reloaded
        ? "تنظیمات ذخیره و از سرور دوباره دریافت شد."
        : "ذخیره انجام شد، اما بازخوانی مجدد تنظیمات ناموفق بود.";
    }catch(error){
      message.textContent="ذخیره انجام نشد: "+error.message;
    }finally{
      saveButton.disabled=false;
    }
  };

  document.getElementById("reloadPricingSettings").onclick=loadSettings;
  await loadSettings();
}



async function chequesPage() {
  const main = document.getElementById("main");
  if (!main) return;

  const money = value => {
    try {
      return new Intl.NumberFormat("fa-IR").format(BigInt(value || 0)) + " تومان";
    } catch {
      return "—";
    }
  };

  const statusLabels = {
    REGISTERED: "ثبت‌شده",
    PRESENTED: "ارائه‌شده به بانک",
    CLEARED: "وصول‌شده",
    BOUNCED: "برگشتی",
    REPLACED: "جایگزین‌شده",
    CANCELLED: "باطل‌شده"
  };

  const statusClasses = {
    REGISTERED: "registered",
    PRESENTED: "presented",
    CLEARED: "cleared",
    BOUNCED: "bounced",
    REPLACED: "replaced",
    CANCELLED: "cancelled"
  };

  main.innerHTML = `
    <section class="panel radin-cheque-intro">
      <div class="header">
        <div>
          <h2>دفتر چک رادین</h2>
          <div class="muted">ثبت، پیگیری سررسید و مدیریت وضعیت چک‌های مشتریان</div>
        </div>
        <span class="radin-settings-mark">RADIN CHEQUES</span>
      </div>
      <p class="muted">تا پیش از وصول قطعی، چک دریافت مالی محسوب نمی‌شود؛ با ثبت وضعیت وصول‌شده، دریافت تأییدشده در دفتر مالی ثبت خواهد شد.</p>
    </section>

    <section class="panel radin-cheque-summary-panel" ${currentStaff?.role==="SELLER"?"hidden":""}>
      <div class="radin-cheque-heading">
        <div>
          <h3>خلاصه وضعیت دفتر چک</h3>
          <div class="muted">آمار و مبالغ بر اساس اطلاعات ثبت‌شده در سرور</div>
        </div>
        <span class="radin-settings-mark">LIVE SUMMARY</span>
      </div>
      <div id="chequeSummary" class="radin-cheque-summary-grid">
        <div class="radin-cheque-summary-card"><span>گزارش</span><strong>در حال دریافت...</strong></div>
      </div>
    </section>

    <section class="panel radin-cheque-followup-panel">
      <div class="radin-cheque-heading">
        <div>
          <h3>پیگیری سررسید چک‌ها</h3>
          <div class="muted">چک‌های فعال و نیازمند پیگیری</div>
        </div>
      </div>
      <div id="chequeFollowup">
        <p class="muted">در حال دریافت فهرست پیگیری...</p>
      </div>
    </section>

    <section class="panel">
      <div class="radin-cheque-heading">
        <h3>ثبت چک جدید</h3>
        <span class="muted">فیلدهای ستاره‌دار الزامی هستند.</span>
      </div>
      <form id="chequeCreateForm" class="radin-cheque-form">
        <label class="field">شناسه مشتری *
          <input name="customerId" required maxlength="100" placeholder="شناسه مشتری">
        </label>
        <label class="field">شناسه سفارش
          <input name="orderId" maxlength="100" placeholder="اختیاری">
        </label>
        <label class="field">شماره چک *
          <input name="chequeNumber" required maxlength="80">
        </label>
        <label class="field">نام بانک *
          <input name="bankName" required maxlength="120">
        </label>
        <label class="field">نام صادرکننده *
          <input name="issuerName" required maxlength="160">
        </label>
        <label class="field">مبلغ چک به تومان *
          <input name="amount" type="number" min="1" step="1" required>
        </label>
        <label class="field">تاریخ سررسید *
          <input name="dueDate" type="date" required>
        </label>
        <label class="field">شناسه چک قبلی (برای چک جایگزین)
          <input name="replacementOfId" maxlength="100" placeholder="اختیاری">
        </label>
        <label class="field radin-cheque-wide">توضیحات
          <textarea name="note" rows="2" maxlength="1000"></textarea>
        </label>
        <div class="radin-cheque-wide">
          <button class="btn" type="submit" id="saveChequeBtn">ثبت چک</button>
        </div>
      </form>
      <div id="chequeFormMessage" class="message"></div>
    </section>

    <section class="panel">
      <div class="radin-cheque-heading">
        <div>
          <h3>فهرست چک‌ها</h3>
          <div class="muted">برای مشاهده سوابق هر چک، بخش تاریخچه را باز کنید.</div>
        </div>
        <div class="radin-cheque-filters">
          <select id="chequeStatusFilter">
            <option value="">همه وضعیت‌ها</option>
            <option value="REGISTERED">ثبت‌شده</option>
            <option value="PRESENTED">ارائه‌شده</option>
            <option value="CLEARED">وصول‌شده</option>
            <option value="BOUNCED">برگشتی</option>
            <option value="REPLACED">جایگزین‌شده</option>
            <option value="CANCELLED">باطل‌شده</option>
          </select>
<div class="radin-cheque-advanced-filters">
  <label>
    جست‌وجوی مشتری، شماره چک یا بانک
    <input id="chequeSearchText" type="search"
      placeholder="نام، موبایل، شماره چک، بانک یا صادرکننده">
  </label>
  <label>
    از تاریخ سررسید
    <input id="chequeDueFrom" type="date">
  </label>
  <label>
    تا تاریخ سررسید
    <input id="chequeDueTo" type="date">
  </label>
  <button type="button" class="btn alt" id="clearChequeFilters">
    پاک‌کردن فیلترها
  </button>
</div>

          <button class="btn alt" type="button" id="reloadCheques">به‌روزرسانی</button>
        </div>
      </div>
      <div id="chequesList" class="radin-cheque-list">
        <p class="muted">در حال دریافت اطلاعات...</p>
      </div>
    </section>
  `;


main.insertAdjacentHTML("beforeend", `
  <section class="panel radin-followup-panel" id="chequeFollowUpPanel">
    <div class="radin-cheque-heading">
      <h3>ثبت و مشاهده سوابق پیگیری</h3>
      <span class="muted">تاریخچه تماس‌ها و اقدامات هر چک</span>
    </div>
    <form id="chequeFollowUpForm" class="radin-followup-form">
      <label class="field">انتخاب چک
        <select id="followUpChequeId" required>
          <option value="">در حال دریافت چک‌ها...</option>
        </select>
      </label>
      <label class="field">روش پیگیری
        <select id="followUpMethod">
          <option value="CALL">تماس تلفنی</option>
          <option value="IN_PERSON">مراجعه حضوری</option>
          <option value="MESSAGE">پیام</option>
          <option value="OTHER">سایر</option>
        </select>
      </label>
      <label class="field">نتیجه پیگیری
        <select id="followUpResult">
          <option value="REACHED">پاسخ‌گو بود</option>
          <option value="NO_ANSWER">پاسخ نداد</option>
          <option value="PROMISED">وعده پرداخت داد</option>
          <option value="PAYMENT_MADE">پرداخت انجام شد</option>
          <option value="DISPUTE">اعتراض یا اختلاف</option>
          <option value="OTHER">سایر</option>
        </select>
      </label>
      <label class="field">تاریخ اقدام بعدی (اختیاری)
        <input id="followUpNextDate" type="datetime-local">
      </label>
      <label class="field radin-followup-note">یادداشت پیگیری
        <textarea id="followUpNote" rows="3" maxlength="2000" required placeholder="شرح تماس، قول پرداخت یا نتیجه پیگیری..."></textarea>
      </label>
      <div class="radin-followup-actions">
        <button class="btn" type="submit">ثبت پیگیری</button>
        <button class="btn alt" type="button" id="reloadFollowUps">نمایش سوابق</button>
      </div>
      <p id="followUpMessage" class="muted" aria-live="polite"></p>
    </form>
    <div id="chequeFollowUpHistory" class="radin-followup-history">
      <p class="muted">برای مشاهده سوابق، یک چک انتخاب کن.</p>
    </div>
  </section>
`);


main.insertAdjacentHTML("beforeend", `
  <section class="panel radin-followup-tasks" id="chequeFollowUpTasks">
    <div class="radin-cheque-heading">
      <h3>کارهای پیگیری</h3>
      <span class="muted">برنامه اقدام‌های عقب‌افتاده و امروز</span>
    </div>
    <div class="radin-task-columns">
      <div>
        <h4>پیگیری‌های عقب‌افتاده</h4>
        <div id="overdueFollowUpTasks"><p class="muted">در حال دریافت...</p></div>
      </div>
      <div>
        <h4>اقدام‌های امروز</h4>
        <div id="todayFollowUpTasks"><p class="muted">در حال دریافت...</p></div>
      </div>
    </div>
    <button class="btn alt" type="button" id="reloadFollowUpTasks">به‌روزرسانی فهرست</button>
  </section>
`);

const overdueTasksBox = document.getElementById("overdueFollowUpTasks");
const todayTasksBox = document.getElementById("todayFollowUpTasks");

const renderFollowUpTask = item => {
  const cheque = item.cheque || {};
  const customer = cheque.customer || {};
  return `
    <article class="radin-task-item">
      <strong>چک ${esc(cheque.chequeNumber || "—")}</strong>
      <div>${esc(customer.name || customer.mobile || "مشتری")}</div>
      <div>${esc(money(cheque.amount || 0))}</div>
      <div class="muted">بانک: ${esc(cheque.bankName || "—")}</div>
      <div class="muted">اقدام: ${esc(item.nextActionAt ? new Date(item.nextActionAt).toLocaleString("fa-IR") : "—")}</div>
      <p>${esc(item.note || "")}</p>
      <div class="radin-task-buttons"><button class="btn alt radin-task-open" type="button" data-cheque-id="${esc(cheque.id || "")}">ثبت پیگیری جدید</button><button class="btn radin-task-complete" type="button" data-task-id="${esc(item.id)}">انجام شد</button></div>
    </article>
  `;
};

const loadFollowUpTasks = async () => {
  overdueTasksBox.innerHTML = '<p class="muted">در حال دریافت...</p>';
  todayTasksBox.innerHTML = '<p class="muted">در حال دریافت...</p>';

  try {
    const data = await api("/admin/cheques/follow-ups/tasks");

    overdueTasksBox.innerHTML = data.overdue.length
      ? data.overdue.map(renderFollowUpTask).join("")
      : '<p class="muted">پیگیری عقب‌افتاده‌ای وجود ندارد.</p>';

    todayTasksBox.innerHTML = data.todayTasks.length
      ? data.todayTasks.map(renderFollowUpTask).join("")
      : '<p class="muted">برای امروز اقدامی ثبت نشده است.</p>';


    document.querySelectorAll(".radin-task-complete").forEach(button => {
      button.addEventListener("click", async () => {
        const id = button.dataset.taskId;
        if (!id || !confirm("این اقدام پیگیری به‌عنوان انجام‌شده ثبت شود؟")) return;

        button.disabled = true;
        try {
          await api("/admin/cheques/follow-ups/" +
            encodeURIComponent(id) + "/complete", {
              method: "PATCH",
              body: JSON.stringify({})
            });
          await loadFollowUpTasks();
        } catch (error) {
          alert(error.message || "ثبت تکمیل پیگیری ناموفق بود.");
          button.disabled = false;
        }
      });
    });

document.querySelectorAll(".radin-task-open").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset.chequeId;
        if (id && followUpSelect.querySelector(`option[value="${CSS.escape(id)}"]`)) {
          followUpSelect.value = id;
          loadFollowUpHistory();
          document.getElementById("chequeFollowUpPanel").scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }
      });
    });
  } catch (error) {
    const message = esc(error.message || "دریافت فهرست کارها ناموفق بود.");
    overdueTasksBox.innerHTML = `<p class="muted">${message}</p>`;
    todayTasksBox.innerHTML = `<p class="muted">${message}</p>`;
  }
};

document.getElementById("reloadFollowUpTasks")
  .addEventListener("click", loadFollowUpTasks);


const followUpSelect = document.getElementById("followUpChequeId");
const followUpForm = document.getElementById("chequeFollowUpForm");
const followUpMessage = document.getElementById("followUpMessage");
const followUpHistory = document.getElementById("chequeFollowUpHistory");

const followUpMethodLabels = {
  CALL: "تماس تلفنی",
  IN_PERSON: "مراجعه حضوری",
  MESSAGE: "پیام",
  OTHER: "سایر"
};

const followUpResultLabels = {
  REACHED: "پاسخ‌گو بود",
  NO_ANSWER: "پاسخ نداد",
  PROMISED: "وعده پرداخت",
  PAYMENT_MADE: "پرداخت انجام شد",
  DISPUTE: "اعتراض یا اختلاف",
  OTHER: "سایر"
};

const loadFollowUpOptions = async () => {
  try {
    const rows = await api("/admin/cheques");
    const selected = followUpSelect.value;
    followUpSelect.innerHTML =
      '<option value="">انتخاب چک...</option>' +
      rows.map(item => {
        const label = [
          "شماره " + item.chequeNumber,
          item.customer?.name || item.customerId,
          money(item.amount)
        ].join(" | ");
        return `<option value="${esc(item.id)}">${esc(label)}</option>`;
      }).join("");
    if (rows.some(item => item.id === selected)) {
      followUpSelect.value = selected;
    }
  } catch (error) {
    followUpSelect.innerHTML = '<option value="">دریافت چک‌ها ناموفق بود</option>';
    followUpMessage.textContent = error.message || "خطا در دریافت فهرست چک‌ها.";
  }
};

const loadFollowUpHistory = async () => {
  const id = followUpSelect.value;
  if (!id) {
    followUpHistory.innerHTML = '<p class="muted">ابتدا یک چک انتخاب کن.</p>';
    return;
  }

  followUpHistory.innerHTML = '<p class="muted">در حال دریافت سوابق...</p>';

  try {
    const rows = await api(
      "/admin/cheques/" + encodeURIComponent(id) + "/follow-ups"
    );

    if (!rows.length) {
      followUpHistory.innerHTML = '<p class="muted">هنوز سابقه‌ای برای این چک ثبت نشده است.</p>';
      return;
    }

    followUpHistory.innerHTML = rows.map(item => `
      <article class="radin-followup-entry">
        <div class="radin-followup-entry-head">
          <strong>${esc(followUpResultLabels[item.result] || item.result)}</strong>
          <span>${esc(followUpMethodLabels[item.method] || item.method)}</span>
        </div>
        <p>${esc(item.note)}</p>
        <div class="muted">
          ثبت: ${esc(item.createdAt ? new Date(item.createdAt).toLocaleString("fa-IR") : "—")}
          · ثبت‌کننده: ${esc(item.recordedBy?.name || "—")}
        </div>
        ${item.nextActionAt ? `<div class="radin-followup-next">اقدام بعدی: ${esc(new Date(item.nextActionAt).toLocaleString("fa-IR"))}</div>` : ""}
      </article>
    `).join("");
  } catch (error) {
    followUpHistory.innerHTML = `<p class="muted">${esc(error.message || "دریافت سوابق ناموفق بود.")}</p>`;
  }
};

followUpSelect.addEventListener("change", loadFollowUpHistory);
document.getElementById("reloadFollowUps").addEventListener("click", loadFollowUpHistory);

followUpForm.addEventListener("submit", async event => {
  event.preventDefault();

  const chequeId = followUpSelect.value;
  const note = document.getElementById("followUpNote").value.trim();

  if (!chequeId || !note) {
    followUpMessage.textContent = "چک و یادداشت پیگیری را وارد کن.";
    return;
  }

  const rawDate = document.getElementById("followUpNextDate").value;
  const payload = {
    method: document.getElementById("followUpMethod").value,
    result: document.getElementById("followUpResult").value,
    note,
    nextActionAt: rawDate ? new Date(rawDate).toISOString() : null
  };

  const submitButton = followUpForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  followUpMessage.textContent = "در حال ثبت پیگیری...";

  try {
    await api("/admin/cheques/" + encodeURIComponent(chequeId) + "/follow-ups", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    followUpForm.reset();
    followUpSelect.value = chequeId;
    followUpMessage.textContent = "پیگیری با موفقیت ثبت شد.";
    await loadFollowUpTasks();
    await loadFollowUpHistory();
  } catch (error) {
    followUpMessage.textContent = error.message || "ثبت پیگیری انجام نشد.";
  } finally {
    submitButton.disabled = false;
  }
});

await loadFollowUpOptions();
await loadFollowUpTasks();


main.insertAdjacentHTML("afterbegin", `
  <section class="panel radin-due-alert-panel">
    <div class="radin-cheque-heading">
      <h3>هشدارهای خودکار سررسید</h3>
      <button class="btn alt" id="refreshDueAlerts" type="button">بروزرسانی هشدارها</button>
    </div>
    <div id="radinDueAlertsContent">
      <p class="muted">در حال دریافت هشدارها...</p>
    </div>
  </section>
`);

const loadDueAlerts = async () => {
  const target = document.getElementById("radinDueAlertsContent");
  if (!target) return;

  target.innerHTML = '<p class="muted">در حال بروزرسانی...</p>';

  try {
    const data = await api("/admin/cheques/due-alerts");
    const groups = [
      ["OVERDUE", "چک‌های عقب‌افتاده"],
      ["TODAY", "سررسید امروز"],
      ["DAYS_1_3", "۱ تا ۳ روز مانده"],
      ["DAYS_4_7", "۴ تا ۷ روز مانده"]
    ];

    const moneyAlert = value => {
      try {
        return new Intl.NumberFormat("fa-IR").format(BigInt(value || 0)) + " تومان";
      } catch {
        return "—";
      }
    };

    target.innerHTML = groups.map(([key, title]) => {
      const items = data.alerts?.[key] || [];
      return `
        <div class="radin-due-alert-group radin-due-${key.toLowerCase()}">
          <div class="radin-due-alert-title">
            <strong>${title}</strong>
            <span>${items.length.toLocaleString("fa-IR")} چک</span>
          </div>
          ${items.length ? items.map(item => `
            <div class="radin-due-alert-item">
              <strong>چک ${esc(item.chequeNumber || "—")}</strong>
              <span>${esc(item.customer?.name || "مشتری")}</span>
              <span>${esc(item.customer?.mobile || "")}</span>
              <span>${moneyAlert(item.amount)}</span>
              <span>سررسید: ${esc(item.dueDate)}</span>
              <span>${esc(item.bankName || "")}</span>
            </div>
          `).join("") : '<p class="muted">موردی وجود ندارد.</p>'}
        </div>
      `;
    }).join("");
  } catch (error) {
    target.innerHTML = `<p class="error">${esc(error.message || "دریافت هشدارها ناموفق بود.")}</p>`;
  }
};

document.getElementById("refreshDueAlerts")?.addEventListener("click", loadDueAlerts);


main.insertAdjacentHTML("afterbegin", `
  <section class="panel radin-cheque-export-panel">
    <div class="radin-cheque-heading">
      <div>
        <h3>گزارش و خروجی دفتر چک</h3>
        <p class="muted">دریافت فهرست چک‌ها برای نگهداری و بررسی در Excel</p>
      </div>

      <select id="chequeReportType" class="radin-cheque-report-select"
        aria-label="نوع گزارش دفتر چک">
        <option value="ALL">همه چک‌ها</option>
        <option value="BOUNCED">چک‌های برگشتی</option>
        <option value="CLEARED">چک‌های وصول‌شده</option>
        <option value="ACTIVE">چک‌های فعال در انتظار وصول</option>
        <option value="OVERDUE">چک‌های سررسید گذشته</option>
        <option value="TODAY">چک‌های سررسید امروز</option>
        <option value="NEXT7">چک‌های هفت روز آینده</option>
      </select>

      <button class="btn radin-cheque-export-button" id="radinExportChequesCsv" type="button">
        دریافت فایل Excel
      </button>
    </div>
    <p id="radinChequeExportMessage" class="muted" aria-live="polite"></p>
  </section>
`);



main.insertAdjacentHTML("afterbegin", `
  <section class="panel radin-expense-report" id="radinChequeExpenseReport" ${currentStaff?.role==="SELLER"?"hidden":""}>
    <div class="radin-cheque-heading">
      <div>
        <h3>گزارش مدیریتی هزینه‌های چک</h3>
        <p class="muted">هزینه‌های جانبی چک؛ مستقل از اصل مبلغ چک</p>
      </div>
      <button class="btn alt" type="button" id="refreshChequeExpenseReport">به‌روزرسانی گزارش</button>
    </div>

    <div class="radin-expense-report-filters">
      <label>از تاریخ
        <input type="date" id="expenseReportFrom">
      </label>
      <label>تا تاریخ
        <input type="date" id="expenseReportTo">
      </label>
      <label>وضعیت
        <select id="expenseReportStatus">
          <option value="">همه وضعیت‌ها</option>
          <option value="PENDING">در انتظار</option>
          <option value="PAID">پرداخت‌شده</option>
          <option value="RECOVERED">دریافت‌شده از مشتری</option>
          <option value="WAIVED">بخشوده‌شده</option>
          <option value="CANCELLED">لغوشده</option>
        </select>
      </label>
      <label>پرداخت‌کننده
        <select id="expenseReportPayer">
          <option value="">همه</option>
          <option value="STORE">فروشگاه</option>
          <option value="CUSTOMER">مشتری</option>
          <option value="OTHER">شخص دیگر</option>
        </select>
      </label>
      <label>دسته هزینه
        <select id="expenseReportCategory">
          <option value="">همه دسته‌ها</option>
          <option value="BANK_FEE">هزینه بانکی</option>
          <option value="RETURN_PENALTY">جریمه برگشت</option>
          <option value="LEGAL_FEE">هزینه حقوقی</option>
          <option value="FOLLOW_UP">هزینه پیگیری</option>
          <option value="OTHER">سایر</option>
        </select>
      </label>
    </div>

    <div class="radin-expense-report-actions">
      <button class="btn" type="button" id="runChequeExpenseReport">اعمال فیلتر و نمایش</button>
      <button class="btn alt" type="button" id="clearChequeExpenseReport">پاک‌کردن فیلترها</button>
      <button class="btn alt" type="button" id="exportChequeExpenseReport">خروجی CSV گزارش</button>
    </div>

    <p id="chequeExpenseReportMessage" class="muted" aria-live="polite"></p>
    <div id="chequeExpenseReportResult">
      <p class="muted">برای دریافت گزارش، دکمه نمایش را بزنید.</p>
    </div>
  </section>
`);

const expenseReportLabels = {
  status: {
    PENDING: "در انتظار تعیین تکلیف",
    PAID: "پرداخت‌شده",
    RECOVERED: "دریافت‌شده از مشتری",
    WAIVED: "بخشوده‌شده",
    CANCELLED: "لغوشده"
  },
  payer: {
    STORE: "فروشگاه",
    CUSTOMER: "مشتری",
    OTHER: "شخص دیگر"
  },
  category: {
    BANK_FEE: "هزینه بانکی",
    RETURN_PENALTY: "جریمه برگشت",
    LEGAL_FEE: "هزینه حقوقی",
    FOLLOW_UP: "هزینه پیگیری",
    OTHER: "سایر"
  }
};

let currentChequeExpenseReport = null;

const runChequeExpenseReport = async () => {
  const resultBox = document.getElementById("chequeExpenseReportResult");
  const message = document.getElementById("chequeExpenseReportMessage");
  const button = document.getElementById("runChequeExpenseReport");
  if (!resultBox || !message || !button) return;

  const params = new URLSearchParams();
  const fields = {
    from: "expenseReportFrom",
    to: "expenseReportTo",
    status: "expenseReportStatus",
    payer: "expenseReportPayer",
    category: "expenseReportCategory"
  };

  for (const [key, id] of Object.entries(fields)) {
    const value = document.getElementById(id)?.value || "";
    if (value) params.set(key, value);
  }

  if (params.get("from") && params.get("to") && params.get("from") > params.get("to")) {
    message.textContent = "تاریخ شروع نباید بعد از تاریخ پایان باشد.";
    return;
  }

  button.disabled = true;
  message.textContent = "در حال دریافت گزارش...";
  resultBox.innerHTML = '<p class="muted">در حال محاسبه...</p>';

  try {
    const query = params.toString();
    const report = await api("/admin/cheque-expenses/summary" + (query ? "?" + query : ""));
    currentChequeExpenseReport = report;

    const total = report.total || { count: 0, amount: "0" };

    const renderRows = (rows, key, title) => {
      if (!rows?.length) {
        return '<section class="radin-expense-report-group"><h4>' + title +
          '</h4><p class="muted">اطلاعاتی وجود ندارد.</p></section>';
      }

      return '<section class="radin-expense-report-group"><h4>' + title + '</h4>' +
        rows.map(row => {
          const label = expenseReportLabels[key]?.[row[key]] || row[key] || "—";
          return '<div class="radin-expense-report-row"><strong>' + esc(label) +
            '</strong><span>' + Number(row.count || 0).toLocaleString("fa-IR") +
            ' مورد</span><b>' + money(row.amount || "0") + '</b></div>';
        }).join("") + '</section>';
    };

    resultBox.innerHTML =
      '<div class="radin-expense-report-total">' +
        '<div><small>تعداد هزینه‌ها</small><strong>' +
          Number(total.count || 0).toLocaleString("fa-IR") + '</strong></div>' +
        '<div><small>مجموع مبلغ ثبت‌شده</small><strong>' +
          money(total.amount || "0") + '</strong></div>' +
      '</div>' +
      '<div class="radin-expense-status-cards">' +
        Object.entries(expenseReportLabels.status).map(([key, label]) =>
          '<div><small>' + esc(label) + '</small><strong>' +
          money(report.statusTotals?.[key] || "0") + '</strong></div>'
        ).join("") +
      '</div>' +
      '<div class="radin-expense-report-groups">' +
        renderRows(report.byPayer, "payer", "تفکیک بر اساس پرداخت‌کننده") +
        renderRows(report.byCategory, "category", "تفکیک بر اساس دسته هزینه") +
        renderRows(report.byStatus, "status", "تفکیک بر اساس وضعیت") +
      '</div>';

    message.textContent = "گزارش با موفقیت به‌روزرسانی شد.";
  } catch (error) {
    currentChequeExpenseReport = null;
    resultBox.innerHTML = '<p class="message">دریافت گزارش ناموفق بود: ' +
      esc(error.message) + '</p>';
    message.textContent = "گزارش دریافت نشد.";
  } finally {
    button.disabled = false;
  }
};

document.getElementById("runChequeExpenseReport").addEventListener("click", runChequeExpenseReport);
document.getElementById("refreshChequeExpenseReport").addEventListener("click", runChequeExpenseReport);

document.getElementById("clearChequeExpenseReport").addEventListener("click", () => {
  for (const id of [
    "expenseReportFrom",
    "expenseReportTo",
    "expenseReportStatus",
    "expenseReportPayer",
    "expenseReportCategory"
  ]) {
    const field = document.getElementById(id);
    if (field) field.value = "";
  }
  runChequeExpenseReport();
});

document.getElementById("exportChequeExpenseReport").addEventListener("click", () => {
  if (!currentChequeExpenseReport) {
    alert("ابتدا گزارش را دریافت کنید.");
    return;
  }

  const report = currentChequeExpenseReport;
  const rows = [["بخش", "عنوان", "تعداد", "مبلغ (تومان)"]];

  rows.push(["مجموع", "کل هزینه‌های ثبت‌شده", report.total?.count || 0, report.total?.amount || "0"]);

  for (const [key, label] of Object.entries(expenseReportLabels.status)) {
    rows.push(["وضعیت", label, "", report.statusTotals?.[key] || "0"]);
  }

  for (const [key, title] of [
    ["byPayer", "پرداخت‌کننده"],
    ["byCategory", "دسته هزینه"],
    ["byStatus", "وضعیت"]
  ]) {
    for (const item of report[key] || []) {
      const field = key === "byPayer" ? "payer" : key === "byCategory" ? "category" : "status";
      rows.push([
        title,
        expenseReportLabels[field]?.[item[field]] || item[field],
        item.count,
        item.amount
      ]);
    }
  }

  const csv = "\uFEFF" + rows.map(row =>
    row.map(value => '"' + String(value ?? "").replace(/"/g, '""') + '"').join(",")
  ).join("\r\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "radin-cheque-expenses-report.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});


document.getElementById("radinExportChequesCsv")?.addEventListener("click", async () => {
  const button = document.getElementById("radinExportChequesCsv");
  const message = document.getElementById("radinChequeExportMessage");
  if (!button || !message) return;

  button.disabled = true;
  message.textContent = "در حال آماده‌سازی گزارش...";

  try {
    const payload = await api("/admin/cheques");
    let rows = Array.isArray(payload)
      ? payload
      : (payload.cheques || payload.items || []);

    if (!Array.isArray(rows)) {
      throw new Error("ساختار اطلاعات دریافتی قابل شناسایی نیست.");
    }

    const labels = {
      REGISTERED: "ثبت‌شده",
      PRESENTED: "ارائه‌شده به بانک",
      CLEARED: "وصول‌شده",
      BOUNCED: "برگشتی",
      REPLACED: "جایگزین‌شده",
      CANCELLED: "باطل‌شده"
    };

    const statusFilter =
      document.getElementById("chequeStatusFilter")?.value || "";
    const searchText =
      (document.getElementById("chequeSearchText")?.value || "")
        .trim().toLocaleLowerCase();
    const dueFrom =
      document.getElementById("chequeDueFrom")?.value || "";
    const dueTo =
      document.getElementById("chequeDueTo")?.value || "";
    const reportType =
      document.getElementById("chequeReportType")?.value || "ALL";

    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());

    const part = key => parts.find(x => x.type === key)?.value || "";
    const today = `${part("year")}-${part("month")}-${part("day")}`;

    const todayDate = new Date(today + "T00:00:00Z");
    const next7Date = new Date(todayDate);
    next7Date.setUTCDate(next7Date.getUTCDate() + 7);
    const next7 = next7Date.toISOString().slice(0, 10);

    rows = rows.filter(item => {
      const due = item.dueDate
        ? String(item.dueDate).slice(0, 10)
        : "";

      const searchable = [
        item.chequeNumber,
        item.bankName,
        item.issuerName,
        item.customer?.name,
        item.customer?.mobile,
        item.customerId,
        item.order?.orderNumber,
        item.orderId
      ].filter(Boolean).join(" ").toLocaleLowerCase();

      if (statusFilter && item.status !== statusFilter) return false;
      if (searchText && !searchable.includes(searchText)) return false;
      if (dueFrom && (!due || due < dueFrom)) return false;
      if (dueTo && (!due || due > dueTo)) return false;

      const active = ["REGISTERED", "PRESENTED"].includes(item.status);

      switch (reportType) {
        case "BOUNCED":
          return item.status === "BOUNCED";
        case "CLEARED":
          return item.status === "CLEARED";
        case "ACTIVE":
          return active;
        case "OVERDUE":
          return active && due && due < today;
        case "TODAY":
          return active && due === today;
        case "NEXT7":
          return active && due > today && due <= next7;
        default:
          return true;
      }
    });

    if (!rows.length) {
      message.textContent = "با فیلترهای انتخاب‌شده چکی پیدا نشد.";
      return;
    }

    const reportLabels = {
      ALL: "همه چک‌ها",
      BOUNCED: "چک‌های برگشتی",
      CLEARED: "چک‌های وصول‌شده",
      ACTIVE: "چک‌های فعال در انتظار وصول",
      OVERDUE: "چک‌های سررسید گذشته",
      TODAY: "چک‌های سررسید امروز",
      NEXT7: "چک‌های هفت روز آینده"
    };

    const totalAmount = rows.reduce(
      (sum, item) => sum + BigInt(item.amount || 0),
      0n
    );

    const columns = [
      ["chequeNumber", "شماره چک"],
      ["customerName", "نام مشتری"],
      ["customerMobile", "موبایل مشتری"],
      ["bankName", "نام بانک"],
      ["issuerName", "صادرکننده چک"],
      ["amount", "مبلغ (تومان)"],
      ["dueDate", "تاریخ سررسید"],
      ["status", "وضعیت"],
      ["orderNumber", "شماره سفارش"],
      ["note", "توضیحات"],
      ["createdAt", "تاریخ ثبت"],
      ["replacementNumber", "شماره چک جایگزین‌شده"]
    ];

    const csvCell = value => {
      let text = value == null ? "" : String(value);
      text = text.replace(/[\r\n]+/g, " ").trim();
      return '"' + text.replace(/"/g, '""') + '"';
    };

    const dataRows = rows.map(item => {
      const values = {
        chequeNumber: item.chequeNumber,
        customerName: item.customer?.name || "",
        customerMobile: item.customer?.mobile || "",
        bankName: item.bankName,
        issuerName: item.issuerName,
        amount: item.amount,
        dueDate: item.dueDate ? String(item.dueDate).slice(0, 10) : "",
        status: labels[item.status] || item.status || "",
        orderNumber: item.order?.orderNumber || "",
        note: item.note || "",
        createdAt: item.createdAt ? String(item.createdAt).slice(0, 10) : "",
        replacementNumber: item.replacementOf?.chequeNumber || ""
      };

      return columns.map(([key]) => csvCell(values[key])).join(",");
    });

    const summaryRows = [
      [csvCell("گزارش دفتر چک")],
      [csvCell("نوع گزارش"), csvCell(reportLabels[reportType])],
      [csvCell("تاریخ تهیه"), csvCell(today)],
      [csvCell("تعداد چک‌ها"), csvCell(rows.length)],
      [csvCell("مجموع مبلغ (تومان)"), csvCell(totalAmount.toString())],
      []
    ];

    const header = columns.map(([, title]) => csvCell(title)).join(",");
    const csv = "\uFEFF" + [
      ...summaryRows.map(row => row.join(",")),
      header,
      ...dataRows
    ].join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `radin-cheques-${reportType.toLowerCase()}-${today}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    message.textContent =
      `${rows.length.toLocaleString("fa-IR")} چک | مجموع مبلغ: ` +
      `${totalAmount.toLocaleString("fa-IR")} تومان | فایل گزارش آماده شد.`;

  } catch (error) {
    message.textContent = error.message || "ساخت گزارش ناموفق بود.";
  } finally {
    button.disabled = false;
  }
});

const list = document.getElementById("chequesList");
  const message = document.getElementById("chequeFormMessage");
  const summaryBox = document.getElementById("chequeSummary");
  const followupBox = document.getElementById("chequeFollowup");

  const loadChequeFollowup = async () => {
    try {
      const result = await api("/admin/cheques/follow-up");

      const renderList = (items, emptyText) => {
        if (!items.length) return `<p class="muted">${emptyText}</p>`;

        return items.map(item => {
          const date = new Date(item.dueDate).toLocaleDateString("fa-IR");
          const customer = item.customer?.name || "مشتری بدون نام";
          const mobile = item.customer?.mobile || "";
          const amount = money(item.amount);
          const order = item.order?.orderNumber
            ? "فاکتور " + esc(item.order.orderNumber)
            : "چک حساب مشتری";

          return `
            <article class="radin-cheque-followup-item">
              <div class="radin-cheque-followup-top">
                <strong>چک ${esc(item.chequeNumber)}</strong>
                <span>${esc(date)}</span>
              </div>
              <div class="radin-cheque-followup-customer">${esc(customer)}</div>
              <div class="muted">${esc(mobile)} · ${esc(item.bankName || "")}</div>
              <div class="radin-cheque-followup-bottom">
                <strong>${amount}</strong>
                <small>${order}</small>
              </div>
            </article>`;
        }).join("");
      };

      followupBox.innerHTML = `
        <div class="radin-cheque-followup-columns">
          <div>
            <h4>سررسیدگذشته (${result.overdue?.length || 0})</h4>
            ${renderList(result.overdue || [], "چک سررسیدگذشته‌ای وجود ندارد.")}
          </div>
          <div>
            <h4>سررسید تا ۷ روز آینده (${result.dueSoon?.length || 0})</h4>
            ${renderList(result.dueSoon || [], "چک نزدیک سررسیدی وجود ندارد.")}
          </div>
        </div>`;
    } catch (error) {
      followupBox.innerHTML =
        '<p class="message">دریافت فهرست پیگیری ناموفق بود: ' +
        esc(error.message) + '</p>';
    }
  };



  const loadChequeSummary = async () => {
    if (currentStaff?.role === "SELLER") return;
    try {
      const result = await api("/admin/cheques/summary");
      const data = result?.summary || {};

      const cards = [
        ["کل چک‌ها", data.total],
        ["ثبت‌شده", data.REGISTERED],
        ["ارائه‌شده به بانک", data.PRESENTED],
        ["وصول‌شده", data.CLEARED],
        ["برگشتی", data.BOUNCED],
        ["سررسید نزدیک (۷ روز)", data.DUE_SOON],
        ["سررسیدگذشته", data.OVERDUE]
      ];

      summaryBox.innerHTML = cards.map(([label, item]) => {
        const count = Number(item?.count || 0);
        const amount = money(item?.amount || "0");
        return `<article class="radin-cheque-summary-card">
          <span>${label}</span>
          <strong>${new Intl.NumberFormat("fa-IR").format(count)} فقره</strong>
          <small>${amount}</small>
        </article>`;
      }).join("");
    } catch (error) {
      summaryBox.innerHTML =
        '<p class="message">دریافت گزارش ناموفق بود: ' + esc(error.message) + '</p>';
    }
  };

  const loadCheques = async () => {
    await loadChequeSummary();
      await loadChequeFollowup();
    list.innerHTML = '<p class="muted">در حال دریافت اطلاعات...</p>';
    try {
      const status = document.getElementById("chequeStatusFilter").value;
      const query = status ? "?status=" + encodeURIComponent(status) : "";
      const result = await api("/admin/cheques" + query);

let rows = Array.isArray(result) ? result : (result?.cheques || []);

const searchText = (document.getElementById("chequeSearchText")?.value || "")
  .trim().toLocaleLowerCase();
const dueFrom = document.getElementById("chequeDueFrom")?.value || "";
const dueTo = document.getElementById("chequeDueTo")?.value || "";

rows = rows.filter(c => {
  const searchable = [
    c.chequeNumber, c.bankName, c.issuerName,
    c.customer?.name, c.customer?.mobile, c.customerId,
    c.order?.orderNumber, c.orderId
  ].filter(Boolean).join(" ").toLocaleLowerCase();

  const dueDate = c.dueDate ? String(c.dueDate).slice(0, 10) : "";
  const matchesText = !searchText || searchable.includes(searchText);
  const matchesFrom = !dueFrom || (dueDate && dueDate >= dueFrom);
  const matchesTo = !dueTo || (dueDate && dueDate <= dueTo);

  return matchesText && matchesFrom && matchesTo;
});


      if (!rows.length) {
        list.innerHTML = '<p class="muted">چکی برای نمایش پیدا نشد.</p>';
        return;
      }

      list.innerHTML = rows.map(c => {
        const actions = [];
        if (currentStaff?.role !== "SELLER") {
          if (c.status === "REGISTERED") {
            actions.push('<button class="btn alt" data-cheque-action="PRESENTED" data-id="' + esc(c.id) + '">تحویل به بانک</button>');
            actions.push('<button class="btn alt" data-cheque-action="CANCELLED" data-id="' + esc(c.id) + '">ابطال</button>');
          } else if (c.status === "PRESENTED") {
            actions.push('<button class="btn" data-cheque-action="CLEARED" data-id="' + esc(c.id) + '">ثبت وصول</button>');
            actions.push('<button class="btn alt" data-cheque-action="BOUNCED" data-id="' + esc(c.id) + '">ثبت برگشت</button>');
            actions.push('<button class="btn alt" data-cheque-action="CANCELLED" data-id="' + esc(c.id) + '">ابطال</button>');
          } else if (c.status === "BOUNCED") {
            actions.push('<button class="btn alt" data-cheque-action="CANCELLED" data-id="' + esc(c.id) + '">ابطال</button>');
          }
        }

        const history = (c.statusHistory || []).map(h =>
          '<div class="radin-cheque-history-row"><strong>' +
          esc(statusLabels[h.toStatus] || h.toStatus) +
          '</strong><span>' + esc(h.note || "بدون توضیح") +
          '</span><small>' + esc(h.createdAt ? new Date(h.createdAt).toLocaleString("fa-IR") : "") +
          '</small></div>'
        ).join("");

        return `
          <article class="radin-cheque-item">
            <div class="radin-cheque-item-top">
              <div>
                <strong>چک شماره ${esc(c.chequeNumber)}</strong>
                <div class="muted">${esc(c.bankName)} · ${esc(c.issuerName)}</div>
              </div>
              <span class="radin-cheque-status ${statusClasses[c.status] || ""}">
                ${esc(statusLabels[c.status] || c.status)}
              </span>
            </div>
            <div class="radin-cheque-data">
              <div><small>مبلغ</small><strong>${money(c.amount)}</strong></div>
              <div><small>سررسید</small><strong>${esc(c.dueDate ? new Date(c.dueDate).toLocaleDateString("fa-IR") : "—")}</strong></div>
              <div><small>مشتری</small><strong>${esc(c.customer?.name || c.customerId || "—")}</strong></div>
              <div><small>شناسه سفارش</small><strong>${esc(c.order?.orderNumber || c.orderId || "—")}</strong></div>
            </div>
            ${c.replacementOf ? '<p class="muted">جایگزین چک: ' + esc(c.replacementOf.chequeNumber) + '</p>' : ""}
            ${c.replacements?.length ? '<p class="muted">تعداد چک جایگزین ثبت‌شده: ' + c.replacements.length + '</p>' : ""}

            <section class="radin-cheque-expenses">
              <button type="button" class="btn alt" data-load-cheque-expenses="${esc(c.id)}">
                ${currentStaff?.role==="SELLER"?"نمایش هزینه‌های جانبی":"نمایش و مدیریت هزینه‌های جانبی"}
              </button>
              <div class="radin-cheque-expense-panel" data-expense-panel="${esc(c.id)}" hidden>
                <div data-expense-list="${esc(c.id)}">
                  <p class="muted">برای مشاهده هزینه‌ها دکمه بالا را بزنید.</p>
                </div>
                <form class="radin-cheque-expense-form" data-cheque-expense-form="${esc(c.id)}" ${currentStaff?.role==="SELLER"?"hidden":""}>
                  <h4>ثبت هزینه جدید</h4>
                  <label>عنوان هزینه
                    <input name="title" required maxlength="160" placeholder="مثلاً کارمزد برگشت چک">
                  </label>
                  <p class="muted">هزینه پرداختی فروشگاه به‌صورت خودکار در حساب ۶۰۷۰ «هزینه‌های اداری و متفرقه» ثبت می‌شود.</p>
          <label>مبلغ (تومان)
                    <input name="amount" inputmode="numeric" required pattern="[0-9]+" placeholder="مبلغ به تومان">
                  </label>
                  <label>نوع هزینه
                    <select name="category" required>
                      <option value="BANK_FEE">هزینه بانکی</option>
                      <option value="RETURN_PENALTY">جریمه برگشت</option>
                      <option value="LEGAL_FEE">هزینه حقوقی</option>
                      <option value="FOLLOW_UP">هزینه پیگیری</option>
                      <option value="OTHER">سایر</option>
                    </select>
                  </label>
                  <label>پرداخت‌کننده
                    <select name="payer" required>
                      <option value="STORE">فروشگاه</option>
                      <option value="CUSTOMER">مشتری</option>
                      <option value="OTHER">شخص دیگر</option>
                    </select>
                  </label>
                  <label>توضیحات
                    <textarea name="note" rows="2" maxlength="1000"></textarea>
                  </label>
                  <button class="btn" type="submit">ثبت هزینه</button>
                  <p class="muted" data-expense-message="${esc(c.id)}"></p>
                </form>
              </div>
            </section>

            <div class="radin-cheque-actions">${actions.join("")}</div>
            <details class="radin-cheque-history">
              <summary>تاریخچه تغییر وضعیت (${(c.statusHistory || []).length})</summary>
              ${history || '<p class="muted">تاریخچه‌ای ثبت نشده است.</p>'}
            </details>
          </article>
        `;
      }).join("");
    } catch (error) {
      list.innerHTML = '<p class="message">دریافت چک‌ها ناموفق بود: ' + esc(error.message) + '</p>';
    }
  };

  document.getElementById("chequeCreateForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const amount = String(data.get("amount") || "").trim();

    if (!/^[1-9]\d{0,17}$/.test(amount)) {
      message.textContent = "مبلغ باید عدد صحیح و بزرگ‌تر از صفر باشد.";
      return;
    }

    const payload = {
      customerId: String(data.get("customerId") || "").trim(),
      orderId: String(data.get("orderId") || "").trim() || null,
      chequeNumber: String(data.get("chequeNumber") || "").trim(),
      bankName: String(data.get("bankName") || "").trim(),
      issuerName: String(data.get("issuerName") || "").trim(),
      amount,
      dueDate: String(data.get("dueDate") || ""),
      replacementOfId: String(data.get("replacementOfId") || "").trim() || null,
      note: String(data.get("note") || "").trim() || null
    };

    const button = document.getElementById("saveChequeBtn");
    button.disabled = true;
    message.textContent = "در حال ثبت چک...";
    try {
      await api("/admin/cheques", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      form.reset();
      message.textContent = "چک با موفقیت ثبت شد.";
      await loadCheques();
    } catch (error) {
      message.textContent = "ثبت چک ناموفق بود: " + error.message;
    } finally {
      button.disabled = false;
    }
  });

  list.addEventListener("click", async event => {
    const button = event.target.closest("[data-cheque-action]");
    if (!button) return;

    const labels = {
      PRESENTED: "تحویل به بانک",
      CLEARED: "وصول",
      BOUNCED: "برگشت",
      CANCELLED: "ابطال"
    };
    const action = button.dataset.chequeAction;
    const note = prompt("توضیح این تغییر وضعیت (اختیاری):") || "";

    if (!confirm("وضعیت چک به «" + labels[action] + "» تغییر کند؟")) return;

    button.disabled = true;
    try {
      await api("/admin/cheques/" + encodeURIComponent(button.dataset.id) + "/status", {
        method: "PATCH",
        body: JSON.stringify({ status: action, note })
      });
      await loadCheques();
    } catch (error) {
      alert("تغییر وضعیت انجام نشد: " + error.message);
      button.disabled = false;
    }
  });


  const expenseCategoryLabels = {
    BANK_FEE: "هزینه بانکی",
    RETURN_PENALTY: "جریمه برگشت",
    LEGAL_FEE: "هزینه حقوقی",
    FOLLOW_UP: "هزینه پیگیری",
    OTHER: "سایر"
  };

  const expensePayerLabels = {
    STORE: "فروشگاه",
    CUSTOMER: "مشتری",
    OTHER: "شخص دیگر"
  };

  const expenseStatusLabels = {
    PENDING: "در انتظار تعیین تکلیف",
    PAID: "پرداخت‌شده",
    RECOVERED: "دریافت‌شده از مشتری",
    WAIVED: "بخشیده‌شده",
    CANCELLED: "لغوشده"
  };

  const loadExpenseList = async chequeId => {
    const panel = list.querySelector('[data-expense-panel="' + chequeId + '"]');
    const target = list.querySelector('[data-expense-list="' + chequeId + '"]');
    if (!panel || !target) return;

    target.innerHTML = '<p class="muted">در حال دریافت هزینه‌ها...</p>';

    try {
      const result = await api("/admin/cheques/" + encodeURIComponent(chequeId) + "/expenses");
      const expenses = result.expenses || [];

      if (!expenses.length) {
        target.innerHTML = '<p class="muted">هنوز هزینه‌ای برای این چک ثبت نشده است.</p>';
        return;
      }

      let total = 0n;
      for (const item of expenses) total += BigInt(item.amount || 0);

      target.innerHTML =
        '<div class="radin-expense-total"><span>مجموع هزینه‌های ثبت‌شده</span><strong>' +
        money(total.toString()) + '</strong></div>' +
        expenses.map(item => {
          const history = (item.statusHistory || []).map(h =>
            '<div class="radin-expense-history-row"><strong>' +
            esc(expenseStatusLabels[h.toStatus] || h.toStatus) +
            '</strong><span>' + esc(h.note || "بدون توضیح") +
            '</span><small>' +
            esc(h.createdAt ? new Date(h.createdAt).toLocaleString("fa-IR") : "") +
            '</small></div>'
          ).join("");

          const payment = item.recoveryPayment;
        const paymentMethodLabels = {
          CASH: "نقدی",
          BANK_TRANSFER: "انتقال بانکی",
          CARD_TO_CARD: "کارت‌به‌کارت",
          CHEQUE: "چک"
        };
        const recoveryCard = payment
          ? '<div class="radin-expense-recovery">' +
            '<strong>سند دریافت مالی متصل</strong>' +
            '<div><span>شناسه سند</span><b dir="ltr">' + esc(payment.id) + '</b></div>' +
            '<div><span>مبلغ دریافت</span><b>' + money(payment.amount) + '</b></div>' +
            '<div><span>روش دریافت</span><b>' + esc(paymentMethodLabels[payment.method] || payment.method) + '</b></div>' +
            '<div><span>وضعیت سند</span><b>' + esc(payment.status === "CONFIRMED" ? "تأییدشده" : payment.status) + '</b></div>' +
            '<div><span>زمان دریافت</span><b>' + esc(payment.receivedAt ? new Date(payment.receivedAt).toLocaleString("fa-IR") : "—") + '</b></div>' +
            '</div>'
          : (item.status === "RECOVERED"
              ? '<p class="message">هزینه دریافت‌شده علامت خورده، اما سند مالی متصل در پاسخ API وجود ندارد؛ نیازمند بررسی است.</p>'
              : "");

        const actions = currentStaff?.role !== "SELLER" && item.status === "PENDING"
            ? '<div class="radin-expense-actions">' +
              '<button type="button" class="btn" data-expense-action="PAID" data-expense-payer="' + esc(item.payer) + '" data-cheque-id="' +
              esc(chequeId) + '" data-expense-id="' + esc(item.id) + '">پرداخت شد</button>' +
              '<button type="button" class="btn alt" data-expense-action="RECOVERED" data-cheque-id="' +
              esc(chequeId) + '" data-expense-id="' + esc(item.id) + '">از مشتری دریافت شد</button>' +
              '<button type="button" class="btn alt" data-expense-action="WAIVED" data-cheque-id="' +
              esc(chequeId) + '" data-expense-id="' + esc(item.id) + '">بخشوده شد</button>' +
              '<button type="button" class="btn alt" data-expense-action="CANCELLED" data-cheque-id="' +
              esc(chequeId) + '" data-expense-id="' + esc(item.id) + '">لغو</button>' +
              '</div>'
            : "";

          return '<article class="radin-expense-item">' +
            '<div class="radin-expense-item-top"><strong>' + esc(item.title) +
            '</strong><span>' + esc(expenseStatusLabels[item.status] || item.status) +
            '</span></div>' +
            '<div class="radin-expense-data">' +
            '<div><small>مبلغ</small><strong>' + money(item.amount) + '</strong></div>' +
            '<div><small>دسته</small><strong>' +
            esc(expenseCategoryLabels[item.category] || item.category) + '</strong></div>' +
            '<div><small>پرداخت‌کننده</small><strong>' +
            esc(expensePayerLabels[item.payer] || item.payer) + '</strong></div>' +
            '<div><small>تاریخ ثبت</small><strong>' +
            esc(item.createdAt ? new Date(item.createdAt).toLocaleDateString("fa-IR") : "—") +
            '</strong></div></div>' +
            (item.note ? '<p class="muted">' + esc(item.note) + '</p>' : "") +
            actions +
            recoveryCard +
          '<details><summary>تاریخچه وضعیت</summary>' +
            (history || '<p class="muted">بدون سابقه</p>') +
            '</details></article>';
        }).join("");
    } catch (error) {
      target.innerHTML = '<p class="message">دریافت هزینه‌ها ناموفق بود: ' +
        esc(error.message) + '</p>';
    }
  };

  list.addEventListener("click", async event => {
    const loadButton = event.target.closest("[data-load-cheque-expenses]");
    if (loadButton) {
      const chequeId = loadButton.dataset.loadChequeExpenses;
      const panel = list.querySelector('[data-expense-panel="' + chequeId + '"]');
      if (!panel) return;

      panel.hidden = !panel.hidden;
      if (!panel.hidden) await loadExpenseList(chequeId);
      return;
    }

    const actionButton = event.target.closest("[data-expense-action]");
    if (actionButton) {
      const { expenseAction, expensePayer, chequeId, expenseId } = actionButton.dataset;
      const note = prompt("توضیح این تغییر وضعیت (اختیاری):");
      if (note === null) return;

      actionButton.disabled = true;
      try {
        let expensePaymentMethod = null;

        if (expenseAction === "PAID" && expensePayer === "STORE") {
          const methodInput = prompt(
            "روش پرداخت فروشگاه را وارد کن:\nCASH = نقدی\nBANK_TRANSFER = انتقال بانکی\nCARD_TO_CARD = کارت‌به‌کارت",
            "CASH"
          );

          if (methodInput === null) return;

          expensePaymentMethod = methodInput.trim().toUpperCase();

          if (!["CASH", "BANK_TRANSFER", "CARD_TO_CARD"].includes(expensePaymentMethod)) {
            alert("روش پرداخت معتبر نیست.");
            return;
          }
        }

        if (expenseAction === "RECOVERED") {
          const methodInput = prompt(
            "روش دریافت را وارد کن:\nCASH = نقدی\nBANK_TRANSFER = انتقال بانکی\nCARD_TO_CARD = کارت‌به‌کارت",
            "CASH"
          );
          if (methodInput === null) {
            actionButton.disabled = false;
            return;
          }

          const method = methodInput.trim().toUpperCase();
          if (!["CASH", "BANK_TRANSFER", "CARD_TO_CARD"].includes(method)) {
            alert("روش دریافت معتبر نیست. یکی از سه مقدار CASH، BANK_TRANSFER یا CARD_TO_CARD را وارد کن.");
            actionButton.disabled = false;
            return;
          }

          const result = await api(
            "/admin/cheques/" + encodeURIComponent(chequeId) +
            "/expenses/" + encodeURIComponent(expenseId) + "/recover",
            {
              method: "POST",
              body: JSON.stringify({ method, note: note.trim() || null })
            }
          );

          alert("دریافت ثبت شد. مبلغ: " + money(result.payment.amount) +
            "\nشناسه سند مالی: " + result.payment.id);
        } else {
          await api(
            "/admin/cheques/" + encodeURIComponent(chequeId) +
            "/expenses/" + encodeURIComponent(expenseId) + "/status",
            {
              method: "PATCH",
              body: JSON.stringify({
                status: expenseAction,
                note: note.trim() || null,
                ...(expensePaymentMethod ? { method: expensePaymentMethod } : {})
              })
            }
          );
        }
        await loadExpenseList(chequeId);
      } catch (error) {
        alert("تغییر وضعیت هزینه انجام نشد: " + error.message);
      } finally {
        actionButton.disabled = false;
      }
    }
  });

  list.addEventListener("submit", async event => {
    const form = event.target.closest("[data-cheque-expense-form]");
    if (!form) return;

    event.preventDefault();
    const chequeId = form.dataset.chequeExpenseForm;
    const data = new FormData(form);
    const amount = String(data.get("amount") || "").trim();
    const message = list.querySelector('[data-expense-message="' + chequeId + '"]');

    if (!/^[1-9]\d{0,17}$/.test(amount)) {
      message.textContent = "مبلغ باید عدد صحیح و بزرگ‌تر از صفر باشد.";
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    message.textContent = "در حال ثبت هزینه...";

    try {
      await api("/admin/cheques/" + encodeURIComponent(chequeId) + "/expenses", {
        method: "POST",
        body: JSON.stringify({
          title: String(data.get("title") || "").trim(),
          amount,
          category: String(data.get("category") || ""),
          payer: String(data.get("payer") || ""),
          note: String(data.get("note") || "").trim() || null
        })
      });

      form.reset();
      message.textContent = "هزینه با موفقیت ثبت شد.";
      await loadExpenseList(chequeId);
    } catch (error) {
      message.textContent = "ثبت هزینه ناموفق بود: " + error.message;
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("reloadCheques").onclick = loadCheques;
  document.getElementById("chequeStatusFilter").onchange = loadCheques;

  const searchFilter = document.getElementById("chequeSearchText");
  const fromFilter = document.getElementById("chequeDueFrom");
  const toFilter = document.getElementById("chequeDueTo");
  const clearFilters = document.getElementById("clearChequeFilters");

  searchFilter?.addEventListener("input", loadCheques);
  fromFilter?.addEventListener("change", loadCheques);
  toFilter?.addEventListener("change", loadCheques);

  clearFilters?.addEventListener("click", () => {
    if (searchFilter) searchFilter.value = "";
    if (fromFilter) fromFilter.value = "";
    if (toFilter) toFilter.value = "";

    const statusFilter = document.getElementById("chequeStatusFilter");
    if (statusFilter) statusFilter.value = "";

    loadCheques();
  });

  await loadDueAlerts();
  await loadCheques();
}


async function refreshChequeDashboardBadge() {
  const badge = document.getElementById("chequesDashboardBadge");
  if (!badge) return;

  try {
    const data = await api("/admin/cheques/due-alerts");
    const alerts = data.alerts || {};
    const overdue = (alerts.OVERDUE || []).length;
    const today = (alerts.TODAY || []).length;
    const near = (alerts.DAYS_1_3 || []).length +
      (alerts.DAYS_4_7 || []).length;
    const total = Number(data.total || 0);

    badge.textContent = total.toLocaleString("fa-IR");
    badge.title =
      `عقب‌افتاده: ${overdue} | امروز: ${today} | نزدیک: ${near}`;

    badge.classList.toggle("has-overdue", overdue > 0);
    badge.classList.toggle("has-alerts", total > 0);
  } catch (error) {
    badge.textContent = "!";
    badge.title = "دریافت تعداد هشدارها ناموفق بود.";
  }
}



async function customersPage() {
  const main = document.getElementById("main");
  if (!main) return;

  const money = value => {
    try {
      return BigInt(value || 0).toLocaleString("fa-IR") + " تومان";
    } catch {
      return "—";
    }
  };

  const paymentLabels = {
    DOWN_PAYMENT: "پیش‌پرداخت",
    ORDER_PAYMENT: "پرداخت سفارش",
    ACCOUNT_SETTLEMENT: "تسویه حساب",
    REFUND: "بازپرداخت",
    CASH: "نقدی",
    BANK_TRANSFER: "انتقال بانکی",
    CARD_TO_CARD: "کارت‌به‌کارت",
    CHEQUE: "چک"
  };

  const statusLabels = {
    PENDING: "در انتظار بررسی",
    CONFIRMED: "تأییدشده",
    REJECTED: "ردشده",
    REGISTERED: "ثبت‌شده",
    PRESENTED: "ارائه‌شده به بانک",
    CLEARED: "وصول‌شده",
    BOUNCED: "برگشتی",
    REPLACED: "جایگزین‌شده",
    CANCELLED: "باطل‌شده"
  };

  main.innerHTML = `
    <section class="panel radin-customers-panel">
      <div class="radin-customer-heading">
        <div>
          <h2>مدیریت مشتریان</h2>
          <p class="muted">جست‌وجو و مشاهده پرونده مالی مشتریان رادین</p>
        </div>
      </div>
      <div class="radin-customer-search">
        <input id="radinCustomerSearch" type="search"
          placeholder="نام یا شماره موبایل مشتری">
        <button class="btn" id="radinCustomerSearchBtn">جست‌وجو</button>
      </div>
      <div id="radinCustomersMessage" class="muted"></div>
      <div id="radinCustomersList"></div>
    </section>
    <section id="radinCustomerStatement" class="panel radin-customer-statement">
      <p class="muted">برای مشاهده صورتحساب، یک مشتری را انتخاب کن.</p>
    </section>
  `;

  const search = document.getElementById("radinCustomerSearch");
  const list = document.getElementById("radinCustomersList");
  const message = document.getElementById("radinCustomersMessage");
  const statement = document.getElementById("radinCustomerStatement");
  let currentStatementData = null;


  statement.addEventListener("click", event => {
    const orderPageButton = event.target.closest("[data-statement-order-page]");
    if (orderPageButton && activeStatementCustomerId && !orderPageButton.disabled) {
      loadStatement(activeStatementCustomerId, Number(orderPageButton.dataset.statementOrderPage));
      return;
    }
    const exportButton = event.target.closest("[data-customer-export]");
    const printButton = event.target.closest("[data-customer-print]");

    if (printButton) {
      window.print();
      return;
    }

    if (!exportButton || !currentStatementData) return;

    const data = currentStatementData;
    const rows = [
      ["نوع سابقه", "شماره", "تاریخ", "وضعیت", "روش یا بانک", "مبلغ تومان", "توضیحات"]
    ];

    for (const order of (data.orders || [])) {
      rows.push([
        "سفارش",
        order.orderNumber || order.id,
        order.createdAt || "",
        order.status || "",
        order.paymentMethod || "",
        order.totalAmount || "0",
        order.paymentStatus || ""
      ]);
    }

    for (const item of (data.events || [])) {
      const isCheque = item.kind === "CHEQUE";
      rows.push([
        isCheque ? "چک" : (item.type || "پرداخت"),
        isCheque ? item.chequeNumber : (item.reference || item.id),
        item.createdAt || item.dueDate || "",
        item.status || "",
        isCheque ? item.bankName : item.method,
        item.amount || "0",
        (
              (item.note || "") +
              (item.chequeExpense
                ? " | بازیافت هزینه چک: " + (item.chequeExpense.title || "") +
                  "؛ مبلغ هزینه: " + (item.chequeExpense.amount || "0")
                : "") +
              (isCheque && item.recoveredExpenses?.length
                ? " | هزینه‌های جانبی: " +
                  item.recoveredExpenses.map(x => x.title || "").join("؛ ")
                : "")
            )
      ]);
    }

    const csvCell = value =>
      '"' + String(value ?? "").replace(/"/g, '""') + '"';

    const csv = "\uFEFF" + rows.map(row =>
      row.map(csvCell).join(",")
    ).join("\r\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const customerName = (data.customer?.name || "customer")
      .replace(/[\\/:*?"<>|]/g, "_");

    link.href = url;
    link.download = "radin-statement-" + customerName + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });

  let customerPage = 1;
  let customerPagination = { page: 1, pageSize: 50, total: 0, totalPages: 0 };
  async function loadCustomers(page = customerPage) {
    customerPage = Math.max(1, Number(page) || 1);
    message.textContent = "در حال دریافت فهرست مشتریان...";
    list.innerHTML = "";
    try {
      const q = search.value.trim();
      const data = await api("/admin/customers?page=" + customerPage + "&pageSize=50&q=" + encodeURIComponent(q));
      const customers = data.customers || [];
      customerPagination = data.pagination || customerPagination;
      message.textContent = customerPagination.total
        ? `${customerPagination.total.toLocaleString("fa-IR")} مشتری · صفحه ${customerPagination.page.toLocaleString("fa-IR")} از ${customerPagination.totalPages.toLocaleString("fa-IR")}`
        : "مشتری‌ای با این مشخصات پیدا نشد."; 
      list.innerHTML = customers.map(c => `
        <article class="radin-customer-row">
          <div><strong>${esc(c.name || c.fullName || "بدون نام")}</strong>
          <small>${esc(c.mobile || "بدون شماره موبایل")}</small></div>
          <button class="btn alt" data-customer-id="${esc(c.id)}">پرونده مالی</button>
        </article>`).join("") + `
        <div class="radin-customer-pagination">
          <button class="btn alt" data-customer-page="${customerPage - 1}" ${customerPagination.hasPreviousPage ? "" : "disabled"}>قبلی</button>
          <span>${customerPagination.total.toLocaleString("fa-IR")} مشتری</span>
          <button class="btn alt" data-customer-page="${customerPage + 1}" ${customerPagination.hasNextPage ? "" : "disabled"}>بعدی</button>
        </div>`;
    } catch (error) {
      message.textContent = error.message || "دریافت مشتریان ناموفق بود.";
    }
  }

  let activeStatementCustomerId = null;
  let activeStatementOrderPage = 1;
  async function loadStatement(customerId, page = 1) {
    activeStatementCustomerId = customerId;
    activeStatementOrderPage = Math.max(1, Number(page) || 1);
    statement.innerHTML = '<p class="muted">در حال دریافت صورتحساب...</p>';

    try {
      const data = await api(
        "/admin/customers/" + encodeURIComponent(customerId) + "/statement?ordersPage=" + activeStatementOrderPage + "&ordersPageSize=25"
      );

      const customer = data.customer || {};
      const totals = data.totals || {};
      const events = data.events || [];
      const orders = data.orders || [];
      const orderPagination = data.orderPagination || {};
      const openCheques = data.openCheques || [];
    const accountBalance = data.accountBalance || {};
    const returns = data.returns || [];
    const creditEntries = data.creditEntries || [];
      currentStatementData = data;

      statement.innerHTML = `
        <div class="radin-customer-statement-heading">
          <div>
            <h3>صورتحساب مشتری</h3>
            <strong>${esc(customer.name || "بدون نام")}</strong>
            <small>${esc(customer.mobile || "")}</small>
          </div>
          <span>${events.length.toLocaleString("fa-IR")} رویداد مالی</span>
                          <div class="radin-customer-actions">
                            <button type="button" class="btn alt" data-customer-export>خروجی CSV</button>
                            <button type="button" class="btn" data-customer-print>چاپ صورتحساب</button>
                          </div>
        </div>

        <div class="radin-customer-totals">
          <div><small>بدهی سفارش‌های تحویل‌شده</small><strong>${money(accountBalance.outstandingReceivable)}</strong></div>
          <div><small>اضافه‌پرداخت مشتری</small><strong>${money(accountBalance.customerOverpayment)}</strong></div>
          <div><small>اعتبار فروشگاهی باقی‌مانده</small><strong>${money(accountBalance.storeCreditBalance)}</strong></div>
          <div><small>بازپرداخت در انتظار</small><strong>${money(accountBalance.pendingRefunds)}</strong></div>

          <div>
            <small>دریافت‌های تأییدشده</small>
            <strong>${money(totals.confirmedReceipts)}</strong>
          </div>
          <div>
            <small>بازپرداخت‌های تأییدشده</small>
            <strong>${money(totals.confirmedRefunds)}</strong>
          </div>
          <div>
            <small>تعداد سوابق دریافت</small>
            <strong>${Number(totals.paymentRecords || 0).toLocaleString("fa-IR")}</strong>
          </div>
          <div>
            <small>تعداد سوابق چک</small>
            <strong>${Number(totals.chequeRecords || 0).toLocaleString("fa-IR")}</strong>
          </div>
        </div>

        <section class="radin-customer-history-section">
                      <h4>سوابق سفارش‌ها</h4>
                      ${orders.length ? orders.map(order => `
                        <article class="radin-customer-event">
                          <div>
                            <strong>سفارش ${esc(order.orderNumber || order.id)}</strong>
                            <small>وضعیت سفارش: ${esc(order.status || "—")}</small>
                            <small>وضعیت پرداخت: ${esc(order.paymentStatus || "—")}</small>
                            <small>نوع قیمت‌گذاری: ${esc(order.pricingType || "—")}</small>
                            ${order.chequeDueDate ? `<small>سررسید چک: ${esc(String(order.chequeDueDate).slice(0, 10))}</small>` : ""}
                            ${order.chequeMonths ? `<small>مدت چک: ${Number(order.chequeMonths).toLocaleString("fa-IR")} ماه</small>` : ""}
                            <small>${esc(order.createdAt ? new Date(order.createdAt).toLocaleString("fa-IR") : "")}</small>
                          </div>
                          <div class="radin-customer-event-amount">
                            <strong>${money(order.totalAmount)}</strong>
                            ${BigInt(order.chequeAmount || 0) > 0n ? `<small>مبلغ چک: ${money(order.chequeAmount)}</small>` : ""}
                          </div>
                        </article>
                      `).join("") : '<p class="muted">سفارشی برای این مشتری ثبت نشده است.</p>'}
                      ${orderPagination.total ? `<div class="radin-customer-pagination">
                        <button type="button" class="btn alt" data-statement-order-page="${activeStatementOrderPage - 1}" ${orderPagination.hasPreviousPage ? "" : "disabled"}>سفارش‌های جدیدتر</button>
                        <span>${orderPagination.total.toLocaleString("fa-IR")} سفارش · صفحه ${orderPagination.page.toLocaleString("fa-IR")} از ${orderPagination.totalPages.toLocaleString("fa-IR")}</span>
                        <button type="button" class="btn alt" data-statement-order-page="${activeStatementOrderPage + 1}" ${orderPagination.hasNextPage ? "" : "disabled"}>سفارش‌های قدیمی‌تر</button>
                      </div>` : ""}
                    </section>

                    <section class="radin-customer-history-section">
                      <h4>چک‌های باز و نیازمند پیگیری</h4>
                      ${openCheques.length ? openCheques.map(item => `
                        <article class="radin-customer-event">
                          <div>
                            <strong>چک شماره ${esc(item.chequeNumber || "—")}</strong>
                            <small>${esc(item.bankName || "")} • ${esc(statusLabels[item.status] || item.status || "")}</small>
                            <small>سررسید: ${esc(item.dueDate ? String(item.dueDate).slice(0, 10) : "—")}</small>
                            ${item.order?.orderNumber ? `<small>سفارش: ${esc(item.order.orderNumber)}</small>` : ""}
                            ${item.replacementOf?.chequeNumber ? `<small>جایگزین چک: ${esc(item.replacementOf.chequeNumber)}</small>` : ""}
                          </div>
                          <div class="radin-customer-event-amount">
                            <strong>${money(item.amount)}</strong>
                            <small>هنوز دریافت قطعی نیست</small>
                          </div>
                        </article>
                      `).join("") : '<p class="muted">چک باز یا نیازمند پیگیری وجود ندارد.</p>'}
                    </section>


        <section class="radin-customer-history-section">
          <h4>سوابق مرجوعی کالا</h4>
          ${returns.length ? returns.map(item => `
            <article class="radin-customer-event">
              <div>
                <strong>${esc(item.returnNumber || "مرجوعی")}</strong>
                <small>سفارش: ${esc(item.order?.orderNumber || item.orderId || "—")}</small>
                <small>دلیل: ${esc(item.reason || "—")}</small>
                <small>تصمیم: ${esc(({REFUND:"بازپرداخت",STORE_CREDIT:"اعتبار فروشگاهی",EXCHANGE:"تعویض",NO_REFUND:"بدون بازپرداخت"})[item.decision] || item.decision || "در انتظار تصمیم")}</small>
                <small>تاریخ تکمیل: ${esc(item.completedAt ? new Date(item.completedAt).toLocaleDateString("fa-IR") : "—")}</small>
              </div>
              <div class="radin-customer-event-amount">
                <strong>${money(item.refundAmount)}</strong>
                ${BigInt(item.storeCreditAmount || 0) > 0n ? `<small>اعتبار: ${money(item.storeCreditAmount)}</small>` : ""}
              </div>
            </article>
          `).join("") : '<p class="muted">مرجوعی تکمیل‌شده‌ای ثبت نشده است.</p>'}
        </section>
        <section class="radin-customer-history-section">
          <h4>گردش اعتبار فروشگاهی</h4>
          ${creditEntries.length ? creditEntries.map(item => `
            <article class="radin-customer-event">
              <div><strong>${item.entryType === "CREDIT" ? "افزایش اعتبار مشتری" : "مصرف اعتبار مشتری"}</strong>
              <small>${esc(item.description || "—")}</small>
              <small>${esc(item.createdAt ? new Date(item.createdAt).toLocaleString("fa-IR") : "—")}</small></div>
              <div class="radin-customer-event-amount"><strong>${money(item.amount)}</strong></div>
            </article>
          `).join("") : '<p class="muted">گردش اعتباری ثبت نشده است.</p>'}
        </section>
<div class="radin-customer-events">
          ${events.length ? events.map(item => {
            const isCheque = item.kind === "CHEQUE";
            const title = isCheque
              ? "چک شماره " + (item.chequeNumber || "—")
              : (paymentLabels[item.type] || item.type || "دریافت مالی");

            const detail = isCheque
              ? [
                  item.bankName || "",
                  statusLabels[item.status] || item.status || "",
                  item.dueDate ? "سررسید: " + String(item.dueDate).slice(0, 10) : ""
                ].filter(Boolean).join(" • ")
              : [
                  paymentLabels[item.method] || item.method || "",
                  statusLabels[item.status] || item.status || "",
                  item.reference || ""
                ].filter(Boolean).join(" • ");


        const expenseCategoryLabels = {
          BANK_FEE: "هزینه بانکی",
          RETURN_PENALTY: "جریمه برگشت",
          LEGAL_FEE: "هزینه حقوقی",
          FOLLOW_UP: "هزینه پیگیری",
          OTHER: "سایر"
        };
        const recoveryMethodLabels = {
          CASH: "نقدی",
          BANK_TRANSFER: "انتقال بانکی",
          CARD_TO_CARD: "کارت‌به‌کارت",
          CHEQUE: "چک"
        };

        const expenseInfo = !isCheque && item.chequeExpense
          ? '<div class="radin-customer-linked-expense">' +
            '<strong>دریافت مرتبط با هزینه چک</strong>' +
            '<small>عنوان: ' + esc(item.chequeExpense.title || "—") + '</small>' +
            '<small>نوع: ' + esc(expenseCategoryLabels[item.chequeExpense.category] || item.chequeExpense.category || "—") + '</small>' +
            '<small>مبلغ هزینه: ' + money(item.chequeExpense.amount) + '</small>' +
            '<small>وضعیت هزینه: ' + esc(item.chequeExpense.status || "—") + '</small>' +
            '<small>این دریافت به هزینه ثبت‌شده متصل است و درآمد مستقل محسوب نمی‌شود.</small>' +
            '</div>'
          : "";

        const recoveredInfo = isCheque && item.recoveredExpenses?.length
          ? '<div class="radin-customer-linked-expense">' +
            '<strong>هزینه‌های جانبی و بازیافت آن‌ها</strong>' +
            item.recoveredExpenses.map(expense =>
              '<div class="radin-customer-recovery-row">' +
              '<small>' + esc(expense.title || "هزینه جانبی") + ' · ' +
              esc(expenseCategoryLabels[expense.category] || expense.category || "—") + '</small>' +
              '<small>مبلغ هزینه: ' + money(expense.amount) + '</small>' +
              (expense.recoveryPayment
                ? '<small>سند دریافت: ' + esc(expense.recoveryPayment.id) +
                  ' · مبلغ: ' + money(expense.recoveryPayment.amount) +
                  ' · روش: ' + esc(recoveryMethodLabels[expense.recoveryPayment.method] || expense.recoveryPayment.method || "—") +
                  ' · وضعیت: ' + esc(expense.recoveryPayment.status || "—") +
                  '</small>'
                : '<small>سند دریافت متصل موجود نیست.</small>') +
              '</div>'
            ).join("") +
            '</div>'
          : "";

return `
              <article class="radin-customer-event">
                <div>
                  <strong>${esc(title)}</strong>
                  <small>${esc(detail)}</small>
                  <small>${esc(item.createdAt ? new Date(item.createdAt).toLocaleString("fa-IR") : "")}</small>
                  ${item.order?.orderNumber
                    ? `<small>سفارش: ${esc(item.order.orderNumber)}</small>` : ""}
                  ${item.note ? `<small>${esc(item.note)}</small>` : ""}
                        ${expenseInfo}${recoveredInfo}
                </div>
                <div class="radin-customer-event-amount">
                  <strong>${money(item.amount)}</strong>
                  ${item.type === "REFUND" && item.status === "CONFIRMED"
                    ? '<small>بازپرداخت تأییدشده</small>'
                    : item.countsAsConfirmedReceipt
                      ? '<small class="radin-confirmed-label">دریافت تأییدشده</small>'
                      : isCheque
                        ? '<small>سند چک؛ نه دریافت قطعی</small>'
                        : ""}
                </div>
              </article>
            `;
          }).join("") : '<p class="muted">برای این مشتری سابقه‌ای ثبت نشده است.</p>'}
        </div>
      `;
    } catch (error) {
      statement.innerHTML =
        `<p class="error">${esc(error.message || "دریافت صورتحساب ناموفق بود.")}</p>`;
    }
  }

  document.getElementById("radinCustomerSearchBtn")
    .addEventListener("click", () => loadCustomers(1));

  search.addEventListener("keydown", event => {
    if (event.key === "Enter") loadCustomers(1);
  });

  list.addEventListener("click", event => {
    const pageButton = event.target.closest("[data-customer-page]");
    const customerButton = event.target.closest("[data-customer-id]");
    if (pageButton && !pageButton.disabled) loadCustomers(Number(pageButton.dataset.customerPage));
    else if (customerButton) loadStatement(customerButton.dataset.customerId);
  });

  await loadCustomers();
}



// RADIN CASH ACCOUNTS ADMIN PAGE
async function cashAccountsPage() {
  const main = document.getElementById("main");
  if (!main) return;

  const money = value => {
    try {
      return new Intl.NumberFormat("fa-IR").format(BigInt(value || 0)) + " تومان";
    } catch { return "—"; }
  };

  const safe = value => typeof esc === "function"
    ? esc(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, c => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
      }[c]));

  const types = {
    CASH:"صندوق نقدی", BANK:"حساب بانکی"
  };
  const labels = {
    OPENING_BALANCE:"موجودی افتتاحیه",
    SALE_RECEIPT:"دریافت فروش",
    CUSTOMER_PAYMENT:"دریافت از مشتری",
    SUPPLIER_PAYMENT:"پرداخت به تأمین‌کننده",
    EXPENSE:"هزینه",
    REFUND:"بازپرداخت",
    CHEQUE_CLEARANCE:"وصول چک",
    CHEQUE_EXPENSE:"هزینه چک",
    TRANSFER:"انتقال وجه",
    ADJUSTMENT:"اصلاح حساب"
  };

  main.innerHTML = `
  <section class="radin-cash-page">
    <header class="radin-cash-header">
      <div>
        <span class="radin-cash-eyebrow">RADIN FINANCE</span>
        <h2>صندوق و حساب‌های بانکی</h2>
        <p>مدیریت موجودی، دریافت‌ها، پرداخت‌ها و انتقال وجه</p>
      </div>
      <button class="btn alt" id="cashReload">به‌روزرسانی</button>
    </header>

    <div id="cashTotals" class="radin-cash-summary">در حال دریافت اطلاعات...</div>

    <div class="radin-cash-layout">
      <section class="radin-cash-panel" id="cashCreateAccountPanel" ${currentStaff?.role==="OWNER"?"":"hidden"}>
        <h3>ایجاد صندوق یا حساب بانکی</h3>
        <form id="cashAccountForm" class="radin-cash-form">
          <label>نام حساب
            <input name="name" required maxlength="100" placeholder="مثلاً صندوق اصلی">
          </label>
          <label>نوع حساب
            <select name="type" id="cashAccountType">
              <option value="CASH">صندوق نقدی</option>
              <option value="BANK">حساب بانکی</option>
            </select>
          </label>
          <label id="cashBankField" hidden>نام بانک
            <input name="bankName">
          </label>
          <label>نام صاحب حساب
            <input name="accountHolder">
          </label>
          <label>شماره حساب نمایشی
            <input name="accountNumberMasked" placeholder="اطلاعات غیرحساس">
          </label>
          <label>موجودی افتتاحیه (تومان)
            <input name="openingBalance" type="number" min="0" step="1" value="0">
          </label>
          <label class="radin-cash-wide">توضیحات
            <textarea name="note" rows="2"></textarea>
          </label>
          <button class="btn primary" type="submit">ایجاد حساب</button>
          <p id="cashAccountMessage" class="radin-cash-message"></p>
        </form>
      </section>

      <section class="radin-cash-panel">
        <h3>ثبت دریافت یا پرداخت</h3>
        <form id="cashEntryForm" class="radin-cash-form">
          <label>حساب
            <select name="accountId" id="cashEntryAccount" required></select>
          </label>
          <label>نوع گردش
            <select name="direction">
              <option value="IN">دریافت</option>
              <option value="OUT">پرداخت</option>
            </select>
          </label>
          <label>دسته‌بندی
            <select name="entryType">
              <option value="CUSTOMER_PAYMENT">دریافت از مشتری</option>
              <option value="SALE_RECEIPT">دریافت فروش</option>
              <option value="SUPPLIER_PAYMENT">پرداخت به تأمین‌کننده</option>
              <option value="EXPENSE">هزینه فروشگاه</option>
              <option value="REFUND">بازپرداخت</option>
              <option value="ADJUSTMENT">اصلاح حساب</option>
            </select>
          </label>
          <label>مبلغ (تومان)
            <input name="amount" type="number" min="1" step="1" required>
          </label>
          <label>طرف حساب
            <input name="counterparty" placeholder="نام مشتری یا تأمین‌کننده">
          </label>
          <label>شماره پیگیری
            <input name="reference">
          </label>
          <label class="radin-cash-wide">شرح گردش
            <input name="description" required maxlength="500">
          </label>
          <button class="btn primary" type="submit">ثبت گردش مالی</button>
          <p id="cashEntryMessage" class="radin-cash-message"></p>
        </form>
      </section>

      <section class="radin-cash-panel" id="cashTransferPanel" ${currentStaff?.role==="OWNER"?"":"hidden"}>
        <h3>انتقال وجه بین حساب‌ها</h3>
        <p class="radin-cash-hint">انتقال با دو سند مرتبط برای حساب مبدأ و مقصد ثبت می‌شود.</p>
        <form id="cashTransferForm" class="radin-cash-form">
          <label>حساب مبدأ
            <select name="fromAccountId" id="cashTransferFrom" required></select>
          </label>
          <label>حساب مقصد
            <select name="toAccountId" id="cashTransferTo" required></select>
          </label>
          <label>مبلغ (تومان)
            <input name="amount" type="number" min="1" step="1" required>
          </label>
          <label>شماره پیگیری
            <input name="reference">
          </label>
          <label class="radin-cash-wide">شرح انتقال
            <input name="description" value="انتقال بین حساب‌ها">
          </label>
          <button class="btn primary" type="submit">ثبت انتقال</button>
          <p id="cashTransferMessage" class="radin-cash-message"></p>
        </form>
      </section>
    </div>

    <section class="radin-cash-panel">
      <h3>حساب‌های ثبت‌شده</h3>
      <p class="radin-cash-hint">برای هر نوع حساب (صندوق و بانک) یک پیش‌فرض انتخاب می‌شود؛ پرداخت‌های خودکار از همان حساب استفاده می‌کنند.</p>
      <div id="cashAccountsList">در حال دریافت...</div>
    </section>

    <section class="radin-cash-panel">
      <div class="radin-cash-section-head">
        <h3 id="cashEntriesTitle">گردش حساب</h3>
        <select id="cashEntryStatusFilter">
          <option value="">تمام اسناد</option>
          <option value="POSTED">اسناد معتبر</option>
          <option value="VOIDED">اسناد باطل‌شده</option>
        </select>
      </div>
      <div id="cashEntriesList" class="radin-cash-table-wrap">
        ابتدا یک حساب را انتخاب کن.
      </div>
    </section>
  </section>`;

  let selectedAccountId = "";
  let entriesPage = 1;
  const formData = form => Object.fromEntries(new FormData(form).entries());

  const message = (id, value, error=false) => {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = value;
    node.classList.toggle("is-error", error);
  };

  const loadAccounts = async () => {
    const [result, summary] = await Promise.all([
      api("/admin/cash-accounts"),
      api("/admin/cash-ledger/summary")
    ]);

    const accounts = result.accounts || [];
    const totals = summary.totals || {};

    document.getElementById("cashTotals").innerHTML = `
      <article class="radin-cash-card">
        <small>مجموع دریافت</small><strong>${money(totals.incoming)}</strong>
      </article>
      <article class="radin-cash-card">
        <small>مجموع پرداخت</small><strong>${money(totals.outgoing)}</strong>
      </article>
      <article class="radin-cash-card radin-cash-highlight">
        <small>موجودی خالص</small><strong>${money(totals.balance)}</strong>
      </article>`;

    const options = accounts.map(a =>
      `<option value="${safe(a.id)}">${safe(a.name)} · ${safe(types[a.type] || a.type)}</option>`
    ).join("");

    for (const id of ["cashEntryAccount","cashTransferFrom","cashTransferTo"]) {
      const select = document.getElementById(id);
      const previous = select.value;
      select.innerHTML = options || '<option value="">حسابی ثبت نشده</option>';
      if (accounts.some(a => a.id === previous)) select.value = previous;
    }

    document.getElementById("cashAccountsList").innerHTML = accounts.length
      ? `<div class="radin-cash-account-grid">${accounts.map(a => `
        <article class="radin-cash-account">
          <div class="radin-cash-account-top">
            <strong>${safe(a.name)}</strong>
            <span>${safe(types[a.type] || a.type)}</span>
          </div>
          <small>${safe(a.bankName || "حساب صندوق")}</small>
          <small class="radin-cash-default-label">${a.isDefault ? "حساب پیش‌فرض پرداخت" : a.isActive ? "حساب فعال" : "غیرفعال"}</small>
          <strong class="radin-cash-balance">${money(a.balance)}</strong>
          <small>دریافت: ${money(a.incoming)} · پرداخت: ${money(a.outgoing)}</small>
          <div class="radin-cash-actions">
            <button class="btn alt cash-open" data-id="${safe(a.id)}" data-name="${safe(a.name)}">گردش حساب</button>
            ${currentStaff?.role==="OWNER" && a.isActive && !a.isDefault ? `<button class="btn alt cash-default" data-id="${safe(a.id)}" data-name="${safe(a.name)}" data-type="${safe(a.type)}">انتخاب پیش‌فرض</button>` : ""}
            ${currentStaff?.role==="OWNER" ? `<button class="btn alt cash-toggle" data-id="${safe(a.id)}" data-active="${a.isActive ? "1":"0"}">${a.isActive ? "غیرفعال‌سازی":"فعال‌سازی"}</button>` : ""}
          </div>
        </article>`).join("")}</div>`
      : '<p class="radin-cash-empty">هنوز حسابی ثبت نشده است.</p>';

    if (selectedAccountId && !accounts.some(a => a.id === selectedAccountId)) {
      selectedAccountId = "";
    }
  };

  const loadEntries = async () => {
    const list = document.getElementById("cashEntriesList");
    if (!selectedAccountId) {
      list.innerHTML = '<p class="radin-cash-empty">برای مشاهده گردش مالی، یک حساب را انتخاب کن.</p>';
      return;
    }

    list.textContent = "در حال دریافت گردش حساب...";
    const status = document.getElementById("cashEntryStatusFilter").value;
    const params = new URLSearchParams({ page: String(entriesPage), pageSize: "100" });
    if (status) params.set("status", status);
    const result = await api(
      "/admin/cash-accounts/" + encodeURIComponent(selectedAccountId) + "/entries?" + params.toString()
    );
    const entries = result.entries || [];
    const pagination = result.pagination || {
      page: 1, totalPages: 1, totalCount: entries.length,
      hasPrevious: false, hasNext: false
    };
    entriesPage = pagination.page || 1;

    const table = entries.length ? `
      <table class="radin-cash-table">
        <thead><tr>
          <th>تاریخ</th><th>شرح</th><th>نوع سند</th>
          <th>ورود / خروج</th><th>مبلغ</th><th>وضعیت</th><th>عملیات</th>
        </tr></thead>
        <tbody>${entries.map(item => `
          <tr>
            <td>${safe(item.occurredAt ? new Date(item.occurredAt).toLocaleDateString("fa-IR") : "—")}</td>
            <td>${safe(item.description || "—")}${item.reference ? `<small>پیگیری: ${safe(item.reference)}</small>` : ""}</td>
            <td>${safe(labels[item.entryType] || item.entryType)}</td>
            <td>${item.direction === "IN" ? "دریافت" : "پرداخت"}</td>
            <td>${money(item.amount)}</td>
            <td>${item.status === "POSTED" ? "معتبر" : "باطل‌شده"}</td>
            <td>${item.status === "POSTED"
              ? item.entryType === "TRANSFER"
                ? item.transferGroupId
                  ? (currentStaff?.role==="OWNER" ? `<button class="btn alt cash-transfer-void" data-group-id="${safe(item.transferGroupId)}">ابطال انتقال</button>` : "<small>فقط مدیر اصلی مجاز به ابطال است.</small>")
                  : "شناسه انتقال ناقص"
                : (!item.sourceType || ["MANUAL_CASH_LEDGER","DIRECT_CASH_TRANSACTION","CASH_ACCOUNT_OPENING"].includes(item.sourceType))
                  ? (currentStaff?.role==="OWNER" ? `<button class="btn alt cash-void" data-id="${safe(item.id)}">ابطال سند</button>` : "<small>فقط مدیر اصلی مجاز به ابطال است.</small>")
                  : `<small class="muted">اصلاح از عملیات اصلی</small>`
              : "—"}</td>
          </tr>`).join("")}</tbody>
      </table>` : '<p class="radin-cash-empty">سندی برای این حساب ثبت نشده است.</p>';

    const pager = pagination.totalCount > 0 ? `
      <div class="radin-cash-pagination">
        <button type="button" class="btn alt cash-page-prev" ${pagination.hasPrevious ? "" : "disabled"}>قبلی</button>
        <span>صفحه ${pagination.page} از ${pagination.totalPages} · ${pagination.totalCount.toLocaleString("fa-IR")} سند</span>
        <button type="button" class="btn alt cash-page-next" ${pagination.hasNext ? "" : "disabled"}>بعدی</button>
      </div>` : "";

    list.innerHTML = table + pager;
  };

  document.getElementById("cashAccountType").onchange = event => {
    document.getElementById("cashBankField").hidden = event.target.value !== "BANK";
  };

  document.getElementById("cashAccountForm").onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = formData(form);
    data.openingBalance = data.openingBalance || "0";
    try {
      await api("/admin/cash-accounts", {
        method:"POST", body:JSON.stringify(data)
      });
      form.reset();
      document.getElementById("cashBankField").hidden = true;
      message("cashAccountMessage", "حساب با موفقیت ثبت شد.");
      await loadAccounts();
    } catch (error) {
      message("cashAccountMessage", error.message || "ثبت حساب انجام نشد.", true);
    }
  };

  let cashEntryRequestKey = null;
  let cashEntrySubmitting = false;
  document.getElementById("cashEntryForm").onsubmit = async event => {
    event.preventDefault();
    if (cashEntrySubmitting) return;
    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    cashEntrySubmitting = true;
    if (submitButton) submitButton.disabled = true;
    cashEntryRequestKey ||= crypto.randomUUID().replace(/-/g, "");
    try {
      await api("/admin/cash-ledger", {
        method:"POST",
        body:JSON.stringify({...formData(form), idempotencyKey:cashEntryRequestKey})
      });
      cashEntryRequestKey = null;
      form.reset();
      message("cashEntryMessage", "گردش مالی ثبت شد.");
      await loadAccounts();
      entriesPage = 1;
      await loadEntries();
    } catch (error) {
      message("cashEntryMessage", error.message || "ثبت گردش انجام نشد.", true);
    } finally {
      cashEntrySubmitting = false;
      if (submitButton) submitButton.disabled = false;
    }
  };

  let cashTransferRequestKey = null;
  let cashTransferRequestSignature = null;
  let cashTransferSubmitting = false;
  document.getElementById("cashTransferForm").onsubmit = async event => {
    event.preventDefault();
    if (cashTransferSubmitting) return;

    const form = event.currentTarget;
    const data = formData(form);
    if (data.fromAccountId === data.toAccountId) {
      message("cashTransferMessage", "حساب مبدأ و مقصد باید متفاوت باشند.", true);
      return;
    }

    const signature = JSON.stringify(data);
    if (!cashTransferRequestKey || cashTransferRequestSignature !== signature) {
      cashTransferRequestKey = crypto.randomUUID
        ? crypto.randomUUID()
        : "radin-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
      cashTransferRequestSignature = signature;
    }
    data.idempotencyKey = cashTransferRequestKey;

    const submitButton = form.querySelector('button[type="submit"]');
    cashTransferSubmitting = true;
    if (submitButton) submitButton.disabled = true;

    try {
      await api("/admin/cash-ledger/transfers", {
        method:"POST", body:JSON.stringify(data)
      });
      cashTransferRequestKey = null;
      cashTransferRequestSignature = null;
      form.reset();
      message("cashTransferMessage", "انتقال وجه ثبت شد.");

      try {
        await loadAccounts();
        entriesPage = 1;
        await loadEntries();
      } catch (refreshError) {
        message("cashTransferMessage", "انتقال ثبت شد؛ اما بروزرسانی فهرست حساب‌ها انجام نشد. صفحه را تازه‌سازی کن.", true);
      }
    } catch (error) {
      message("cashTransferMessage", error.message || "انتقال انجام نشد؛ برای تلاش دوباره همین اطلاعات را حفظ کن.", true);
    } finally {
      cashTransferSubmitting = false;
      if (submitButton) submitButton.disabled = false;
    }
  };

  document.getElementById("cashAccountsList").addEventListener("click", async event => {
    const open = event.target.closest(".cash-open");
    const toggle = event.target.closest(".cash-toggle");
    const makeDefault = event.target.closest(".cash-default");

    if (makeDefault) {
      const accountType = types[makeDefault.dataset.type] || "حساب";
      if (!confirm(`حساب «${makeDefault.dataset.name}» به‌عنوان ${accountType} پیش‌فرض پرداخت انتخاب شود؟`)) return;
      try {
        await api("/admin/cash-accounts/" + encodeURIComponent(makeDefault.dataset.id), {
          method:"PATCH", body:JSON.stringify({isDefault:true})
        });
        alert("حساب پیش‌فرض پرداخت تغییر کرد.");
        await loadAccounts();
      } catch (error) {
        alert(error.message || "تغییر حساب پیش‌فرض انجام نشد.");
      }
      return;
    }

    if (open) {
      selectedAccountId = open.dataset.id;
      entriesPage = 1;
      document.getElementById("cashEntriesTitle").textContent = "گردش حساب: " + open.dataset.name;
      try {
        await loadEntries();
        document.getElementById("cashEntriesTitle").scrollIntoView({behavior:"smooth",block:"start"});
      } catch (error) { alert(error.message || "دریافت گردش حساب انجام نشد."); }
    }

    if (toggle) {
      const active = toggle.dataset.active === "1";
      if (!confirm(active ? "این حساب غیرفعال شود؟" : "این حساب فعال شود؟")) return;
      try {
        await api("/admin/cash-accounts/" + encodeURIComponent(toggle.dataset.id), {
          method:"PATCH", body:JSON.stringify({isActive:!active})
        });
        await loadAccounts();
      } catch (error) { alert(error.message || "تغییر وضعیت حساب انجام نشد."); }
    }
  });

  document.getElementById("cashEntriesList").addEventListener("click", async event => {
    const pageButton = event.target.closest(".cash-page-prev, .cash-page-next");
    if (!pageButton || pageButton.disabled) return;
    entriesPage += pageButton.classList.contains("cash-page-next") ? 1 : -1;
    try { await loadEntries(); }
    catch (error) { alert(error.message || "دریافت صفحه گردش حساب انجام نشد."); }
  });

  document.getElementById("cashEntriesList").addEventListener("click", async event => {
    const button = event.target.closest(".cash-void, .cash-transfer-void");
    if (!button) return;

    const isTransfer = button.classList.contains("cash-transfer-void");
    const reason = prompt(isTransfer ? "علت ابطال انتقال را وارد کن:" : "علت ابطال سند را وارد کن:");
    if (!reason || reason.trim().length < 3) return;

    const message = isTransfer
      ? "هر دو سند مبدأ و مقصد این انتقال با هم باطل می‌شوند. ادامه می‌دهی؟"
      : "سند باطل شود؟ سابقه آن حفظ خواهد شد.";
    if (!confirm(message)) return;

    button.disabled = true;
    try {
      const endpoint = isTransfer
        ? "/admin/cash-ledger/transfers/" + encodeURIComponent(button.dataset.groupId) + "/void"
        : "/admin/cash-ledger/" + encodeURIComponent(button.dataset.id) + "/void";

      await api(endpoint, {
        method: "PATCH",
        body: JSON.stringify({reason: reason.trim()})
      });
      await loadAccounts();
      await loadEntries();
    } catch (error) {
      alert(error.message || "ابطال سند انجام نشد.");
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("cashEntryStatusFilter").onchange = () => {
    entriesPage = 1;
    loadEntries().catch(error => alert(error.message));
  };

  document.getElementById("cashReload").onclick = async () => {
    try { await loadAccounts(); await loadEntries(); }
    catch (error) { alert(error.message || "دریافت اطلاعات انجام نشد."); }
  };

  try {
    await loadAccounts();
    await loadEntries();
  } catch (error) {
    main.querySelector(".radin-cash-page").insertAdjacentHTML(
      "afterbegin",
      `<p class="radin-cash-error">${safe(error.message || "دریافت اطلاعات انجام نشد.")}</p>`
    );
  }
}
// END RADIN CASH ACCOUNTS ADMIN PAGE


async function financePageBase() {
  const main = document.getElementById("main");
  const isFinanceOwner = currentStaff?.role === "OWNER";
  main.innerHTML = `
  <section class="radin-finance-page">
    <div class="radin-finance-heading">
      <div><small>مدیریت مالی رادین</small><h2>درآمدها و هزینه‌ها</h2>
      <p>ثبت و مدیریت دریافت‌ها و پرداخت‌های فروشگاه</p></div>
      <button class="btn alt" id="financeRefresh">به‌روزرسانی</button>
    </div>

    <div class="radin-finance-grid">
      <section class="panel radin-finance-card">
        <h3>ثبت درآمد یا هزینه</h3>
        <form id="financeEntryForm" class="radin-finance-form">
          <label>نوع تراکنش
            <select name="kind" id="financeKind">
              <option value="EXPENSE">هزینه</option>
              <option value="INCOME">درآمد</option>
            </select>
          </label>
          <label>دسته‌بندی
            <select name="categoryId" id="financeCategory" required></select>
          </label>
          <label>حساب نقدی یا بانکی
            <select name="accountId" id="financeAccount" required></select>
          </label>
          <label>مبلغ به تومان
            <input name="amount" inputmode="numeric" pattern="[0-9]+" required>
          </label>
          <label>تاریخ
            <input name="occurredAt" type="date">
          </label>
          <label>طرف حساب
            <input name="counterparty" maxlength="150">
          </label>
          <label>شماره مرجع
            <input name="reference" maxlength="150">
          </label>
          <label class="radin-finance-wide">شرح
            <textarea name="description" maxlength="500" required></textarea>
          </label>
          <button class="btn radin-finance-wide" type="submit">ثبت تراکنش</button>
          <div id="financeEntryMessage" class="message radin-finance-wide"></div>
        </form>
      </section>

      <section class="panel radin-finance-card">
        <h3>تعریف دسته‌بندی مالی</h3>
        <form id="financeCategoryForm" class="radin-finance-form" ${isFinanceOwner?"":"hidden"}>
          <label>نوع دسته
            <select name="kind">
              <option value="EXPENSE">هزینه</option>
              <option value="INCOME">درآمد</option>
            </select>
          </label>
          <label>نام دسته
            <input name="name" maxlength="100" required placeholder="مثلاً اجاره">
          </label>
          <label>حساب دفتر کل
            <select name="chartAccountCode" id="financeCategoryGlAccount">
              <option value="">حساب پیش‌فرض سیستم</option>
            </select>
          </label>
          <label>ترتیب نمایش
            <input name="sortOrder" type="number" value="0">
          </label>
          <label>توضیحات
            <input name="note" maxlength="500">
          </label>
          <button class="btn radin-finance-wide" type="submit">افزودن دسته</button>
          <div id="financeCategoryMessage" class="message radin-finance-wide"></div>
        </form>
        <div id="financeCategoryList" class="radin-finance-category-list"></div>
      </section>
    </div>

    <section class="panel radin-finance-card">
      <h3>دفتر درآمدهای فروشگاه</h3>
      <p class="muted">درآمد ابتدا ثبت و تأیید می‌شود؛ دریافت وجه می‌تواند کامل یا مرحله‌ای باشد.</p>
      <form id="incomeRecordForm" class="radin-finance-form">
        <label>عنوان درآمد<input name="title" required maxlength="150" placeholder="مثلاً درآمد خدمات"></label>
        <label>دسته‌بندی درآمد<select name="categoryId" id="incomeCategory" required></select></label>
        <label>مبلغ کل به تومان<input name="totalAmount" inputmode="numeric" pattern="[0-9]+" required></label>
        <label>تاریخ تحقق درآمد<input name="incurredAt" type="date"></label>
        <label>سررسید دریافت<input name="dueAt" type="date"></label>
        <label>طرف حساب<input name="counterparty" maxlength="150"></label>
        <label class="radin-finance-wide">شرح<textarea name="description" maxlength="1000"></textarea></label>
        <button class="btn radin-finance-wide" type="submit">ثبت پیش‌نویس درآمد</button>
        <div id="incomeRecordMessage" class="message radin-finance-wide"></div>
      </form>
      <div id="incomeRecordsList">در حال بارگذاری درآمدها...</div>
    </section>
    <section class="panel radin-finance-card">
      <h3>دفتر هزینه‌های فروشگاه</h3>
      <form id="expenseRecordForm" class="radin-finance-form">
        <label>عنوان هزینه<input name="title" required maxlength="150" placeholder="مثلاً اجاره فروشگاه"></label>
        <label>دسته‌بندی هزینه<select name="categoryId" id="expenseCategory" required></select></label>
        <label>مبلغ کل به تومان<input name="totalAmount" inputmode="numeric" pattern="[0-9]+" required></label>
        <label>تاریخ تحقق<input name="incurredAt" type="date"></label>
        <label>سررسید پرداخت<input name="dueAt" type="date"></label>
        <label>طرف حساب<input name="counterparty" maxlength="150"></label>
        <label class="radin-finance-wide">شرح<textarea name="description" maxlength="1000"></textarea></label>
        <button class="btn radin-finance-wide" type="submit">ثبت پیش‌نویس هزینه</button>
        <div id="expenseRecordMessage" class="message radin-finance-wide"></div>
      </form>
      <div id="expenseRecordsList">در حال بارگذاری هزینه‌ها...</div>
    </section>

    <section class="panel radin-finance-card">
      <h3>تراکنش‌های اخیر</h3>
      <div id="financeRecent" class="radin-finance-table-wrap">در حال بارگذاری...</div>
    </section>
  </section>`;

  const $ = id => document.getElementById(id);
  let categories = [];
  let accounts = [];
  let chartAccounts = [];

  function showMessage(id, text, error=false) {
    $(id).textContent = text;
    $(id).classList.toggle("error", error);
  }

  function renderCategoryOptions() {
    const kind = $("financeKind").value;
    const list = categories.filter(c => c.kind === kind && c.isActive);
    $("financeCategory").innerHTML =
      '<option value="">انتخاب دسته‌بندی</option>' +
      list.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("");
  }

  function glOptions(kind, selected="") {
    const type = kind === "EXPENSE" ? "EXPENSE" : "REVENUE";
    return '<option value="">حساب پیش‌فرض سیستم</option>' +
      chartAccounts.filter(a => a.type === type && a.isActive).map(a =>
        `<option value="${esc(a.code)}" ${a.code === selected ? "selected" : ""}>${esc(a.code)} - ${esc(a.name)}</option>`
      ).join("");
  }

  function renderGLAccountOptions() {
    $("financeCategoryGlAccount").innerHTML =
      glOptions($("financeCategoryForm").elements.kind.value);
  }

  function renderCategories() {
    $("financeCategoryList").innerHTML = ["INCOME","EXPENSE"].map(kind => {
      const list = categories.filter(c => c.kind === kind);
      return `<div class="radin-finance-category-group">
        <h4>${kind === "INCOME" ? "دسته‌های درآمد" : "دسته‌های هزینه"}</h4>
        ${list.map(c => `<div class="radin-finance-category-row">
          <div>
            <span>${esc(c.name)}${c.isActive ? "" : " (غیرفعال)"}</span>
            <select data-gl-account="${esc(c.id)}" ${isFinanceOwner?"":"disabled"}>${glOptions(kind,c.chartAccountCode || "")}</select>
            <small>${c.chartAccount ? "حساب فعلی: " + esc(c.chartAccount.code + " - " + c.chartAccount.name) : "حساب پیش‌فرض سیستم"}</small>
          </div>
          ${isFinanceOwner ? `<button class="btn alt" data-save-gl="${esc(c.id)}">ذخیره حساب</button><button class="btn alt" data-cat="${esc(c.id)}" data-active="${c.isActive}">${c.isActive ? "غیرفعال‌کردن" : "فعال‌کردن"}</button>` : ""}
        </div>`).join("") || '<p class="muted">دسته‌ای ثبت نشده است.</p>'}
      </div>`;
    }).join("");

    $("financeCategoryList").querySelectorAll("[data-save-gl]").forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.saveGl;
        const select = Array.from($("financeCategoryList").querySelectorAll("[data-gl-account]"))
          .find(x => x.dataset.glAccount === id);
        try {
          await api("/admin/finance/categories/" + encodeURIComponent(id), {
            method: "PATCH",
            body: JSON.stringify({ chartAccountCode: select.value || null })
          });
          await loadData();
          alert("حساب دفتر کل دسته ذخیره شد.");
        } catch(e) { alert(e.message || "ذخیره حساب انجام نشد."); }
      };
    });

    $("financeCategoryList").querySelectorAll("[data-cat]").forEach(btn => {
      btn.onclick = async () => {
        try {
          await api("/admin/finance/categories/" + encodeURIComponent(btn.dataset.cat), {
            method: "PATCH",
            body: JSON.stringify({isActive: btn.dataset.active !== "true"})
          });
          await loadData();
        } catch(e) { alert(e.message || "تغییر وضعیت انجام نشد."); }
      };
    });
  }

  async function loadRecent() {
    const results = await Promise.all(accounts.filter(a => a.isActive).map(async a => {
      const d = await api("/admin/cash-accounts/" + encodeURIComponent(a.id) + "/entries");
      return (d.entries || []).map(x => ({...x, accountName:a.name}));
    }));

    const entries = results.flat()
      .sort((a,b) => new Date(b.occurredAt) - new Date(a.occurredAt))
      .slice(0,30);

    if (!entries.length) {
      $("financeRecent").innerHTML = '<p class="muted">تراکنشی ثبت نشده است.</p>';
      return;
    }

    $("financeRecent").innerHTML = `
      <table class="radin-finance-table">
        <thead><tr><th>تاریخ</th><th>نوع</th><th>دسته</th><th>حساب</th><th>شرح</th><th>مبلغ تومان</th></tr></thead>
        <tbody>${entries.map(x => `<tr>
          <td>${esc(String(x.occurredAt || "").slice(0,10))}</td>
          <td>${x.direction === "IN" ? "دریافت" : "پرداخت"}</td>
          <td>${esc(x.category?.name || "بدون دسته")}</td>
          <td>${esc(x.accountName)}</td>
          <td>${esc(x.description || "")}</td>
          <td>${Number(x.amount || 0).toLocaleString("fa-IR")}</td>
        </tr>`).join("")}</tbody>
      </table>`;
  }

  async function loadData() {
    const [c,a,g] = await Promise.all([
      api("/admin/finance/categories?all=true"),
      api("/admin/cash-accounts"),
      api("/admin/finance/chart-of-accounts")
    ]);
    categories = c.categories || [];
    accounts = a.accounts || [];
    chartAccounts = g.accounts || [];

    renderCategories();
    renderCategoryOptions();
    $("incomeCategory").innerHTML =
      '<option value="">انتخاب دسته درآمد</option>' +
      categories.filter(c => c.kind === "INCOME" && c.isActive).map(c =>
        `<option value="${esc(c.id)}">${esc(c.name)}</option>`
      ).join("");
    $("expenseCategory").innerHTML =
      '<option value="">انتخاب دسته هزینه</option>' +
      categories.filter(c => c.kind === "EXPENSE" && c.isActive).map(c =>
        `<option value="${esc(c.id)}">${esc(c.name)}</option>`
      ).join("");

    $("financeAccount").innerHTML =
      '<option value="">انتخاب حساب</option>' +
      accounts.filter(a => a.isActive).map(a =>
        `<option value="${esc(a.id)}">${esc(a.name)} - ${a.type === "BANK" ? "بانک" : "صندوق"}</option>`
      ).join("");

    await loadRecent();
    await loadExpenses();
    await loadIncomes();
  }

  $("financeKind").onchange = renderCategoryOptions;
  $("financeCategoryForm").elements.kind.onchange = renderGLAccountOptions;
  renderGLAccountOptions();
  $("financeRefresh").onclick = () => loadData().catch(e => alert(e.message));

  $("financeCategoryForm").onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    try {
      await api("/admin/finance/categories", {
        method:"POST",
        body:JSON.stringify({
          name:f.get("name"), kind:f.get("kind"),
          chartAccountCode:f.get("chartAccountCode") || null,
          sortOrder:Number(f.get("sortOrder") || 0), note:f.get("note")
        })
      });
      ev.currentTarget.reset();
      showMessage("financeCategoryMessage","دسته‌بندی اضافه شد.");
      await loadData();
    } catch(e) {
      showMessage("financeCategoryMessage",e.message || "ثبت دسته انجام نشد.",true);
    }
  };

  let financeEntryRequestKey = null;
  let financeEntryRequestSignature = null;
  $("financeEntryForm").onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const data = Object.fromEntries(f.entries());
    data.amount = String(data.amount || "").replace(/[٬,\s]/g,"");
    if (!data.occurredAt) delete data.occurredAt;
    const signature = JSON.stringify(data);
    if (!financeEntryRequestKey || financeEntryRequestSignature !== signature) {
      financeEntryRequestKey = crypto.randomUUID
        ? crypto.randomUUID()
        : "radin-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
      financeEntryRequestSignature = signature;
    }
    data.idempotencyKey = financeEntryRequestKey;

    try {
      await api("/admin/finance/transactions", {
        method:"POST", body:JSON.stringify(data)
      });
      financeEntryRequestKey = null;
      financeEntryRequestSignature = null;
      ev.currentTarget.reset();
      showMessage("financeEntryMessage","تراکنش با موفقیت ثبت شد.");
      renderCategoryOptions();
      await loadData();
    } catch(e) {
      showMessage("financeEntryMessage",e.message || "ثبت تراکنش انجام نشد.",true);
    }
  };



  const financeSettlementRequestKeys = new Map();

  let incomeRecordsPage = 1;
  let expenseRecordsPage = 1;
  const financeRecordsPageSize = 50;

  async function loadIncomes() {
    const box = $("incomeRecordsList");
    const data = await api("/admin/finance/incomes?page=" + incomeRecordsPage + "&pageSize=" + financeRecordsPageSize);
    const rows = data.incomes || [];
    const pagination = data.pagination || { page: incomeRecordsPage, totalCount: rows.length, totalPages: 1, hasPrevious: false, hasNext: false };
    const money = n => Number(n || 0).toLocaleString("fa-IR");
    const labels = {
      DRAFT:"پیش‌نویس", UNRECEIVED:"وصول‌نشده",
      PARTIAL:"دریافت جزئی", RECEIVED:"تسویه‌شده", OVERDUE:"سررسیدگذشته"
    };
    const outstanding = rows.filter(x => x.status === "POSTED")
      .reduce((n, x) => n + BigInt(x.balance?.remaining || 0), 0n);
    box.innerHTML = `<p><strong>مانده وصول‌نشده اسناد نمایش‌داده‌شده: ${money(outstanding)} تومان</strong></p>` +
      (!rows.length ? '<p class="muted">هنوز درآمدی ثبت نشده است.</p>' :
      `<div class="radin-finance-table-wrap"><table class="radin-finance-table">
      <thead><tr><th>عنوان</th><th>دسته</th><th>مبلغ کل</th><th>دریافتی</th><th>مانده</th><th>سررسید</th><th>وضعیت</th><th>سوابق دریافت</th><th>عملیات</th></tr></thead>
      <tbody>${rows.map(x => {
        const b = x.balance || {};
        const history = x.receipts?.length
          ? `<details><summary>${x.receipts.length} دریافت</summary>${x.receipts.map(r =>
              `<div>${esc(String(r.receivedAt || "").slice(0,10))} | ${money(r.amount)} تومان | ${esc(r.account?.name || "حساب")}${r.note ? " | " + esc(r.note) : ""}</div>`
            ).join("")}</details>` : "—";
        let actions = "—";
        if (x.status === "DRAFT") {
          actions = isFinanceOwner ? `<button class="btn alt" data-income-post="${esc(x.id)}">تأیید درآمد</button><button class="btn" data-income-void="${esc(x.id)}">ابطال</button>` : "پیش‌نویس؛ تأیید با مدیر اصلی";
        } else if (x.status === "POSTED" && b.remaining !== "0") {
          actions = `<div class="radin-finance-form">
            <select data-income-account="${esc(x.id)}"><option value="">انتخاب حساب</option>
            ${accounts.filter(a => a.isActive).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}</select>
            <input data-income-amount="${esc(x.id)}" inputmode="numeric" placeholder="مبلغ دریافتی">
            <input data-income-date="${esc(x.id)}" type="date" aria-label="تاریخ دریافت">
            <button class="btn" data-income-receive="${esc(x.id)}">ثبت دریافت</button>
          </div>${isFinanceOwner ? `<button class="btn" data-income-void="${esc(x.id)}">ابطال بدون دریافت</button>` : ""}`;
        } else if (x.status === "POSTED") actions = "وصول کامل";
        return `<tr>
          <td>${esc(x.title)}</td><td>${esc(x.category?.name || "-")}</td>
          <td>${money(x.totalAmount)}</td><td>${money(b.received)}</td>
          <td>${money(b.remaining)}</td><td>${x.dueAt ? esc(String(x.dueAt).slice(0,10)) : "—"}</td>
          <td>${x.status === "VOIDED" ? "باطل‌شده" : labels[x.status === "DRAFT" ? "DRAFT" : b.status] || "ثبت‌شده"}</td>
          <td>${history}</td><td>${actions}</td></tr>`;
      }).join("")}</tbody></table></div>` + '<div class="radin-cash-pagination"><button class="btn alt" data-income-prev ' + (pagination.hasPrevious ? "" : "disabled") + '>قبلی</button><span>صفحه ' + pagination.page + ' از ' + pagination.totalPages + ' · ' + pagination.totalCount + ' سند</span><button class="btn alt" data-income-next ' + (pagination.hasNext ? "" : "disabled") + '>بعدی</button></div>');
    box.querySelector("[data-income-prev]")?.addEventListener("click", () => { if (pagination.hasPrevious) { incomeRecordsPage--; loadIncomes().catch(e => alert(e.message)); } });
    box.querySelector("[data-income-next]")?.addEventListener("click", () => { if (pagination.hasNext) { incomeRecordsPage++; loadIncomes().catch(e => alert(e.message)); } });
  }

  $("incomeRecordForm").onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const data = Object.fromEntries(f.entries());
    data.totalAmount = String(data.totalAmount || "").replace(/[٬,\s]/g, "");
    if (!data.incurredAt) delete data.incurredAt;
    if (!data.dueAt) delete data.dueAt;
    try {
      await api("/admin/finance/incomes", { method:"POST", body:JSON.stringify(data) });
      ev.currentTarget.reset();
      showMessage("incomeRecordMessage", "پیش‌نویس درآمد ثبت شد.");
      await loadIncomes();
    } catch(e) {
      showMessage("incomeRecordMessage", e.message || "ثبت درآمد انجام نشد.", true);
    }
  };

  $("incomeRecordsList").onclick = async ev => {
    const postId = ev.target.closest("[data-income-post]")?.dataset.incomePost;
    const receiveId = ev.target.closest("[data-income-receive]")?.dataset.incomeReceive;
    const voidId = ev.target.closest("[data-income-void]")?.dataset.incomeVoid;
    try {
      if (voidId) {
        if (!confirm("این سند درآمد بدون دریافت وجه باطل شود؟")) return;
        await api("/admin/finance/incomes/" + encodeURIComponent(voidId) + "/void", { method:"POST", body:"{}" });
      } else if (postId) {
        if (!confirm("درآمد تأیید و در سود و زیان ثبت شود؟")) return;
        await api("/admin/finance/incomes/" + encodeURIComponent(postId) + "/post", { method:"POST", body:"{}" });
      } else if (receiveId) {
        const accountId = $("incomeRecordsList").querySelector(`[data-income-account="${receiveId}"]`)?.value;
        const amount = String($("incomeRecordsList").querySelector(`[data-income-amount="${receiveId}"]`)?.value || "").replace(/[٬,\s]/g, "");
        const receivedAt = $("incomeRecordsList").querySelector(`[data-income-date="${receiveId}"]`)?.value;
        if (!accountId || !amount) return alert("حساب و مبلغ دریافتی را وارد کن.");
        const requestKeyId = "income:" + receiveId;
        if (!financeSettlementRequestKeys.has(requestKeyId)) financeSettlementRequestKeys.set(requestKeyId, crypto.randomUUID().replace(/-/g, ""));
        const requestKey = financeSettlementRequestKeys.get(requestKeyId);
        await api("/admin/finance/incomes/" + encodeURIComponent(receiveId) + "/receipts", {
          method:"POST", body:JSON.stringify({ accountId, amount, idempotencyKey: requestKey, ...(receivedAt ? { receivedAt } : {}) })
        });
        financeSettlementRequestKeys.delete(requestKeyId);
      } else return;
      await loadIncomes();
      await loadRecent();
    } catch(e) {
      alert(e.message || "عملیات درآمد انجام نشد.");
    }
  };

  async function loadExpenses() {
    const box = $("expenseRecordsList");
    const data = await api("/admin/finance/expenses?page=" + expenseRecordsPage + "&pageSize=" + financeRecordsPageSize);
    const rows = data.expenses || [];
    const pagination = data.pagination || { page: expenseRecordsPage, totalCount: rows.length, totalPages: 1, hasPrevious: false, hasNext: false };
    if (!rows.length) {
      box.innerHTML = '<p class="muted">هنوز هزینه‌ای ثبت نشده است.</p>';
      return;
    }
    const money = n => Number(n || 0).toLocaleString("fa-IR");
    const status = {
      DRAFT:"پیش‌نویس", UNPAID:"پرداخت‌نشده",
      PARTIAL:"پرداخت جزئی", PAID:"تسویه‌شده", OVERDUE:"سررسیدگذشته"
    };
    box.innerHTML = `<div class="radin-finance-table-wrap"><table class="radin-finance-table">
      <thead><tr><th>هزینه</th><th>دسته</th><th>مبلغ کل</th><th>پرداخت‌شده</th><th>مانده</th><th>سررسید</th><th>وضعیت</th><th>سوابق پرداخت</th><th>عملیات</th></tr></thead>
      <tbody>${rows.map(e => {
        const b = e.balance || {};
        return `<tr>
          <td>${esc(e.title)}</td><td>${esc(e.category?.name || "-")}</td>
          <td>${money(e.totalAmount)}</td><td>${money(b.paid)}</td>
          <td>${money(b.remaining)}</td>
          <td>${e.dueAt ? esc(String(e.dueAt).slice(0,10)) : "—"}</td>
          <td>${e.status === "VOIDED" ? "باطل‌شده" : status[e.status === "DRAFT" ? "DRAFT" : b.status] || "ثبت‌شده"}</td>
          <td>${e.payments?.length ? `<details><summary>${e.payments.length} پرداخت</summary>${e.payments.map(p => `<div>${esc(String(p.paidAt || "").slice(0,10))} | ${money(p.amount)} تومان | ${esc(p.account?.name || "حساب")}${p.note ? " | " + esc(p.note) : ""}</div>`).join("")}</details>` : "—"}</td>
          <td>${e.status === "VOIDED"
            ? "—"
            : e.status === "DRAFT"
              ? (isFinanceOwner ? `<button class="btn alt" data-expense-post="${esc(e.id)}">تأیید هزینه</button><button class="btn" data-expense-void="${esc(e.id)}">ابطال</button>` : "پیش‌نویس؛ تأیید با مدیر اصلی")
              : b.remaining !== "0"
                ? `<div class="radin-finance-form">
                  <select data-expense-account="${esc(e.id)}">
                    <option value="">انتخاب حساب</option>
                    ${accounts.filter(a => a.isActive).map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join("")}
                  </select>
                  <input data-expense-amount="${esc(e.id)}" inputmode="numeric" placeholder="مبلغ پرداخت">
                  <input data-expense-date="${esc(e.id)}" type="date" aria-label="تاریخ پرداخت">
                  <button class="btn" data-expense-pay="${esc(e.id)}">ثبت پرداخت</button>
                </div>${isFinanceOwner ? `<button class="btn" data-expense-void="${esc(e.id)}">ابطال</button>` : ""}` : "تسویه کامل"}
          </td>
        </tr>`;
      }).join("")}</tbody></table></div>` + '<div class="radin-cash-pagination"><button class="btn alt" data-expense-prev ' + (pagination.hasPrevious ? "" : "disabled") + '>قبلی</button><span>صفحه ' + pagination.page + ' از ' + pagination.totalPages + ' · ' + pagination.totalCount + ' سند</span><button class="btn alt" data-expense-next ' + (pagination.hasNext ? "" : "disabled") + '>بعدی</button></div>';
    box.querySelector("[data-expense-prev]")?.addEventListener("click", () => { if (pagination.hasPrevious) { expenseRecordsPage--; loadExpenses().catch(e => alert(e.message)); } });
    box.querySelector("[data-expense-next]")?.addEventListener("click", () => { if (pagination.hasNext) { expenseRecordsPage++; loadExpenses().catch(e => alert(e.message)); } });
  }

  $("expenseRecordForm").onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const data = Object.fromEntries(f.entries());
    data.totalAmount = String(data.totalAmount || "").replace(/[٬,\s]/g, "");
    if (!data.incurredAt) delete data.incurredAt;
    if (!data.dueAt) delete data.dueAt;
    try {
      await api("/admin/finance/expenses", { method:"POST", body:JSON.stringify(data) });
      ev.currentTarget.reset();
      showMessage("expenseRecordMessage", "پیش‌نویس هزینه ثبت شد.");
      await loadExpenses();
    } catch(e) {
      showMessage("expenseRecordMessage", e.message || "ثبت هزینه انجام نشد.", true);
    }
  };

  $("expenseRecordsList").onclick = async ev => {
    const postId = ev.target.closest("[data-expense-post]")?.dataset.expensePost;
    const payId = ev.target.closest("[data-expense-pay]")?.dataset.expensePay;
    const voidId = ev.target.closest("[data-expense-void]")?.dataset.expenseVoid;
    try {
      if (voidId) {
        if (!confirm("این هزینه بدون پرداخت باطل شود؟")) return;
        await api("/admin/finance/expenses/" + encodeURIComponent(voidId) + "/void", { method:"POST", body:"{}" });
        showMessage("هزینه باطل شد.");
      } else if (postId) {
        if (!confirm("هزینه تأیید و در سود و زیان ثبت شود؟")) return;
        await api("/admin/finance/expenses/" + encodeURIComponent(postId) + "/post", { method:"POST", body:"{}" });
      } else if (payId) {
        const accountId = $(`expenseRecordsList`).querySelector(`[data-expense-account="${payId}"]`)?.value;
        const amountInput = $(`expenseRecordsList`).querySelector(`[data-expense-amount="${payId}"]`);
        const amount = String(amountInput?.value || "").replace(/[٬,\s]/g, "");
        const paidAt = $(`expenseRecordsList`).querySelector(`[data-expense-date="${payId}"]`)?.value;
        if (!accountId || !amount) return alert("حساب و مبلغ پرداخت را وارد کن.");
        const requestKeyId = "expense:" + payId;
        if (!financeSettlementRequestKeys.has(requestKeyId)) financeSettlementRequestKeys.set(requestKeyId, crypto.randomUUID().replace(/-/g, ""));
        const requestKey = financeSettlementRequestKeys.get(requestKeyId);
        await api("/admin/finance/expenses/" + encodeURIComponent(payId) + "/payments", {
          method:"POST", body:JSON.stringify({ accountId, amount, idempotencyKey: requestKey, ...(paidAt ? { paidAt } : {}) })
        });
        financeSettlementRequestKeys.delete(requestKeyId);
      } else return;
      await loadExpenses();
      await loadRecent();
    } catch(e) {
      alert(e.message || "عملیات انجام نشد.");
    }
  };

  try {
    await loadData();
  } catch(e) {
    $("financeRecent").textContent = e.message || "بارگذاری اطلاعات انجام نشد.";
  }
}



// finance-report-ui-v1
async function financePage() {
  await financePageBase();

  const main = document.getElementById("main");
  if (!main || document.getElementById("financeReportPanel")) return;

  const panel = document.createElement("section");
  panel.id = "financeReportPanel";
  panel.className = "finance-report-panel";
  panel.innerHTML = `
    <div class="finance-report-head">
      <div>
        <h2>گزارش جامع مالی</h2>
        <p>گزارش درآمد، هزینه و گردش ثبت‌شده صندوق‌ها و بانک‌ها</p>
      </div>
      <button type="button" id="financeCsvBtn">خروجی CSV</button>
    </div>
    <div class="finance-report-filters">
      <label>از تاریخ
        <input type="date" id="financeFrom">
      </label>
      <label>تا تاریخ
        <input type="date" id="financeTo">
      </label>
      <label>نوع تراکنش
        <select id="financeDirection">
          <option value="">همه</option>
          <option value="IN">درآمد / ورودی</option>
          <option value="OUT">هزینه / خروجی</option>
        </select>
      </label>
      <label>دسته‌بندی
        <select id="financeCategory">
          <option value="">همه دسته‌ها</option>
        </select>
      </label>
      <button type="button" id="financeReportRefresh">نمایش گزارش</button>
    </div>
    <div class="finance-report-summary" id="financeReportSummary">
      در حال دریافت گزارش...
    </div>
    <section class="radin-finance-analytics" id="financeAnalytics" aria-label="تحلیل تصویری گردش مالی">
      <article class="radin-finance-chart-card">
        <div class="radin-finance-chart-head"><div><h3>روند گردش مالی ماهانه</h3><p>مقایسه ورودی و خروجی عملیاتی در شش ماه اخیرِ داده‌های گزارش</p></div></div>
        <div id="financeMonthlyChart" class="radin-finance-monthly-chart"><p class="muted">در حال آماده‌سازی نمودار...</p></div>
        <div class="radin-finance-legend"><span><i class="income"></i> ورودی عملیاتی</span><span><i class="expense"></i> خروجی عملیاتی</span></div>
      </article>
      <article class="radin-finance-chart-card">
        <div class="radin-finance-chart-head"><div><h3>ترکیب هزینه‌ها</h3><p>دسته‌های دارای بیشترین پرداخت در بازه انتخابی</p></div></div>
        <div id="financeCategoryChart" class="radin-finance-category-chart"><p class="muted">در حال آماده‌سازی نمودار...</p></div>
      </article>
    </section>
    <div class="finance-report-table-wrap">
      <table class="finance-report-table">
        <thead>
          <tr>
            <th>تاریخ</th><th>شرح</th><th>دسته</th>
            <th>صندوق / بانک</th><th>جهت</th><th>نوع سند</th><th>مبلغ (تومان)</th>
          </tr>
        </thead>
        <tbody id="financeReportRows">
          <tr><td colspan="6">در حال بارگذاری...</td></tr>
        </tbody>
      </table>
    </div>
    <div id="financeReportPagination" class="finance-report-pagination" style="display:flex;align-items:center;justify-content:center;gap:12px;padding:14px;flex-wrap:wrap">
      <button type="button" id="financeReportPrev" disabled>قبلی</button>
      <span id="financeReportPageInfo">صفحه ۱</span>
      <button type="button" id="financeReportNext" disabled>بعدی</button>
    </div>
  `;
  main.appendChild(panel);

  let reportData = null;
  let visibleEntries = [];

  const money = value => {
    try { return BigInt(value || 0).toLocaleString("fa-IR"); }
    catch (_) { return "—"; }
  };
  const safe = value => typeof esc === "function"
    ? esc(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, c => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
      }[c]));

  const entryTypeLabels = {
    SALE_RECEIPT: "دریافت فروش",
    CUSTOMER_PAYMENT: "دریافت از مشتری",
    SUPPLIER_PAYMENT: "پرداخت به تأمین‌کننده",
    EXPENSE: "هزینه",
    REFUND: "برگشت وجه",
    ADJUSTMENT: "اصلاح موجودی",
    OPENING_BALANCE: "مانده افتتاحیه",
    TRANSFER: "انتقال بین حساب‌ها",
    CHEQUE_CLEARANCE: "وصول چک",
    CHEQUE_EXPENSE_RECOVERY: "بازیافت هزینه چک"
  };


  panel.insertAdjacentHTML("beforeend", `
    <section id="financeProfitLossPanel" style="margin-top:22px;padding:16px;border:1px solid var(--border-color,#ddd);border-radius:14px">
      <h3>گزارش سود و زیان فروشگاه</h3>
      <p style="font-size:13px;opacity:.75">مبنای گزارش: تحویل فروش کالا، تکمیل مرجوعی و اسناد هزینه و درآمد ثبت‌شده در بازه انتخابی.</p>
      <button type="button" id="financeProfitLossRefresh">به‌روزرسانی سود و زیان</button>
      <div id="financeProfitLossSummary" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px;margin-top:14px">
        در انتظار دریافت گزارش...
      </div>
    </section>
  `);

  const loadProfitLoss = async () => {
    const summary = panel.querySelector("#financeProfitLossSummary");
    summary.textContent = "در حال محاسبه سود و زیان...";
    const params = new URLSearchParams();
    const from = panel.querySelector("#financeFrom").value;
    const to = panel.querySelector("#financeTo").value;
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    try {
      const result = await api("/admin/finance/profit-loss" +
        (params.toString() ? "?" + params.toString() : ""));
      const profit = value => value === null || value === undefined
        ? "نامشخص"
        : money(value);
      const coverage = result.costCoverage === "COMPLETE"
        ? "بهای تمام‌شده فروش و برگشت خرید کامل و قطعی است"
        : "بهای تمام‌شده بعضی فروش‌ها یا برگشت‌های خرید تخمینی/نامشخص است؛ سود قطعی قابل اعلام نیست";

      summary.innerHTML = `
        <div><span>فروش پس از تخفیف‌ها (قبل از مرجوعی)</span><strong>${profit(result.sales.grossSales)}</strong></div>
        <div><span>مرجوعی و اعتبار مشتری</span><strong>${profit(result.sales.returnedRevenue)}</strong></div>
        <div><span>فروش خالص پس از مرجوعی</span><strong>${profit(result.sales.netSales)}</strong></div>
        <div><span>بهای تمام‌شده فروش خالص</span><strong>${profit(result.sales.costOfGoodsSold)}</strong></div>
        <div><span>سود ناخالص کالا</span><strong>${profit(result.sales.grossProfit)}</strong></div>
        <div><span>هزینه‌های عملیاتی ثبت‌شده</span><strong>${profit(result.operatingExpenses)}</strong></div>
        <div><span>سایر درآمدهای ثبت‌شده</span><strong>${profit(result.otherIncome)}</strong></div>
        <div><span>از این مبلغ: درآمدهای تعهدی</span><strong>${profit(result.accruedIncome)}</strong></div>
        <div><span>سود ناخالص مجموع</span><strong>${profit(result.grossProfit)}</strong></div>
        <div><span>سود خالص</span><strong>${profit(result.netProfit)}</strong></div>
        <div style="grid-column:1/-1;font-size:13px">${safe(coverage)}
          <br>تعداد کالاهای فروش با بهای نامشخص: ${Number(result.sales.unknownCostQuantity).toLocaleString("fa-IR")}
          <br>تعداد کالاهای برگشتی مشتری با بهای نامشخص: ${Number(result.sales.unknownReturnedCostQuantity).toLocaleString("fa-IR")}
          <br>تعداد ردیف‌های برگشت خرید با بهای تخمینی: ${Number(result.supplierReturnEstimatedItemCount || 0).toLocaleString("fa-IR")}
          <br>اثر تخمینی برگشت خرید بر سود: ${profit(result.supplierReturnEstimatedAdjustment)}
        </div>
      `;
    } catch (error) {
      summary.textContent = "دریافت گزارش سود و زیان ناموفق بود.";
      console.error("Profit and loss report:", error);
    }
  };

  panel.querySelector("#financeProfitLossRefresh").addEventListener("click", loadProfitLoss);
  let reportPage = 1;
  const reportPageSize = 50;
  const reportQueryParams = (page, pageSize) => {
    const params = new URLSearchParams();
    const from = panel.querySelector("#financeFrom").value;
    const to = panel.querySelector("#financeTo").value;
    const direction = panel.querySelector("#financeDirection").value;
    const category = panel.querySelector("#financeCategory").value;
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (direction) params.set("direction", direction);
    if (category) params.set("categoryId", category);
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    return params;
  };

  const render = () => {
    if (!reportData) return;
    visibleEntries = reportData.entries || [];
    const nonOperating = reportData.nonOperatingMovements || [];
    const movementIn = nonOperating.filter(x => x.direction === "IN").reduce((n,x)=>n+BigInt(x.total||0),0n);
    const movementOut = nonOperating.filter(x => x.direction === "OUT").reduce((n,x)=>n+BigInt(x.total||0),0n);
    const refunds = BigInt(reportData.refunds || 0);
    const income = BigInt(reportData.income || 0);
    const expense = BigInt(reportData.expense || 0);
    const operatingExpense = expense - refunds;

    panel.querySelector("#financeReportSummary").innerHTML = `
      <div><span>دریافت عملیاتی</span><strong>${money(income)}</strong></div>
      <div><span>هزینه عملیاتی بدون برگشت وجه</span><strong>${money(operatingExpense)}</strong></div>
      <div><span>برگشت وجه مشتریان</span><strong>${money(refunds)}</strong></div>
      <div><span>کل خروجی عملیاتی</span><strong>${money(expense)}</strong></div>
      <div><span>خالص جریان عملیاتی نقدی با احتساب برگشت وجه</span><strong>${money(income-expense)}</strong></div>
      <div><span>تعداد اسناد عملیاتی</span><strong>${Number(reportData.operationalCount||0).toLocaleString("fa-IR")}</strong></div>
      <div><span>گردش غیرعملیاتی ورودی</span><strong>${money(movementIn)}</strong></div>
      <div><span>گردش غیرعملیاتی خروجی</span><strong>${money(movementOut)}</strong></div>
      <div><span>تعداد گردش غیرعملیاتی</span><strong>${nonOperating.reduce((n,x)=>n+Number(x.count||0),0).toLocaleString("fa-IR")}</strong></div>
    `;

    const monthMap = new Map();
    for (const row of reportData.monthly || []) {
      const date = new Date(row.month);
      if (Number.isNaN(date.getTime())) continue;
      const key = date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");
      if (!monthMap.has(key)) monthMap.set(key,{income:0n,expense:0n});
      const bucket=monthMap.get(key);
      if(row.direction==="IN") bucket.income+=BigInt(row.total||0);
      else bucket.expense+=BigInt(row.total||0);
    }
    const months=Array.from(monthMap.entries()).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6);
    const maxMonth=months.reduce((m,x)=>x[1].income>m?x[1].income:x[1].expense>m?x[1].expense:m,0n);
    const pct=(value,max)=>max>0n?Math.max(1,Number(value*1000n/max)/10):0;
    panel.querySelector("#financeMonthlyChart").innerHTML=months.length?months.map(([key,v])=>{
      const [year,month]=key.split("-").map(Number);
      const label=new Date(year,month-1,1).toLocaleDateString("fa-IR",{month:"short",year:"2-digit"});
      return '<div class="radin-finance-month-row"><span class="radin-finance-month-label">'+safe(label)+'</span><div class="radin-finance-month-bars"><div class="radin-finance-bar-line"><i class="income" style="width:'+pct(v.income,maxMonth)+'%"></i></div><div class="radin-finance-bar-line"><i class="expense" style="width:'+pct(v.expense,maxMonth)+'%"></i></div></div><span class="radin-finance-month-values"><b>'+money(v.income)+'</b><b>'+money(v.expense)+'</b></span></div>';
    }).join(""):'<p class="muted">برای این بازه دادهٔ ماهانه‌ای وجود ندارد.</p>';

    const topCategories=(reportData.categories||[]).filter(x=>x.direction==="OUT")
      .sort((a,b)=>BigInt(a.total)===BigInt(b.total)?0:BigInt(a.total)>BigInt(b.total)?-1:1).slice(0,6);
    const maxCategory=topCategories.reduce((m,x)=>BigInt(x.total)>m?BigInt(x.total):m,0n);
    panel.querySelector("#financeCategoryChart").innerHTML=topCategories.length?topCategories.map(item=>
      '<div class="radin-finance-category-row"><div><span>'+safe(item.categoryName)+'</span><strong>'+money(item.total)+' تومان</strong></div><div class="radin-finance-category-track"><i style="width:'+pct(BigInt(item.total),maxCategory)+'%"></i></div></div>'
    ).join(""):'<p class="muted">هزینهٔ دسته‌بندی‌شده‌ای در این بازه ثبت نشده است.</p>';

    const body=panel.querySelector("#financeReportRows");
    body.innerHTML=visibleEntries.length?visibleEntries.map(row=>`
      <tr>
        <td>${safe(new Date(row.occurredAt).toLocaleDateString("fa-IR",{timeZone:"Asia/Tehran"}))}</td>
        <td>${safe(row.description||"—")}</td>
        <td>${safe(row.categoryName||"بدون دسته")}</td>
        <td>${safe(row.accountName||"—")}</td>
        <td>${row.direction==="IN"?"ورودی":"خروجی"}</td>
        <td>${safe(entryTypeLabels[row.entryType]||row.entryType||"نامشخص")}</td>
        <td>${money(row.amount)}</td>
      </tr>
    `).join(""):'<tr><td colspan="7">تراکنشی در این صفحه پیدا نشد.</td></tr>';

    const p=reportData.pagination||{};
    panel.querySelector("#financeReportPageInfo").textContent=
      "صفحه "+Number(p.page||1).toLocaleString("fa-IR")+" از "+
      Number(p.totalPages||0).toLocaleString("fa-IR")+" — "+
      Number(p.totalCount||0).toLocaleString("fa-IR")+" سند";
    panel.querySelector("#financeReportPrev").disabled=!p.hasPrevious;
    panel.querySelector("#financeReportNext").disabled=!p.hasNext;
  };

  const loadReport = async ({resetPage=false}={}) => {
    const from=panel.querySelector("#financeFrom").value;
    const to=panel.querySelector("#financeTo").value;
    if(from&&to&&from>to){alert("تاریخ شروع نباید بعد از تاریخ پایان باشد.");return;}
    if(resetPage) reportPage=1;
    const summary=panel.querySelector("#financeReportSummary");
    summary.textContent="در حال دریافت گزارش...";
    try{
      const result=await api("/admin/finance/report?"+reportQueryParams(reportPage,reportPageSize).toString());
      reportData=result;
      const select=panel.querySelector("#financeCategory");
      const previous=select.value;
      const categories=new Map((result.categoryOptions||[]).map(item=>[item.id,item.name]));
      if(result.hasUncategorized) categories.set("uncategorized","بدون دسته");
      select.innerHTML='<option value="">همه دسته‌ها</option>'+
        Array.from(categories.entries()).map(([id,name])=>`<option value="${safe(id)}">${safe(name)}</option>`).join("");
      if(categories.has(previous)) select.value=previous;
      render();
    }catch(error){
      summary.textContent="دریافت گزارش ناموفق بود. اتصال سرور را بررسی کن.";
      console.error("Finance report:",error);
    }
  };

  panel.querySelector("#financeReportRefresh").addEventListener("click",()=>loadReport({resetPage:true}));
  panel.querySelector("#financeDirection").addEventListener("change",()=>loadReport({resetPage:true}));
  panel.querySelector("#financeCategory").addEventListener("change",()=>loadReport({resetPage:true}));
  panel.querySelector("#financeReportPrev").addEventListener("click",()=>{if(reportPage>1){reportPage-=1;loadReport();}});
  panel.querySelector("#financeReportNext").addEventListener("click",()=>{if(reportData?.pagination?.hasNext){reportPage+=1;loadReport();}});

  panel.querySelector("#financeCsvBtn").addEventListener("click",async event=>{
    const button=event.currentTarget;
    const originalText=button.textContent;
    button.disabled=true;button.textContent="در حال آماده‌سازی...";
    try{
      const allEntries=[];let page=1;let hasNext=true;
      while(hasNext){
        const result=await api("/admin/finance/report?"+reportQueryParams(page,100).toString());
        allEntries.push(...(result.entries||[]));
        hasNext=Boolean(result.pagination?.hasNext);page+=1;
      }
      if(!allEntries.length){alert("تراکنشی برای خروجی گرفتن وجود ندارد.");return;}
      const cells=[
        ["تاریخ","شرح","دسته","صندوق یا بانک","جهت","نوع سند","مبلغ تومان"],
        ...allEntries.map(row=>[
          new Date(row.occurredAt).toISOString(),row.description||"",row.categoryName||"بدون دسته",
          row.accountName||"",row.direction==="IN"?"ورودی":"خروجی",
          entryTypeLabels[row.entryType]||row.entryType||"نامشخص",row.amount
        ])
      ];
      const csv="\uFEFF"+cells.map(line=>line.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(",")).join("\r\n");
      const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
      const url=URL.createObjectURL(blob);const link=document.createElement("a");
      link.href=url;link.download="radin-finance-report.csv";link.click();URL.revokeObjectURL(url);
    }catch(error){alert("تهیه خروجی CSV ناموفق بود.");console.error("Finance report CSV:",error);}
    finally{button.disabled=false;button.textContent=originalText;}
  });

  await loadReport();
  await loadProfitLoss();
}




async function suppliersManagementPage() {
  const root = document.getElementById("main");
  if (!root) return;
  const canManageSupplierDocs=["OWNER","WAREHOUSE"].includes(currentStaff?.role);
  const isOwner=currentStaff?.role==="OWNER";

  root.innerHTML = `
    <section class="radin-suppliers">
      <div class="radin-supplier-head">
        <div>
          <h2>مدیریت تأمین‌کنندگان</h2>
          <p>ثبت خرید، کنترل موجودی و مدیریت بدهی تأمین‌کنندگان</p>
        </div>
        <button class="btn alt" id="supplierRefresh">به‌روزرسانی</button>
      </div>

      <div class="radin-supplier-grid">
        <section class="radin-supplier-card" ${canManageSupplierDocs?"":"hidden"}>
          <h3>ثبت تأمین‌کننده جدید</h3>
          <form id="supplierCreateForm" class="radin-supplier-form">
            <input name="name" placeholder="نام تأمین‌کننده *" required>
            <input name="businessName" placeholder="نام شرکت یا فروشگاه">
            <input name="mobile" placeholder="شماره موبایل">
            <input name="phone" placeholder="تلفن ثابت">
            <input name="city" placeholder="شهر">
            <input name="nationalId" placeholder="شناسه یا کد ملی">
            <textarea name="address" placeholder="نشانی"></textarea>
            <textarea name="note" placeholder="توضیحات"></textarea>
            <button class="btn" type="submit">ثبت تأمین‌کننده</button>
          </form>
        </section>

        <section class="radin-supplier-card" ${canManageSupplierDocs?"":"hidden"}>
          <h3>ساخت پیش‌نویس فاکتور خرید</h3>
          <form id="supplierInvoiceForm" class="radin-supplier-form">
            <select name="supplierId" id="supplierInvoiceSupplier" required>
              <option value="">انتخاب تأمین‌کننده</option>
            </select>
            <input name="invoiceNumber" placeholder="شماره فاکتور">
            <label>تاریخ فاکتور</label>
            <input name="invoiceDate" type="date">
            <h4>افزودن کالا به فاکتور</h4>
<select id="supplierVariantSelect">
<option value="">در حال دریافت فهرست کالاها...</option>
</select>
<input id="supplierVariantSearch" placeholder="جست‌وجوی کالا یا شناسه">
<input id="supplierVariantBarcode" placeholder="اسکن بارکد کالا و زدن Enter">
<div class="radin-invoice-item-inputs">
<input id="supplierItemQuantity" type="number" min="1" step="1" value="1" placeholder="تعداد">
<input id="supplierItemUnitCost" inputmode="numeric" placeholder="قیمت خرید هر واحد (تومان)">
<button class="btn alt" type="button" id="supplierAddInvoiceItem">افزودن کالا</button>
</div>
<div class="radin-invoice-warranty-fields">
  <label>ضمانت این خرید
    <select id="supplierItemWarranty">
      <option value="default">مطابق ضمانت تعریف‌شده کالا</option>
      <option value="true">دارای ضمانت</option>
      <option value="false">فاقد ضمانت</option>
    </select>
  </label>
  <input id="supplierItemWarrantyMonths" type="number" min="1" max="120" value="12" placeholder="مدت ضمانت به ماه">
  <input id="supplierItemWarrantyTerms" maxlength="1000" placeholder="شرایط ضمانت این خرید">
</div>
<div id="supplierInvoiceItems" class="radin-invoice-items">
<p>هنوز کالایی به فاکتور اضافه نشده است.</p>
</div>
<div id="supplierInvoiceItemsTotal" class="radin-invoice-total">جمع اقلام: ۰ تومان</div>
            <input name="discountAmount" inputmode="numeric" value="0" placeholder="تخفیف (تومان)">
            <input name="shippingAmount" inputmode="numeric" value="0" placeholder="هزینه حمل (تومان)">
            <textarea name="note" placeholder="توضیحات فاکتور"></textarea>
            <button class="btn" type="submit">ذخیره پیش‌نویس</button>
          </form>
          <p class="radin-supplier-hint">پیش‌نویس به‌تنهایی موجودی انبار را تغییر نمی‌دهد. برای ورود کالا باید فاکتور را قطعی کنی.</p>
        </section>
      </div>

      <section class="radin-supplier-card">
        <h3>فهرست تأمین‌کنندگان</h3>
        <input id="supplierSearch" placeholder="جست‌وجو بر اساس نام، موبایل یا شرکت">
        <div id="supplierList" class="radin-supplier-table">در حال دریافت اطلاعات...</div>
      </section>

      <section class="radin-supplier-card">
        <h3>فاکتورهای خرید</h3>
        <div id="supplierInvoiceList" class="radin-supplier-table">در حال دریافت اطلاعات...</div>
      </section>




<section class="radin-supplier-card" id="supplierReturnsPanel">
  <div class="radin-supplier-head">
    <div>
      <h3>برگشت کالا به تأمین‌کننده</h3>
      <p>ثبت، ویرایش، پیگیری و چاپ اسناد برگشت از فاکتورهای قطعی</p>
    </div>
    <button class="btn alt" type="button" id="supplierReturnsRefresh">به‌روزرسانی</button>
  </div>

  <form id="supplierReturnForm" class="radin-supplier-form" ${canManageSupplierDocs?"":"hidden"}>
    <h4 id="supplierReturnFormTitle">ثبت برگشت جدید</h4>
    <label>فاکتور خرید قطعی</label>
    <select id="supplierReturnInvoice" required>
      <option value="">انتخاب فاکتور</option>
    </select>
    <div id="supplierReturnInvoiceInfo" class="radin-supplier-hint">ابتدا فاکتور را انتخاب کن.</div>
    <div class="radin-invoice-item-inputs">
      <input name="returnNumber" placeholder="شماره سند برگشت">
      <input name="returnDate" type="date">
    </div>
    <input name="reason" required minlength="2" placeholder="علت برگشت کالا *">
    <textarea name="note" placeholder="توضیحات تکمیلی"></textarea>
    <h4>اقلام فاکتور و تعداد برگشتی</h4>
    <div id="supplierReturnItemsBox">ابتدا فاکتور را انتخاب کن.</div>
    <div id="supplierReturnTotal">جمع مبلغ برگشت: ۰ تومان</div>
    <div class="radin-invoice-item-inputs">
      <button class="btn" type="submit" id="supplierReturnSave">ذخیره پیش‌نویس</button>
      <button class="btn alt" type="button" id="supplierReturnCancelEdit" hidden>لغو ویرایش</button>
    </div>
    <p class="radin-supplier-hint">پیش‌نویس موجودی را تغییر نمی‌دهد؛ اثر انبار و بدهی پس از ثبت نهایی اعمال می‌شود.</p>
  </form>

  <div class="radin-supplier-head">
    <h4>اسناد برگشت</h4>
    <select id="supplierReturnStatusFilter">
      <option value="">همه وضعیت‌ها</option>
      <option value="DRAFT">پیش‌نویس</option>
      <option value="POSTED">ثبت نهایی‌شده</option>
      <option value="VOIDED">باطل‌شده</option>
    </select>
  </div>
  <div id="supplierReturnList">در حال دریافت...</div>
  <div id="supplierReturnDetail" class="radin-supplier-card" hidden></div>
</section>

<section class="radin-supplier-card" id="supplierPayableChequesPanel">
  <div class="radin-supplier-head">
    <div>
      <h3>مدیریت چک‌های پرداختی تأمین‌کنندگان</h3>
      <p>ثبت مشخصات، سررسید، ارائه به بانک، وصول و پیگیری چک برگشتی</p>
    </div>
    <button class="btn alt" type="button" id="supplierChequesRefresh">به‌روزرسانی چک‌ها</button>
  </div>
  <label>فیلتر وضعیت</label>
  <select id="supplierChequeStatusFilter">
    <option value="">همه چک‌ها</option>
    <option value="REGISTERED">ثبت‌شده</option>
    <option value="PRESENTED">ارائه‌شده به بانک</option>
    <option value="CLEARED">وصول‌شده</option>
    <option value="BOUNCED">برگشت‌خورده</option>
    <option value="CANCELLED">باطل‌شده</option>
  </select>
  <div id="supplierPayableChequeList" class="radin-supplier-table">در حال دریافت چک‌ها...</div>
  <p class="radin-supplier-hint">خروج وجه فقط پس از ثبت وصول چک در دفتر بانک ثبت می‌شود.</p>
</section>
<section class="radin-supplier-card" id="supplierInvoiceDetailPanel">
<h3>جزئیات و ویرایش فاکتور خرید</h3>
<p>برای مشاهده یا ویرایش، فاکتور را از فهرست بالا انتخاب کن.</p>
</section>

<section class="radin-supplier-card" id="supplierStatementPanel">
        <h3>صورت‌حساب تأمین‌کننده</h3>
        <p>برای مشاهده جزئیات، از فهرست تأمین‌کنندگان گزینه صورت‌حساب را انتخاب کن.</p>
      </section>
    </section>
  `;

  const request = async (url, options = {}) => {
    const result = await api(url, options);
    return result;
  };

  const money = value => {
    const n = Number(value || 0);
    return Number.isFinite(n) ? n.toLocaleString("fa-IR") : "۰";
  };

  const safe = value => typeof esc === "function"
    ? esc(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
      }[ch]));

  const supplierList = root.querySelector("#supplierList");
  const invoiceList = root.querySelector("#supplierInvoiceList");
  const supplierSelect = root.querySelector("#supplierInvoiceSupplier");
  const variantSelect = root.querySelector("#supplierVariantSelect");
  const variantSearch = root.querySelector("#supplierVariantSearch");

const variantBarcodeInput = root.querySelector("#supplierVariantBarcode");

variantBarcodeInput.addEventListener("keydown", async event => {
  if (event.key !== "Enter") return;
  event.preventDefault();

  const code = variantBarcodeInput.value.trim();
  if (!code) return;

  variantBarcodeInput.disabled = true;

  try {
    await loadRadinVariants(code);

    const data = await request(
      "/admin/radin-codes?search=" + encodeURIComponent(code)
    );

    const variants = Array.isArray(data) ? data : (data.items || []);
    const normalized = code.toLowerCase();

    const match = variants.find(item =>
      [
        item.radinCode,
        item.radinBarcode,
        item.factoryBarcode,
        item.factorySku
      ].some(value =>
        String(value || "").trim().toLowerCase() === normalized
      )
    );

    if (!match) {
      variantBarcodeInput.placeholder =
        "کد دقیق پیدا نشد؛ از فهرست کالاها انتخاب کن";
      return;
    }

    let option = [...variantSelect.options].find(
      item => item.value === match.variantId
    );

    if (!option) {
      option = document.createElement("option");
      option.value = match.variantId;
      option.textContent = [
        match.productName,
        match.variantName,
        match.radinCode || ""
      ].filter(Boolean).join(" | ");
      variantSelect.appendChild(option);
    }

    variantSelect.value = match.variantId;
    variantBarcodeInput.value = "";
    variantBarcodeInput.placeholder =
      "انتخاب شد: " + [match.productName, match.variantName]
        .filter(Boolean).join(" - ");

  } catch (error) {
    variantBarcodeInput.placeholder =
      error.message || "جست‌وجوی بارکد ناموفق بود";
  } finally {
    variantBarcodeInput.disabled = false;
  }
});


let supplierInvoiceItems = [];

const invoiceItemsBox = root.querySelector("#supplierInvoiceItems");
const invoiceItemsTotal = root.querySelector("#supplierInvoiceItemsTotal");
const itemQuantityInput = root.querySelector("#supplierItemQuantity");
const itemUnitCostInput = root.querySelector("#supplierItemUnitCost");
const addInvoiceItemButton = root.querySelector("#supplierAddInvoiceItem");

function renderSupplierInvoiceItems() {
  if (!supplierInvoiceItems.length) {
    invoiceItemsBox.innerHTML = "<p>هنوز کالایی به فاکتور اضافه نشده است.</p>";
  } else {
    invoiceItemsBox.innerHTML = `
      <div class="radin-supplier-table-wrap"><table>
        <thead><tr><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th><th>ضمانت</th><th>حذف</th></tr></thead>
        <tbody>
          ${supplierInvoiceItems.map((item, index) => `
            <tr>
              <td>${safe(item.productName)}<br><small>${safe(item.variantName)}</small></td>
              <td>${money(item.quantity)}</td>
              <td>${money(item.unitCost)} تومان</td>
              <td>${money((BigInt(item.quantity) * BigInt(item.unitCost)).toString())} تومان</td><td>${item.warrantyEnabled === null ? "پیش‌فرض کالا" : item.warrantyEnabled ? `${money(item.warrantyMonths || 0)} ماه` : "بدون ضمانت"}</td>
              <td><button type="button" class="btn alt" data-remove-invoice-item="${index}">حذف</button></td>
            </tr>`).join("")}
        </tbody>
      </table></div>`;
  }

  const total = supplierInvoiceItems.reduce(
    (sum, item) => sum + BigInt(item.quantity) * BigInt(item.unitCost), 0n
  );
  invoiceItemsTotal.textContent = "جمع اقلام: " + money(total.toString()) + " تومان";
}

addInvoiceItemButton.addEventListener("click", () => {
  const variantId = variantSelect.value;
  const selected = variantSelect.selectedOptions[0];
  const quantity = Number(itemQuantityInput.value);
  const unitCost = String(itemUnitCostInput.value).replace(/[,\s٬]/g, "");
  const warrantyChoice = root.querySelector("#supplierItemWarranty").value;
  const warrantyEnabled = warrantyChoice === "default" ? null : warrantyChoice === "true";
  const warrantyMonths = warrantyEnabled === false || warrantyEnabled === null
    ? null : Number(root.querySelector("#supplierItemWarrantyMonths").value);
  const warrantyTerms = root.querySelector("#supplierItemWarrantyTerms").value.trim() || null;
  if (warrantyEnabled === true && (!Number.isInteger(warrantyMonths) || warrantyMonths < 1 || warrantyMonths > 120))
    return alert("مدت ضمانت باید بین ۱ تا ۱۲۰ ماه باشد.");

  if (!variantId) return alert("ابتدا کالا را انتخاب یا اسکن کن.");
  if (!Number.isSafeInteger(quantity) || quantity <= 0)
    return alert("تعداد کالا معتبر نیست.");
  if (!/^\d{1,18}$/.test(unitCost) || BigInt(unitCost) <= 0n)
    return alert("قیمت خرید هر واحد معتبر نیست.");

  const existing = supplierInvoiceItems.find(item => item.variantId === variantId);

  if (existing) {
    if (existing.unitCost !== unitCost)
      return alert("این کالا قبلاً با قیمت دیگری ثبت شده؛ ابتدا ردیف قبلی را حذف کن.");
    existing.quantity += quantity;
  } else {
    const label = selected?.textContent || "کالای انتخاب‌شده";
    const parts = label.split("|").map(part => part.trim());
    supplierInvoiceItems.push({
      variantId,
      productName: parts[0] || label,
      variantName: parts[1] || "",
      quantity,
      unitCost,
      warrantyEnabled,
      warrantyMonths,
      warrantyTerms
    });
  }

  itemQuantityInput.value = "1";
  itemUnitCostInput.value = "";
  renderSupplierInvoiceItems();
});

invoiceItemsBox.addEventListener("click", event => {
  const button = event.target.closest("[data-remove-invoice-item]");
  if (!button) return;
  const index = Number(button.dataset.removeInvoiceItem);
  if (!Number.isInteger(index) || index < 0 || index >= supplierInvoiceItems.length) return;
  supplierInvoiceItems.splice(index, 1);
  renderSupplierInvoiceItems();
});


const statementPanel = root.querySelector("#supplierStatementPanel");

  let suppliers = [];
  let supplierDirectoryPage = 1;
  const supplierDirectoryPageSize = 50;

  async function loadSuppliers(search = "", { resetPage = false } = {}) {
    if (resetPage) supplierDirectoryPage = 1;
    const previousSupplierId = supplierSelect.value;
    const optionsData = await request("/admin/suppliers?picker=true");
    suppliers = Array.isArray(optionsData) ? optionsData : (optionsData.suppliers || optionsData.items || []);

    supplierSelect.innerHTML =
      '<option value="">انتخاب تأمین‌کننده</option>' +
      suppliers.map(s => `<option value="${safe(s.id)}">${safe(s.name)}</option>`).join("");
    if (suppliers.some(s => s.id === previousSupplierId)) supplierSelect.value = previousSupplierId;

    const params = new URLSearchParams();
    if (search) params.set("search", search);
    params.set("page", String(supplierDirectoryPage));
    params.set("pageSize", String(supplierDirectoryPageSize));
    const listData = await request("/admin/suppliers?" + params.toString());
    const rows = Array.isArray(listData) ? listData : (listData.items || []);
    const pagination = listData.pagination || {
      page: supplierDirectoryPage, pageSize: supplierDirectoryPageSize,
      totalCount: rows.length, totalPages: 1, hasPrevious: false, hasNext: false
    };

    supplierList.innerHTML = rows.length ? `
      <div class="radin-supplier-table-wrap"><table>
        <thead><tr><th>نام</th><th>موبایل</th><th>تعداد فاکتور</th><th>عملیات</th></tr></thead>
        <tbody>${rows.map(s => `
          <tr>
            <td>${safe(s.name)}</td>
            <td>${safe(s.mobile || "—")}</td>
            <td>${money(s._count?.invoices || 0)}</td>
            <td><button class="btn alt" data-supplier-statement="${safe(s.id)}">صورت‌حساب</button></td>
          </tr>`).join("")}
        </tbody>
      </table></div>` : "<p>تأمین‌کننده‌ای با این مشخصات پیدا نشد.</p>";

    supplierList.insertAdjacentHTML("beforeend",
      '<div class="radin-cash-pagination"><button class="btn alt" data-supplier-dir-prev ' +
      (pagination.hasPrevious ? "" : "disabled") + '>قبلی</button><span>صفحه ' +
      Number(pagination.page || 1).toLocaleString("fa-IR") + ' از ' +
      Number(pagination.totalPages || 0).toLocaleString("fa-IR") + ' · ' +
      Number(pagination.totalCount || 0).toLocaleString("fa-IR") +
      ' تأمین‌کننده</span><button class="btn alt" data-supplier-dir-next ' +
      (pagination.hasNext ? "" : "disabled") + '>بعدی</button></div>');
    supplierList.querySelector("[data-supplier-dir-prev]")?.addEventListener("click", () => {
      if (pagination.hasPrevious) {
        supplierDirectoryPage -= 1;
        loadSuppliers(search).catch(error => supplierList.textContent = error.message);
      }
    });
    supplierList.querySelector("[data-supplier-dir-next]")?.addEventListener("click", () => {
      if (pagination.hasNext) {
        supplierDirectoryPage += 1;
        loadSuppliers(search).catch(error => supplierList.textContent = error.message);
      }
    });
  }

  async function loadRadinVariants(search = "") {
    const data = await request(
      "/admin/radin-codes" + (search ? "?search=" + encodeURIComponent(search) : "")
    );
    const variants = Array.isArray(data) ? data : (data.items || []);

    variantSelect.innerHTML =
      '<option value="">انتخاب کالا و تنوع</option>' +
      variants.map(v => {
        const label = [
          v.productName,
          v.variantName,
          v.radinCode || "بدون شناسه"
        ].filter(Boolean).join(" | ");
        return `<option value="${safe(v.variantId)}">${safe(label)}</option>`;
      }).join("");

    if (!variants.length) {
      variantSelect.innerHTML = '<option value="">کالایی پیدا نشد</option>';
    }
  }

  let supplierInvoicePage = 1;
  const supplierInvoicePageSize = 50;
  async function loadInvoices() {
    const data = await request("/admin/supplier-invoices?page=" + supplierInvoicePage + "&pageSize=" + supplierInvoicePageSize);
    const invoices = Array.isArray(data) ? data : (data.invoices || data.items || []);
    const pagination = data.pagination || { page: supplierInvoicePage, totalCount: invoices.length, totalPages: 1, hasPrevious: false, hasNext: false };

    invoiceList.innerHTML = invoices.length ? `
      <div class="radin-supplier-table-wrap"><table>
        <thead><tr><th>شماره</th><th>تأمین‌کننده</th><th>مبلغ کل</th><th>وضعیت</th><th>عملیات</th></tr></thead>
        <tbody>${invoices.map(inv => `
          <tr>
            <td>${safe(inv.invoiceNumber || inv.id)}</td>
            <td>${safe(inv.supplier?.name || "—")}</td>
            <td>${money(inv.totalAmount)} تومان</td>
            <td>${inv.status === "POSTED" ? "قطعی‌شده" : inv.status === "VOIDED" ? "باطل‌شده" : "پیش‌نویس"}</td>
            <td>
              <button class="btn alt" data-view-supplier-invoice="${safe(inv.id)}">مشاهده</button> ${canManageSupplierDocs ? `<button class="btn alt" data-edit-supplier-invoice="${safe(inv.id)}">ویرایش</button> ${inv.status === "DRAFT" ? `<button class="btn" data-post-invoice="${safe(inv.id)}">قطعی‌کردن و ورود کالا</button>` : ""}` : ""}
            </td>
          </tr>`).join("")}
        </tbody>
      </table></div>` : "<p>هنوز فاکتوری ثبت نشده است.</p>";
    invoiceList.insertAdjacentHTML("beforeend", '<div class="radin-cash-pagination"><button class="btn alt" data-supplier-invoice-prev ' + (pagination.hasPrevious ? "" : "disabled") + '>قبلی</button><span>صفحه ' + pagination.page + ' از ' + pagination.totalPages + ' · ' + pagination.totalCount + ' فاکتور</span><button class="btn alt" data-supplier-invoice-next ' + (pagination.hasNext ? "" : "disabled") + '>بعدی</button></div>');
    invoiceList.querySelector("[data-supplier-invoice-prev]")?.addEventListener("click", () => { if (pagination.hasPrevious) { supplierInvoicePage--; loadInvoices().catch(e => alert(e.message)); } });
    invoiceList.querySelector("[data-supplier-invoice-next]")?.addEventListener("click", () => { if (pagination.hasNext) { supplierInvoicePage++; loadInvoices().catch(e => alert(e.message)); } });
  }

  root.querySelector("#supplierCreateForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    if (!body.name.trim()) return alert("نام تأمین‌کننده را وارد کن.");

    try {
      await request("/admin/suppliers", {
        method: "POST",
        body: JSON.stringify(body)
      });
      alert("تأمین‌کننده ثبت شد.");
      event.currentTarget.reset();
      await loadSuppliers(root.querySelector("#supplierSearch").value, { resetPage: true });
    } catch (error) {
      alert(error.message || "ثبت تأمین‌کننده انجام نشد.");
    }
  });


root.querySelector("#supplierInvoiceForm").addEventListener("submit", async event => {
  event.preventDefault();
  const invoiceForm = event.currentTarget;
  const form = new FormData(invoiceForm);
  const value = Object.fromEntries(form.entries());

  const discountAmount = String(value.discountAmount || "0").replace(/[,\s٬]/g, "");
  const shippingAmount = String(value.shippingAmount || "0").replace(/[,\s٬]/g, "");

  if (!value.supplierId) return alert("تأمین‌کننده را انتخاب کن.");
  if (!supplierInvoiceItems.length) return alert("حداقل یک کالا اضافه کن.");
  if (!/^\d{1,18}$/.test(discountAmount)) return alert("مبلغ تخفیف معتبر نیست.");
  if (!/^\d{1,18}$/.test(shippingAmount)) return alert("هزینه حمل معتبر نیست.");

  const items = supplierInvoiceItems.map(item => ({
    variantId: item.variantId,
    quantity: item.quantity,
    unitCost: item.unitCost,
    ...(item.warrantyEnabled !== null ? {
      warrantyEnabled: item.warrantyEnabled,
      warrantyMonths: item.warrantyMonths,
      warrantyTerms: item.warrantyTerms
    } : {})
  }));

  try {
    await request("/admin/supplier-invoices", {
      method: "POST",
      body: JSON.stringify({
        supplierId: value.supplierId,
        invoiceNumber: value.invoiceNumber || null,
        invoiceDate: value.invoiceDate || null,
        note: value.note || null,
        discountAmount,
        shippingAmount,
        items
      })
    });

    alert("پیش‌نویس فاکتور چندقلمی ذخیره شد؛ موجودی هنوز تغییر نکرده است.");
    invoiceForm.reset();
    supplierInvoiceItems = [];
    renderSupplierInvoiceItems();
    await loadInvoices();
  } catch (error) {
    alert(error.message || "ثبت فاکتور انجام نشد.");
  }
});


const supplierInvoiceDetailPanel = root.querySelector("#supplierInvoiceDetailPanel");

invoiceList.addEventListener("click", async event => {
  const viewButton = event.target.closest("[data-view-supplier-invoice]");
  const editButton = event.target.closest("[data-edit-supplier-invoice]");
  const button = viewButton || editButton;
  if (!button) return;

  const invoiceId = button.dataset.viewSupplierInvoice ||
                    button.dataset.editSupplierInvoice;
  const editing = Boolean(editButton);

  try {
    const invoice = await request(
      `/admin/supplier-invoices/${encodeURIComponent(invoiceId)}`
    );

    const statusLabel = invoice.status === "POSTED" ? "قطعی‌شده" :
      invoice.status === "VOIDED" ? "باطل‌شده" : "پیش‌نویس";

    const itemRows = (invoice.items || []).map((item, index) => {
      const productName = item.variant?.product?.name || item.productName || "کالا";
      const variantName = item.variant?.title || item.variantName || "";
      const qty = BigInt(item.quantity || 0);
      const landed = item.landedTotalCost == null ? null : BigInt(item.landedTotalCost);
      const average = landed !== null && qty > 0n ? landed / qty : null;
      const remainder = landed !== null && qty > 0n ? landed % qty : null;
      return `
        <tr>
          <td>${index + 1}</td>
          <td>${safe(productName)} ${safe(variantName)}</td>
          <td>${money(item.quantity)}</td>
          <td>${money(item.unitCost)} تومان</td>
          <td>${money(item.lineTotal)} تومان</td>
          <td>${item.landedDiscountAmount == null ? "—" : money(item.landedDiscountAmount) + " تومان"}</td>
          <td>${item.landedShippingAmount == null ? "—" : money(item.landedShippingAmount) + " تومان"}</td>
          <td>${landed === null ? "—" : money(landed.toString()) + " تومان"}</td>
          <td>${average === null ? "—" : money(average.toString()) + " تومان" + (remainder ? `<small>؛ باقی‌مانده تقسیم: ${remainder}</small>` : "")}</td>
          <td>${item.warrantyEnabled ? `${money(item.warrantyMonths || 0)} ماه` : "فاقد ضمانت"}</td>
        </tr>`;
    }).join("");

    if (!editing) {
      supplierInvoiceDetailPanel.innerHTML = `
        <div class="radin-supplier-head">
          <div>
            <h3>فاکتور ${safe(invoice.invoiceNumber || invoice.id)}</h3>
            <p>تأمین‌کننده: ${safe(invoice.supplier?.name || "—")}</p>
            <p>وضعیت: ${statusLabel}</p>
          </div>
          <button class="btn" id="supplierPrintInvoice">چاپ فاکتور</button>
        <thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت خام واحد</th><th>جمع خام</th><th>تخفیف تخصیصی</th><th>حمل تخصیصی</th><th>بهای تمام‌شده کل</th><th>میانگین بهای واقعی واحد</th><th>ضمانت</th></tr></thead>
        <div class="radin-supplier-summary">
          <div><small>جمع اقلام</small><strong>${money(invoice.subtotal)} تومان</strong></div>
          <div><small>تخفیف</small><strong>${money(invoice.discountAmount)} تومان</strong></div>
          <div><small>هزینه حمل</small><strong>${money(invoice.shippingAmount)} تومان</strong></div>
          <div><small>مبلغ نهایی</small><strong>${money(invoice.totalAmount)} تومان</strong></div>
        </div>
        <div class="radin-supplier-table-wrap"><table>
          <thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead>
          <tbody>${itemRows || "<tr><td colspan='10'>بدون کالا</td></tr>"}</tbody>
        </table></div>
        <p>${safe(invoice.note || "")}</p>
        ${invoice.status === "DRAFT" && canManageSupplierDocs
          ? `<div class="radin-supplier-actions">
              <button class="btn alt" data-edit-supplier-invoice="${safe(invoice.id)}">ویرایش پیش‌نویس</button>
              ${isOwner ? `<button class="btn danger" data-void-supplier-invoice="${safe(invoice.id)}">ابطال پیش‌نویس</button>` : ""}
            </div>`
          : "<p class='radin-supplier-hint'>این فاکتور فقط در سطح دسترسی مجاز قابل ویرایش است.</p>"}
      `;

      supplierInvoiceDetailPanel.querySelector("#supplierPrintInvoice")
        .addEventListener("click", () => {
          const printWindow = window.open("", "_blank");
          if (!printWindow) return alert("مرورگر اجازه بازشدن پنجره چاپ را نداد.");

          printWindow.document.write(`
            <!doctype html><html lang="fa" dir="rtl">
            <head><meta charset="utf-8"><title>فاکتور خرید رادین</title>
            <style>
              body{font-family:Tahoma,Arial;padding:25px;color:#222}
              h2{text-align:center}table{width:100%;border-collapse:collapse;margin-top:20px}
              <thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت خام واحد</th><th>جمع خام</th><th>تخفیف تخصیصی</th><th>حمل تخصیصی</th><th>بهای تمام‌شده کل</th><th>میانگین بهای واقعی واحد</th><th>ضمانت</th></tr></thead>
              .summary{margin-top:20px;line-height:2}
              @media print{button{display:none}}
            </style></head><body>
            <h2>رادین | فاکتور خرید</h2>
            <p>شماره فاکتور: ${safe(invoice.invoiceNumber || invoice.id)}</p>
            <p>تأمین‌کننده: ${safe(invoice.supplier?.name || "—")}</p>
            <p>وضعیت: ${statusLabel}</p>
            <table><thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت خام واحد</th><th>جمع خام</th><th>تخفیف تخصیصی</th><th>حمل تخصیصی</th><th>بهای تمام‌شده کل</th><th>میانگین بهای واقعی واحد</th><th>ضمانت</th></tr></thead>
            <tbody>${itemRows}</tbody></table>
            <div class="summary">
              جمع اقلام: ${money(invoice.subtotal)} تومان<br>
              تخفیف: ${money(invoice.discountAmount)} تومان<br>
              حمل: ${money(invoice.shippingAmount)} تومان<br>
              <strong>مبلغ نهایی: ${money(invoice.totalAmount)} تومان</strong>
            </div>
            <p>${safe(invoice.note || "")}</p>
            <script>window.onload=()=>window.print();<\/script>
            </body></html>`);
          printWindow.document.close();
        });
      return;
    }

    if (invoice.status !== "DRAFT") {
      return alert("فقط پیش‌نویس قابل ویرایش است.");
    }

    await loadRadinVariants();
    const availableOptions = [...variantSelect.options]
      .filter(option => option.value)
      .map(option => `<option value="${safe(option.value)}">${safe(option.textContent)}</option>`)
      .join("");

    let editableItems = (invoice.items || []).map(item => ({
      variantId: item.variantId,
      quantity: Number(item.quantity),
      unitCost: String(item.unitCost)
    }));

    supplierInvoiceDetailPanel.innerHTML = `
      <h3>ویرایش پیش‌نویس فاکتور</h3>
      <form id="supplierInvoiceEditForm" class="radin-supplier-form">
        <label>شماره فاکتور</label>
        <input name="invoiceNumber" value="${safe(invoice.invoiceNumber || "")}">
        <label>تاریخ فاکتور</label>
        <input name="invoiceDate" type="date" value="${safe(String(invoice.invoiceDate || "").slice(0,10))}">
        <label>تخفیف (تومان)</label>
        <input name="discountAmount" inputmode="numeric" value="${safe(invoice.discountAmount || "0")}">
        <label>هزینه حمل (تومان)</label>
        <input name="shippingAmount" inputmode="numeric" value="${safe(invoice.shippingAmount || "0")}">
        <label>توضیحات</label>
        <textarea name="note">${safe(invoice.note || "")}</textarea>
        <h4>اقلام فاکتور</h4>
        <div id="supplierEditInvoiceItems"></div>
        <button type="button" class="btn alt" id="supplierEditAddItem">افزودن ردیف</button>
        <button class="btn" type="submit">ذخیره تغییرات پیش‌نویس</button>
      </form>`;

    const editForm = supplierInvoiceDetailPanel.querySelector("#supplierInvoiceEditForm");
    const editItemsBox = editForm.querySelector("#supplierEditInvoiceItems");

    function renderEditItems() {
      editItemsBox.innerHTML = editableItems.map((item, index) => `
        <div class="radin-edit-invoice-row" data-edit-row="${index}">
          <select data-edit-variant>${availableOptions}</select>
          <input data-edit-quantity type="number" min="1" step="1"
            value="${safe(item.quantity)}" placeholder="تعداد">
          <input data-edit-cost inputmode="numeric"
            value="${safe(item.unitCost)}" placeholder="قیمت واحد">
          <button type="button" class="btn alt" data-edit-remove="${index}">حذف ردیف</button>
        </div>`).join("");

      [...editItemsBox.querySelectorAll("[data-edit-row]")].forEach((row, index) => {
        row.querySelector("[data-edit-variant]").value = editableItems[index].variantId;
      });
    }

    renderEditItems();

    editForm.querySelector("#supplierEditAddItem").addEventListener("click", () => {
      editableItems.push({variantId:"", quantity:1, unitCost:""});
      renderEditItems();
    });

    editItemsBox.addEventListener("click", event => {
      const remove = event.target.closest("[data-edit-remove]");
      if (!remove) return;
      editableItems.splice(Number(remove.dataset.editRemove), 1);
      renderEditItems();
    });

    editForm.addEventListener("submit", async event => {
      event.preventDefault();

      const items = [...editItemsBox.querySelectorAll("[data-edit-row]")].map(row => ({
        variantId: row.querySelector("[data-edit-variant]").value,
        quantity: Number(row.querySelector("[data-edit-quantity]").value),
        unitCost: String(row.querySelector("[data-edit-cost]").value).replace(/[,\s٬]/g, "")
      }));

      if (!items.length || items.some(item =>
        !item.variantId ||
        !Number.isSafeInteger(item.quantity) || item.quantity <= 0 ||
        !/^\d{1,18}$/.test(item.unitCost)
      )) return alert("اطلاعات اقلام فاکتور را کامل و صحیح وارد کن.");

      const values = Object.fromEntries(new FormData(editForm).entries());
      const discountAmount = String(values.discountAmount || "0").replace(/[,\s٬]/g, "");
      const shippingAmount = String(values.shippingAmount || "0").replace(/[,\s٬]/g, "");

      if (!/^\d{1,18}$/.test(discountAmount) ||
          !/^\d{1,18}$/.test(shippingAmount)) {
        return alert("مبلغ تخفیف یا حمل معتبر نیست.");
      }

      try {
        await request(`/admin/supplier-invoices/${encodeURIComponent(invoice.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            invoiceNumber: values.invoiceNumber || null,
            invoiceDate: values.invoiceDate || null,
            note: values.note || null,
            discountAmount,
            shippingAmount,
            items
          })
        });

        alert("پیش‌نویس فاکتور به‌روزرسانی شد؛ موجودی تغییر نکرده است.");
        await loadInvoices();
        const refreshed = await request(
          `/admin/supplier-invoices/${encodeURIComponent(invoice.id)}`
        );
        supplierInvoiceDetailPanel.innerHTML =
          `<h3>پیش‌نویس ذخیره شد: ${safe(refreshed.invoiceNumber || refreshed.id)}</h3>
           <p>برای مشاهده جزئیات، دوباره روی دکمه مشاهده بزن.</p>`;
      } catch (error) {
        alert(error.message || "ذخیره ویرایش انجام نشد.");
      }
    });

  } catch (error) {
    alert(error.message || "دریافت اطلاعات فاکتور انجام نشد.");
  }
});


invoiceList.addEventListener("click", async event => {
    const button = event.target.closest("[data-post-invoice]");
    if (!button) return;
    if (!confirm("فاکتور قطعی شود و تعداد کالاهای آن به موجودی انبار اضافه شود؟")) return;

    button.disabled = true;
    try {
      await request(`/admin/supplier-invoices/${encodeURIComponent(button.dataset.postInvoice)}/post`, {
        method: "POST",
        body: JSON.stringify({})
      });
      alert("فاکتور قطعی شد و ورود کالا ثبت شد.");
      await loadInvoices();
    } catch (error) {
      alert(error.message || "قطعی‌کردن فاکتور انجام نشد.");
      button.disabled = false;
    }
  });

  supplierInvoiceDetailPanel.addEventListener("click", async event => {
  const button = event.target.closest("[data-void-supplier-invoice]");
  if (!button) return;

  const invoiceId = button.dataset.voidSupplierInvoice;
  if (!confirm("این پیش‌نویس باطل شود؟ موجودی و دفتر مالی تغییری نخواهند کرد.")) return;

  button.disabled = true;
  try {
    await request(`/admin/supplier-invoices/${encodeURIComponent(invoiceId)}/void`, {
      method: "POST",
      body: JSON.stringify({})
    });

    alert("پیش‌نویس فاکتور با موفقیت باطل شد.");
    supplierInvoiceDetailPanel.innerHTML = "";
    await loadInvoices();
  } catch (error) {
    alert(error.message || "ابطال پیش‌نویس انجام نشد.");
    button.disabled = false;
  }
});

let activeSupplierStatementId = null;
let supplierStatementPage = 1;
const supplierStatementPageSize = 50;

statementPanel.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-supplier-statement-page]");
  if (!pageButton || pageButton.disabled || !activeSupplierStatementId) return;
  const supplierButton = Array.from(
    supplierList.querySelectorAll("[data-supplier-statement]")
  ).find(item => item.dataset.supplierStatement === activeSupplierStatementId);
  if (!supplierButton) return;
  supplierButton.dataset.statementPage = pageButton.dataset.supplierStatementPage;
  supplierButton.click();
});

supplierList.addEventListener("click", async event => {
    const button = event.target.closest("[data-supplier-statement]");
    if (!button) return;

    try {
      activeSupplierStatementId = button.dataset.supplierStatement;
      supplierStatementPage = Math.max(1, Number(button.dataset.statementPage || 1));
      const data = await request(
        `/admin/suppliers/${encodeURIComponent(activeSupplierStatementId)}/statement?page=${supplierStatementPage}&pageSize=${supplierStatementPageSize}`
      );
      const balance = data.balance || {};
      const payableNow = BigInt(balance.availableBalance || "0");
      const debtBalance = BigInt(balance.balance || "0");
      const supplierCredit = debtBalance < 0n ? -debtBalance : 0n;

      const invoices = data.invoices || [];
      const pagination = data.pagination || {};
      supplierStatementPage = Number(pagination.page || supplierStatementPage);
      button.dataset.statementPage = String(supplierStatementPage);
      const totalPages = Math.max(1, Number(pagination.totalPages || 1));
      const paymentMethodLabels = {
        CASH: "نقدی",
        BANK_TRANSFER: "انتقال بانکی",
        CARD_TO_CARD: "کارت‌به‌کارت",
        CHEQUE: "چک"
      };
      const paymentStatusLabels = {
        CONFIRMED: "قطعی",
        PENDING: "در انتظار",
        VOIDED: "باطل‌شده"
      };

      statementPanel.innerHTML = `
        <h3>صورت‌حساب: ${safe(data.supplier?.name || "تأمین‌کننده")}</h3>
        <div class="radin-supplier-summary">
          <div><small>جمع فاکتورهای قطعی</small><strong>${money(balance.invoiceTotal)} تومان</strong></div>
          <div><small>پرداخت قطعی</small><strong>${money(balance.paidTotal)} تومان</strong></div>
          <div><small>کسر بابت برگشت خرید</small><strong>${money(balance.returnTotal)} تومان</strong></div>
          <div><small>پرداخت در انتظار</small><strong>${money(balance.pendingTotal)} تومان</strong></div>
          <div><small>مانده بدهی</small><strong>${money(debtBalance > 0n ? debtBalance : 0n)} تومان</strong></div>
          <div><small>قابل پرداخت فعلی</small><strong>${money(payableNow > 0n ? payableNow : 0n)} تومان</strong></div>
          <div><small>بستانکاری تأمین‌کننده</small><strong>${money(supplierCredit)} تومان</strong></div>
        </div>
        <div class="radin-supplier-table-wrap"><table>
          <thead><tr><th>فاکتور</th><th>وضعیت</th><th>مبلغ</th><th>برگشت خرید</th><th>پرداخت‌ها</th></tr></thead>
          <tbody>${invoices.map(inv => `
            <tr>
              <td>${safe(inv.invoiceNumber || inv.id)}</td>
              <td>${inv.status === "POSTED" ? "قطعی" : inv.status === "VOIDED" ? "باطل" : "پیش‌نویس"}</td>
              <td>${money(inv.totalAmount)} تومان</td>
              <td>${(inv.returns || []).map(r =>
                `${safe(r.returnNumber || r.id)} - ${money(r.totalAmount)} تومان${r.reason ? " - " + safe(r.reason) : ""}`
              ).join("<br>") || "—"}</td>
              <td>${(inv.payments || []).map(p =>
                `${money(p.amount)} تومان - ${safe(paymentMethodLabels[p.method] || p.method)} - ${safe(paymentStatusLabels[p.status] || p.status)}`
              ).join("<br>") || "—"}</td>
            </tr>`).join("")}
          </tbody>
        </table></div>
        <div class="radin-supplier-pagination" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:12px">
          <span>صفحه ${supplierStatementPage} از ${totalPages} · مجموع ${Number(pagination.totalCount || 0)} فاکتور</span>
          <div style="display:flex;gap:8px">
            <button class="btn alt" type="button" data-supplier-statement-page="${supplierStatementPage - 1}" ${!pagination.hasPrevious ? "disabled" : ""}>قبلی</button>
            <button class="btn alt" type="button" data-supplier-statement-page="${supplierStatementPage + 1}" ${!pagination.hasNext ? "disabled" : ""}>بعدی</button>
          </div>
        </div>
        <form id="supplierPaymentForm" class="radin-supplier-form" ${isOwner?"":"hidden"}>
          <h4>ثبت پرداخت تأمین‌کننده</h4>
          <select name="invoiceId" required>
            <option value="">انتخاب فاکتور قطعی</option>
            ${invoices.filter(i => i.status === "POSTED").map(i =>
              `<option value="${safe(i.id)}">${safe(i.invoiceNumber || i.id)} - ${money(i.totalAmount)} تومان</option>`
            ).join("")}
          </select>
          <select name="method" required>
            <option value="CASH">نقدی</option>
            <option value="BANK_TRANSFER">انتقال بانکی</option>
            <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
            <option value="CHEQUE">چک پرداختی</option>
          </select>
          <input name="amount" inputmode="numeric" placeholder="مبلغ پرداخت (تومان)" required>
          <input name="reference" placeholder="شماره پیگیری یا مرجع">
          <textarea name="note" placeholder="توضیحات پرداخت"></textarea>
          <button class="btn" type="submit">ثبت پرداخت</button>
        </form>
        <p class="radin-supplier-hint">پرداخت چکی تا زمان وصول، از موجودی صندوق و بانک کسر نمی‌شود.</p>
      `;

      const paymentForm = statementPanel.querySelector("#supplierPaymentForm");
      paymentForm.addEventListener("submit", async ev => {
        ev.preventDefault();
        const values = Object.fromEntries(new FormData(paymentForm).entries());
        const amount = String(values.amount).replace(/[,\s٬]/g, "");
        if (!/^\d{1,18}$/.test(amount) || BigInt(amount) <= 0n) {
          return alert("مبلغ پرداخت معتبر نیست.");
        }
        try {
          await request(`/admin/supplier-invoices/${encodeURIComponent(values.invoiceId)}/payments`, {
            method: "POST",
            body: JSON.stringify({
              method: values.method,
              amount,
              reference: values.reference || null,
              note: values.note || null
            })
          });
          alert(values.method === "CHEQUE"
            ? "چک پرداختی ثبت شد و تا زمان وصول، در انتظار باقی می‌ماند."
            : "پرداخت ثبت و به دفتر صندوق و بانک متصل شد.");
          await loadInvoices();
          button.click();
        } catch (error) {
          alert(error.message || "ثبت پرداخت انجام نشد.");
        }
      });
    } catch (error) {
      alert(error.message || "دریافت صورت‌حساب انجام نشد.");
    }
  });


// SUPPLIER PAYABLE CHEQUES
const chequePanel = root.querySelector("#supplierPayableChequesPanel");
const chequeList = root.querySelector("#supplierPayableChequeList");
const chequeFilter = root.querySelector("#supplierChequeStatusFilter");

const chequeLabels = {
  REGISTERED: "ثبت‌شده",
  PRESENTED: "ارائه‌شده به بانک",
  CLEARED: "وصول‌شده",
  BOUNCED: "برگشت‌خورده",
  CANCELLED: "باطل‌شده"
};

function chequeDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("fa-IR");
}

let supplierPayableChequePage = 1;
const supplierPayableChequePageSize = 50;
async function loadSupplierPayableCheques() {
  const status = chequeFilter.value;
  const params = new URLSearchParams({page:String(supplierPayableChequePage),pageSize:String(supplierPayableChequePageSize)});
  if (status) params.set("status", status);
  const url = "/admin/supplier-payment-cheques?" + params.toString();
  chequeList.textContent = "در حال دریافت...";
  const data = await request(url);
  const items = data.items || [];
  const pagination = data.pagination || {page:supplierPayableChequePage,totalCount:items.length,totalPages:1,hasPrevious:false,hasNext:false};

  if (!items.length) {
    chequeList.innerHTML = "<p>چکی برای نمایش وجود ندارد.</p>";
    return;
  }

  chequeList.innerHTML = `
    <div class="radin-supplier-table-wrap"><table>
      <thead><tr>
        <th>تأمین‌کننده / فاکتور</th><th>مبلغ</th>
        <th>شماره و بانک</th><th>سررسید</th><th>وضعیت</th><th>عملیات</th>
      </tr></thead>
      <tbody>
      ${items.map(item => {
        let actions = "";
        if (isOwner && (!item.chequeNumber || !item.chequeStatus)) {
          actions = `
            <form data-cheque-register="${safe(item.id)}" class="radin-supplier-form">
              <input name="chequeNumber" placeholder="شماره چک *" required maxlength="64">
              <input name="bankName" placeholder="نام بانک *" required maxlength="120">
              <input name="issuerName" placeholder="نام صادرکننده">
              <label>تاریخ سررسید</label>
              <input name="dueDate" type="date" required>
              <button class="btn" type="submit">ثبت مشخصات</button>
            </form>`;
        } else if (isOwner) {
          const next = {
            REGISTERED: ["PRESENTED", "CANCELLED"],
            PRESENTED: ["CLEARED", "BOUNCED", "CANCELLED"],
            BOUNCED: ["PRESENTED", "CANCELLED"],
            CLEARED: [],
            CANCELLED: []
          }[item.chequeStatus] || [];
          actions = next.map(status => `
            <button type="button" class="btn alt"
              data-cheque-id="${safe(item.id)}" data-cheque-next="${status}">
              ${{PRESENTED:"ارائه به بانک",CLEARED:"ثبت وصول",BOUNCED:"ثبت برگشت",CANCELLED:"ابطال"}[status]}
            </button>`).join(" ");
        } else {
          actions = "<small>مشاهده فقط؛ تغییر مشخصات و وضعیت چک در اختیار مدیر اصلی است.</small>";
        }

        const history = (item.history || []).map(h =>
          `<p>${safe(chequeLabels[h.toStatus] || h.toStatus)} — ${safe(chequeDate(h.createdAt))} ${safe(h.note || "")}</p>`
        ).join("");

        return `<tr>
          <td>${safe(item.supplierName || "—")}<br><small>${safe(item.invoiceNumber || item.invoiceId || "")}</small></td>
          <td>${money(item.amount)} تومان</td>
          <td>${safe(item.chequeNumber || "ثبت‌نشده")}<br>${safe(item.bankName || "")}<br>${safe(item.issuerName || "")}</td>
          <td>${chequeDate(item.dueDate)}</td>
          <td>${safe(chequeLabels[item.chequeStatus] || "ثبت مشخصات نشده")}</td>
          <td>${actions}
            ${history ? `<details><summary>تاریخچه</summary>${history}</details>` : ""}
          </td>
        </tr>`;
      }).join("")}
      </tbody>
    </table></div>`;
  chequeList.insertAdjacentHTML("beforeend", '<div class="radin-cash-pagination"><button class="btn alt" data-supplier-cheque-prev ' + (pagination.hasPrevious ? "" : "disabled") + '>قبلی</button><span>صفحه ' + pagination.page + ' از ' + pagination.totalPages + ' · ' + pagination.totalCount + ' چک</span><button class="btn alt" data-supplier-cheque-next ' + (pagination.hasNext ? "" : "disabled") + '>بعدی</button></div>');
  chequeList.querySelector("[data-supplier-cheque-prev]")?.addEventListener("click", () => { if (pagination.hasPrevious) { supplierPayableChequePage--; loadSupplierPayableCheques().catch(e => chequeList.textContent = e.message); } });
  chequeList.querySelector("[data-supplier-cheque-next]")?.addEventListener("click", () => { if (pagination.hasNext) { supplierPayableChequePage++; loadSupplierPayableCheques().catch(e => chequeList.textContent = e.message); } });
}

chequePanel.addEventListener("submit", async event => {
  const form = event.target.closest("[data-cheque-register]");
  if (!form) return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form).entries());
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    await request(`/admin/supplier-payments/${encodeURIComponent(form.dataset.chequeRegister)}/cheque`, {
      method: "PATCH",
      body: JSON.stringify(values)
    });
    alert("مشخصات چک ثبت شد.");
    await loadSupplierPayableCheques();
  } catch (error) {
    alert(error.message || "ثبت چک ناموفق بود.");
    button.disabled = false;
  }
});

chequePanel.addEventListener("click", async event => {
  const button = event.target.closest("[data-cheque-next]");
  if (!button) return;
  const status = button.dataset.chequeNext;
  const warning = status === "CLEARED"
    ? "آیا چک واقعاً وصول شده؟ خروج وجه در دفتر بانک ثبت خواهد شد."
    : `وضعیت چک به «${chequeLabels[status]}» تغییر کند؟`;
  if (!confirm(warning)) return;

  let note = "";
  if (status === "BOUNCED" || status === "CANCELLED")
    note = prompt("علت یا توضیح (اختیاری):") || "";

  button.disabled = true;
  try {
    await request(`/admin/supplier-payments/${encodeURIComponent(button.dataset.chequeId)}/cheque-status`, {
      method: "PATCH",
      body: JSON.stringify({status, note})
    });
    alert("وضعیت چک ثبت شد.");
    await loadSupplierPayableCheques();
  } catch (error) {
    alert(error.message || "تغییر وضعیت ناموفق بود.");
    button.disabled = false;
  }
});

chequeFilter.addEventListener("change", () => {
  supplierPayableChequePage = 1;
  loadSupplierPayableCheques().catch(e => chequeList.textContent = e.message);
});
root.querySelector("#supplierChequesRefresh").addEventListener("click", () =>
  loadSupplierPayableCheques().catch(e => alert(e.message))
);


// ===== RADIN SUPPLIER RETURNS UI =====
const returnPanel = root.querySelector("#supplierReturnsPanel");
const returnForm = root.querySelector("#supplierReturnForm");
const returnInvoiceSelect = root.querySelector("#supplierReturnInvoice");
const returnItemsBox = root.querySelector("#supplierReturnItemsBox");
const returnTotalBox = root.querySelector("#supplierReturnTotal");
const returnListBox = root.querySelector("#supplierReturnList");
const returnDetailBox = root.querySelector("#supplierReturnDetail");
const returnFilter = root.querySelector("#supplierReturnStatusFilter");
const returnCancelEdit = root.querySelector("#supplierReturnCancelEdit");
let returnCurrentInvoice = null;
let returnEditingId = null;
let returnListPage = 1;
const returnListPageSize = 50;
let returnListTotal = 0;

const returnStatusText = {
  DRAFT: "پیش‌نویس",
  POSTED: "ثبت نهایی‌شده",
  VOIDED: "باطل‌شده"
};

function returnDateText(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

async function loadReturnInvoices() {
  const rows = await request("/admin/supplier-invoices?picker=true");
  returnInvoiceSelect.innerHTML =
    '<option value="">انتخاب فاکتور خرید قطعی</option>' +
    rows.map(x =>
      `<option value="${safe(x.id)}">${safe(x.invoiceNumber || x.id)} | ${safe(x.supplier?.name || "تأمین‌کننده")}</option>`
    ).join("");
}

async function loadSupplierReturns(page = returnListPage) {
  const status = returnFilter.value;
  const params = new URLSearchParams({ page: String(page), pageSize: String(returnListPageSize) });
  if (status) params.set("status", status);
  const data = await request("/admin/supplier-returns?" + params.toString());
  const rows = Array.isArray(data) ? data : (data.items || data.returns || []);
  const pagination = data.pagination || {};
  returnListPage = Number(pagination.page || page);
  returnListTotal = Number(pagination.total || 0);
  const totalPages = Math.max(1, Number(pagination.totalPages || 1));

  returnListBox.innerHTML = (rows.length ? `
    <div class="radin-supplier-table-wrap"><table>
      <thead><tr><th>شماره</th><th>تأمین‌کننده</th><th>فاکتور</th><th>مبلغ</th><th>وضعیت</th><th>عملیات</th></tr></thead>
      <tbody>${rows.map(x => `
        <tr>
          <td>${safe(x.returnNumber || x.id)}</td>
          <td>${safe(x.supplier?.name || "—")}</td>
          <td>${safe(x.invoice?.invoiceNumber || "—")}</td>
          <td>${money(x.totalAmount)} تومان</td>
          <td>${safe(returnStatusText[x.status] || x.status)}</td>
          <td>
            <button class="btn alt" data-return-view="${safe(x.id)}" type="button">جزئیات</button>
            ${x.status === "DRAFT" ? `
              ${canManageSupplierDocs ? `<button class="btn alt" data-return-edit="${safe(x.id)}" type="button">ویرایش</button>` : ""}
              ${canManageSupplierDocs ? `<button class="btn" data-return-post="${safe(x.id)}" type="button">ثبت نهایی</button>` : ""}
              ${isOwner ? `<button class="btn alt" data-return-void="${safe(x.id)}" type="button">ابطال</button>` : ""}
            ` : ""}
          </td>
        </tr>`).join("")}</tbody>
    </table></div>` : "<p>سندی برای نمایش وجود ندارد.</p>") + `
    <div class="radin-supplier-pagination" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:12px">
      <span>صفحه ${returnListPage} از ${totalPages} · مجموع ${returnListTotal} سند</span>
      <div style="display:flex;gap:8px">
        <button class="btn alt" type="button" data-return-page="${returnListPage - 1}" ${returnListPage <= 1 ? "disabled" : ""}>قبلی</button>
        <button class="btn alt" type="button" data-return-page="${returnListPage + 1}" ${returnListPage >= totalPages ? "disabled" : ""}>بعدی</button>
      </div>
    </div>`;
}

async function renderReturnInvoice(invoiceId, existingItems = []) {
  if (!invoiceId) {
    returnCurrentInvoice = null;
    returnItemsBox.textContent = "ابتدا فاکتور را انتخاب کن.";
    returnTotalBox.textContent = "جمع مبلغ برگشت: ۰ تومان";
    return;
  }

  const invoice = await request(`/admin/supplier-invoices/${encodeURIComponent(invoiceId)}`);
  if (invoice.status !== "POSTED") throw new Error("فقط فاکتور قطعی قابل برگشت است.");
  returnCurrentInvoice = invoice;

  const summary = await request("/admin/supplier-returns?summaryOnly=true");
  const returned = new Map(
    (summary.returnedQuantities || []).map(item => [
      item.supplierInvoiceItemId,
      Number(item.quantity || 0)
    ])
  );

  const editing = new Map(existingItems.map(x => [x.supplierInvoiceItemId, Number(x.quantity || 0)]));
  const items = invoice.items || [];

  root.querySelector("#supplierReturnInvoiceInfo").innerHTML =
    `<strong>تأمین‌کننده:</strong> ${safe(invoice.supplier?.name || "—")}<br>
     <strong>فاکتور:</strong> ${safe(invoice.invoiceNumber || invoice.id)}`;

  returnItemsBox.innerHTML = items.length ? `
    <div class="radin-supplier-table-wrap"><table>
      <thead><tr><th>کالا</th><th>خرید</th><th>برگشت قبلی</th><th>مانده</th><th>تعداد جدید</th><th>قیمت واحد</th></tr></thead>
      <tbody>${items.map(item => {
        const name = item.variant?.product?.name || item.variant?.title ||
          item.variant?.name || item.variant?.radinCode || "کالا";
        const bought = Number(item.quantity || 0);
        const old = returned.get(item.id) || 0;
        const current = editing.get(item.id) || 0;
        const remaining = Math.max(0, bought - old);
        return `<tr data-return-row="${safe(item.id)}">
          <td>${safe(name)}</td>
          <td>${money(bought)}</td><td>${money(old)}</td><td>${money(remaining)}</td>
          <td><input data-return-qty type="number" min="0" max="${remaining + current}"
            step="1" value="${current}" style="max-width:85px" ${remaining + current <= 0 ? "disabled" : ""}></td>
          <td data-return-cost="${safe(item.unitCost)}">${money(item.unitCost)} تومان</td>
        </tr>`;
      }).join("")}</tbody>
    </table></div>` : "<p>این فاکتور قلمی ندارد.</p>";

  updateReturnTotal();
}

function updateReturnTotal() {
  let total = 0n;
  returnItemsBox.querySelectorAll("[data-return-row]").forEach(row => {
    const qty = Math.max(0, Number(row.querySelector("[data-return-qty]")?.value || 0));
    const cost = BigInt(row.querySelector("[data-return-cost]")?.dataset.returnCost || "0");
    if (Number.isSafeInteger(qty)) total += cost * BigInt(qty);
  });
  returnTotalBox.textContent = `جمع مبلغ برگشت: ${money(total.toString())} تومان`;
}

function collectReturnItems() {
  const items = [];
  returnItemsBox.querySelectorAll("[data-return-row]").forEach(row => {
    const quantity = Number(row.querySelector("[data-return-qty]")?.value || 0);
    if (quantity > 0) items.push({ supplierInvoiceItemId: row.dataset.returnRow, quantity });
  });
  return items;
}

function resetReturnForm() {
  returnEditingId = null;
  returnCurrentInvoice = null;
  returnForm.reset();
  returnInvoiceSelect.disabled = false;
  returnItemsBox.textContent = "ابتدا فاکتور را انتخاب کن.";
  returnTotalBox.textContent = "جمع مبلغ برگشت: ۰ تومان";
  root.querySelector("#supplierReturnFormTitle").textContent = "ثبت برگشت جدید";
  root.querySelector("#supplierReturnSave").textContent = "ذخیره پیش‌نویس";
  returnCancelEdit.hidden = true;
}

returnInvoiceSelect.addEventListener("change", async () => {
  try { await renderReturnInvoice(returnInvoiceSelect.value); }
  catch (e) { alert(e.message || "دریافت فاکتور ناموفق بود."); }
});

returnItemsBox.addEventListener("input", e => {
  if (e.target.matches("[data-return-qty]")) updateReturnTotal();
});

returnForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (!returnCurrentInvoice) return alert("فاکتور خرید را انتخاب کن.");

  const items = collectReturnItems();
  if (!items.length) return alert("تعداد برگشتی حداقل یک قلم را وارد کن.");

  const values = Object.fromEntries(new FormData(returnForm).entries());
  const body = {
    returnNumber: values.returnNumber || null,
    returnDate: values.returnDate || null,
    reason: (values.reason || "").trim(),
    note: values.note || null,
    items
  };
  if (body.reason.length < 2) return alert("علت برگشت را وارد کن.");

  const button = root.querySelector("#supplierReturnSave");
  button.disabled = true;
  try {
    if (returnEditingId) {
      await request(`/admin/supplier-returns/${encodeURIComponent(returnEditingId)}`, {
        method: "PATCH", body: JSON.stringify(body)
      });
      alert("پیش‌نویس ویرایش شد.");
    } else {
      await request("/admin/supplier-returns", {
        method: "POST",
        body: JSON.stringify({ ...body, invoiceId: returnCurrentInvoice.id })
      });
      alert("پیش‌نویس ذخیره شد؛ موجودی هنوز تغییر نکرده است.");
    }
    resetReturnForm();
    await loadSupplierReturns();
  } catch (error) {
    alert(error.message || "ذخیره برگشت انجام نشد.");
  } finally { button.disabled = false; }
});

returnCancelEdit.addEventListener("click", resetReturnForm);

async function editSupplierReturn(id) {
  const doc = await request(`/admin/supplier-returns/${encodeURIComponent(id)}`);
  if (doc.status !== "DRAFT") throw new Error("فقط پیش‌نویس قابل ویرایش است.");

  returnEditingId = doc.id;
  returnInvoiceSelect.value = doc.invoiceId;
  returnInvoiceSelect.disabled = true;
  await renderReturnInvoice(doc.invoiceId, doc.items || []);

  returnForm.elements.returnNumber.value = doc.returnNumber || "";
  returnForm.elements.returnDate.value = returnDateText(doc.returnDate);
  returnForm.elements.reason.value = doc.reason || "";
  returnForm.elements.note.value = doc.note || "";
  root.querySelector("#supplierReturnFormTitle").textContent = "ویرایش پیش‌نویس برگشت";
  root.querySelector("#supplierReturnSave").textContent = "ذخیره تغییرات";
  returnCancelEdit.hidden = false;
  returnPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showReturnDetail(doc) {
  const rows = (doc.items || []).map((item, i) => `
    <tr><td>${i + 1}</td>
    <td>${safe(item.variant?.product?.name || item.variant?.title || item.variant?.name || "کالا")}</td>
    <td>${money(item.quantity)}</td><td>${money(item.unitCost)} تومان</td>
    <td>${money(item.lineTotal)} تومان</td></tr>`).join("");

  returnDetailBox.hidden = false;
  returnDetailBox.innerHTML = `
    <h3>برگه برگشت ${safe(doc.returnNumber || doc.id)}</h3>
    <p>تأمین‌کننده: ${safe(doc.supplier?.name || "—")} | فاکتور: ${safe(doc.invoice?.invoiceNumber || "—")}</p>
    <p>تاریخ: ${safe(returnDateText(doc.returnDate))} | وضعیت: ${safe(returnStatusText[doc.status] || doc.status)}</p>
    <p>علت: ${safe(doc.reason || "—")}</p>
    <div class="radin-supplier-table-wrap"><table>
      <thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <h3>جمع مبلغ برگشت: ${money(doc.totalAmount)} تومان</h3>
    <p>${safe(doc.note || "")}</p>
    <button class="btn alt" type="button" data-return-print>چاپ برگه</button>`;
}

returnListBox.addEventListener("click", async e => {
  const pageButton = e.target.closest("[data-return-page]");
  if (pageButton && !pageButton.disabled) {
    try {
      await loadSupplierReturns(Number(pageButton.dataset.returnPage));
    } catch (error) {
      alert(error.message || "دریافت صفحه ناموفق بود.");
    }
    return;
  }
  const view = e.target.closest("[data-return-view]");
  const edit = e.target.closest("[data-return-edit]");
  const post = e.target.closest("[data-return-post]");
  const cancel = e.target.closest("[data-return-void]");

  try {
    if (view) {
      const doc = await request(`/admin/supplier-returns/${encodeURIComponent(view.dataset.returnView)}`);
      showReturnDetail(doc);
      returnDetailBox.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (edit) {
      await editSupplierReturn(edit.dataset.returnEdit);
    } else if (post) {
      if (!confirm("برگشت قطعی شود؟ موجودی کاهش و بدهی تأمین‌کننده اصلاح می‌شود.")) return;
      post.disabled = true;
      await request(`/admin/supplier-returns/${encodeURIComponent(post.dataset.returnPost)}/post`, {
        method: "POST", body: JSON.stringify({})
      });
      alert("برگشت ثبت نهایی شد.");
      await loadSupplierReturns();
      await loadInvoices();
    } else if (cancel) {
      if (!confirm("پیش‌نویس برگشت باطل شود؟")) return;
      cancel.disabled = true;
      await request(`/admin/supplier-returns/${encodeURIComponent(cancel.dataset.returnVoid)}/void`, {
        method: "POST", body: JSON.stringify({})
      });
      alert("پیش‌نویس باطل شد.");
      await loadSupplierReturns();
    }
  } catch (error) {
    alert(error.message || "عملیات انجام نشد.");
    if (post) post.disabled = false;
    if (cancel) cancel.disabled = false;
  }
});

returnDetailBox.addEventListener("click", e => {
  if (!e.target.closest("[data-return-print]")) return;
  const w = window.open("", "_blank");
  if (!w) return alert("پنجره چاپ توسط مرورگر مسدود شده است.");
  w.document.write(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8">
    <title>برگه برگشت رادین</title>
    <style>body{font-family:Tahoma,Arial;padding:24px}table{width:100%;border-collapse:collapse}
    td,th{border:1px solid #aaa;padding:8px;text-align:right}button{display:none}</style>
    <body>${returnDetailBox.innerHTML}</body></html>`);
  w.document.close();
  w.focus();
  w.print();
});

returnFilter.addEventListener("change", () => {
  returnListPage = 1;
  loadSupplierReturns(1).catch(e => returnListBox.textContent = e.message);
});

root.querySelector("#supplierReturnsRefresh").addEventListener("click", async () => {
  try {
    await loadReturnInvoices();
    await loadSupplierReturns();
  } catch (e) { alert(e.message || "به‌روزرسانی انجام نشد."); }
});

try {
  await loadReturnInvoices();
  await loadSupplierReturns();
} catch (e) {
  returnListBox.textContent = e.message || "دریافت اطلاعات برگشت ناموفق بود.";
}
// ===== END RADIN SUPPLIER RETURNS UI =====


variantSearch.addEventListener("input", async event => {
    try { await loadRadinVariants(event.target.value.trim()); }
    catch (error) { variantSelect.innerHTML = '<option value="">خطا در دریافت کالاها</option>'; }
  });

  root.querySelector("#supplierSearch").addEventListener("input", async event => {
    try { await loadSuppliers(event.target.value.trim(), { resetPage: true }); }
    catch (error) { supplierList.textContent = error.message || "خطا در جست‌وجو"; }
  });

  root.querySelector("#supplierRefresh").addEventListener("click", async () => {
    try {
      await loadSuppliers(root.querySelector("#supplierSearch").value);
      await loadInvoices();
    } catch (error) {
      alert(error.message || "به‌روزرسانی انجام نشد.");
    }
  });

  try {
    await loadSuppliers();
    await loadRadinVariants();
    await loadInvoices();
      await loadSupplierPayableCheques();
  } catch (error) {
    supplierList.textContent = error.message || "دریافت اطلاعات انجام نشد.";
    invoiceList.textContent = "فهرست فاکتورها بارگذاری نشد.";
  }
}



// ================= RADIN CENTRAL CODE MANAGEMENT =================

async function warrantyCenterPage() {
  const root = document.getElementById("main");
  if (!root) return;

  root.innerHTML = `
    <section class="radin-suppliers">
      <div class="radin-supplier-head">
        <div>
          <h2>مرکز مدیریت ضمانت</h2>
          <p>جست‌وجو و پیگیری ضمانت دستگاه‌های فروخته‌شده</p>
        </div>
        <button class="btn alt" id="warrantyRefresh">به‌روزرسانی</button>
      </div>
      <section class="radin-supplier-card">
        <div id="warrantyAlerts">در حال محاسبه هشدارها...</div>
        <input id="warrantySearch" placeholder="نام کالا، کد رادین، سریال یا IMEI">
        <select id="warrantyFilter">
          <option value="ALL">همه ضمانت‌ها</option>
          <option value="ACTIVE">ضمانت‌های فعال</option>
          <option value="EXPIRING">پایان ضمانت تا ۳۰ روز آینده</option>
          <option value="EXPIRED">ضمانت‌های منقضی‌شده</option>
        </select>
        <div id="warrantyList">در حال دریافت اطلاعات...</div>
      </section>
      <section class="radin-supplier-card" id="warrantyHistory" style="display:none"></section>
    </section>
  `;

  const list = root.querySelector("#warrantyList");
  const alerts = root.querySelector("#warrantyAlerts");
  const search = root.querySelector("#warrantySearch");
  const filter = root.querySelector("#warrantyFilter");
  const history = root.querySelector("#warrantyHistory");
  const safe = value => typeof esc === "function"
    ? esc(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    }[ch]));
  let skip = 0;

  async function load() {
    list.textContent = "در حال دریافت ضمانت‌ها...";
    const q = new URLSearchParams({
      search: search.value.trim(),
      filter: filter.value,
      take: "50",
      skip: String(skip)
    });
    const d = await api("/admin/warranties?" + q);
    const al = d.alerts || {};
    const fa = n => Number(n || 0).toLocaleString("fa-IR");
    alerts.innerHTML = `
      <div class="radin-supplier-table-wrap"><table>
        <thead><tr><th>وضعیت هشدار</th><th>تعداد</th></tr></thead>
        <tbody>
          <tr><td>پایان ضمانت تا ۲۴ ساعت آینده</td><td>${fa(al.due1)}</td></tr>
          <tr><td>پایان ضمانت از ۲ تا ۷ روز آینده</td><td>${fa(al.due7)}</td></tr>
          <tr><td>پایان ضمانت از ۸ تا ۳۰ روز آینده</td><td>${fa(al.due30)}</td></tr>
          <tr><td>ضمانت‌های منقضی‌شده</td><td>${fa(al.expired)}</td></tr>
        </tbody>
      </table></div>`;
    const date = value => value
      ? safe(new Date(value).toLocaleDateString("fa-IR"))
      : "—";

    list.innerHTML = d.items?.length ? `
      <p>تعداد نتایج: ${Number(d.total).toLocaleString("fa-IR")}</p>
      <div class="radin-supplier-table-wrap"><table>
        <thead><tr>
          <th>کالا</th><th>کد رادین</th><th>سریال و IMEI</th>
          <th>شروع ضمانت</th><th>پایان ضمانت</th><th>وضعیت</th><th>سوابق</th>
        </tr></thead>
        <tbody>${d.items.map(x => {
          const expired = new Date(x.warrantyEndAt) < new Date();
          const days = Math.ceil((new Date(x.warrantyEndAt)-new Date())/86400000);
          const state = expired ? "منقضی‌شده" : days <= 30 ? "در آستانه پایان" : "فعال";
          const ids = [x.serialNumber,x.imei1,x.imei2].filter(Boolean);
          return `<tr>
            <td>${safe(x.productName)}<br><small>${safe(x.variantName)}</small></td>
            <td dir="ltr">${safe(x.radinUnitCode)}</td>
            <td dir="ltr">${ids.map(safe).join("<br>") || "—"}</td>
            <td>${date(x.warrantyStartAt)}</td>
            <td>${date(x.warrantyEndAt)}</td>
            <td>${state}</td>
            <td><button class="btn alt" data-warranty-history="${safe(x.id)}">تاریخچه</button></td>
          </tr>`;
        }).join("")}</tbody>
      </table></div>
      <button class="btn alt" data-warranty-page="${Math.max(0,skip-50)}" ${skip===0?"disabled":""}>قبلی</button>
      <button class="btn alt" data-warranty-page="${skip+50}" ${skip+50>=d.total?"disabled":""}>بعدی</button>
    ` : "موردی برای این جست‌وجو پیدا نشد.";
  }

  async function loadHistory(id) {
    history.style.display = "";
    history.textContent = "در حال دریافت تاریخچه...";
    const d = await api(`/admin/inventory-units/${encodeURIComponent(id)}/history?take=100`);
    const names = {
      PURCHASED:"خرید", RESERVED:"رزرو", SOLD:"فروش",
      RELEASED:"آزادسازی رزرو", CUSTOMER_RETURNED:"دریافت از مشتری",
      QUARANTINED:"قرنطینه", RESTOCKED:"بازگشت به انبار",
      WARRANTY_STARTED:"شروع ضمانت", WARRANTY_ENDED:"پایان ضمانت",
      NOTE_UPDATED:"یادداشت یا تغییر وضعیت"
    };
    history.innerHTML = `<h3>تاریخچه دستگاه</h3>` +
      (d.items?.length ? `<div class="radin-supplier-table-wrap"><table>
        <thead><tr><th>رویداد</th><th>زمان</th><th>جزئیات</th></tr></thead>
        <tbody>${d.items.map(x => `<tr>
          <td>${safe(names[x.action] || x.action)}</td>
          <td>${x.createdAt ? safe(new Date(x.createdAt).toLocaleString("fa-IR")) : "—"}</td>
          <td>${x.details ? safe(JSON.stringify(x.details)) : "—"}</td>
        </tr>`).join("")}</tbody></table></div>` : "تاریخچه‌ای ثبت نشده است.");
  }

  list.addEventListener("click", async event => {
    const h = event.target.closest("[data-warranty-history]");
    const pg = event.target.closest("[data-warranty-page]");
    try {
      if (h) await loadHistory(h.dataset.warrantyHistory);
      if (pg && !pg.disabled) {
        skip = Number(pg.dataset.warrantyPage);
        await load();
      }
    } catch (error) {
      alert(error.message || "دریافت اطلاعات ناموفق بود.");
    }
  });

  search.addEventListener("input", () => {
    skip = 0;
    load().catch(e => list.textContent = e.message || "خطا در جست‌وجو");
  });
  filter.addEventListener("change", () => {
    skip = 0;
    load().catch(e => list.textContent = e.message || "خطا در دریافت اطلاعات");
  });
  root.querySelector("#warrantyRefresh").addEventListener("click", () => {
    load().catch(e => alert(e.message || "به‌روزرسانی ناموفق بود."));
  });

  try { await load(); }
  catch (error) { list.textContent = error.message || "دریافت ضمانت‌ها ناموفق بود."; }
}

async function radinCodesPage() {
  const root = document.getElementById("main");
  if (!root) return;

  root.innerHTML = `
    <section class="radin-suppliers">
      <div class="radin-supplier-head">
        <div>
          <h2>مرکز شناسه و کدهای رادین</h2>
          <p>مدیریت شناسه داخلی و یک بارکد CODE128 برای هر تنوع کالا</p>
        </div>
        <button class="btn alt" id="radinCodesRefresh">به‌روزرسانی</button>
      </div>

      <section class="radin-supplier-card">
        <input id="radinCodesSearch" placeholder="جست‌وجوی نام کالا، تنوع، شناسه یا بارکد">
        <div id="radinCodesList" class="radin-supplier-table">در حال دریافت کالاها...</div>
      </section>

      <section class="radin-supplier-card" id="radinUnitsPanel" style="display:none">
        <h3 id="radinUnitsTitle">دستگاه‌های ثبت‌شده</h3>
        <input id="radinUnitsSearch" placeholder="جست‌وجوی کد، سریال یا IMEI">
        <div id="radinUnitsList"></div>
        <div id="radinUnitsHistory"></div>
      </section>
      <section class="radin-supplier-card">
        <h3>راهنمای کدهای رادین</h3>
        <p>شناسه RD برای شناسایی داخلی کالا استفاده می‌شود.</p>
        <p>بارکد کارخانه و SKU اصلی کالا حفظ می‌شوند و با شناسه رادین جایگزین نمی‌شوند.</p>
        <p>روی کالا فقط یک بارکد داخلی CODE128 چاپ می‌شود؛ QR کالا نداریم. QR ثابت برند فقط روی اسناد فروش و رسیدها قرار می‌گیرد و به وب‌سایت رادین می‌رود.</p>
      </section>
    </section>
  `;

  const list = root.querySelector("#radinCodesList");
  const search = root.querySelector("#radinCodesSearch");

  const safe = value => typeof esc === "function"
    ? esc(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
      }[ch]));


  const unitsPanel=root.querySelector("#radinUnitsPanel");
  const unitsList=root.querySelector("#radinUnitsList");
  const unitsHistory=root.querySelector("#radinUnitsHistory");
  const unitsSearch=root.querySelector("#radinUnitsSearch");
  let activeVariantId="";
  let activeHistoryUnitId="";
  let activeHistorySkip=0;
  let radinCodesPage=1;
  let radinCodesPagination={page:1,pageSize:50,total:0,totalPages:0,hasPreviousPage:false,hasNextPage:false};

  async function loadUnits(id,skip=0){
    activeVariantId=id;
    unitsPanel.style.display="";
    unitsHistory.innerHTML="";
    unitsList.textContent="در حال دریافت دستگاه‌ها...";
    const q=new URLSearchParams({
      take:"50",skip:String(skip),search:unitsSearch.value.trim()
    });
    const d=await api(`/admin/variants/${encodeURIComponent(id)}/inventory-units?${q}`);
    unitsPanel.querySelector("#radinUnitsTitle").textContent=
      `${d.variant?.productName||""} ${d.variant?.variantName||""} — ${d.total} دستگاه`;
    unitsList.innerHTML=d.items?.length?`
      <table><thead><tr><th>کد رادین</th><th>سریال و IMEI</th><th>وضعیت</th><th>تاریخچه</th></tr></thead>
      <tbody>${d.items.map(x=>`<tr>
      <td dir="ltr">${safe(x.radinUnitCode||"—")}</td>
      <td dir="ltr">${[x.serialNumber,x.imei1,x.imei2].filter(Boolean).map(safe).join("<br>")||"—"}</td>
      <td>${safe(x.status)}</td>
      <td><button class="btn alt" data-unit-history="${safe(x.id)}">مشاهده</button></td>
      </tr>`).join("")}</tbody></table>
      <button class="btn alt" data-units-page="${Math.max(0,skip-50)}" ${skip===0?"disabled":""}>قبلی</button>
      <button class="btn alt" data-units-page="${skip+50}" ${skip+50>=d.total?"disabled":""}>بعدی</button>
    `:"دستگاهی پیدا نشد.";
  }

  async function loadUnitHistory(id,skip=0){
    activeHistoryUnitId=id;
    activeHistorySkip=Math.max(0,Number(skip)||0);
    unitsHistory.textContent="در حال دریافت تاریخچه...";
    const d=await api(`/admin/inventory-units/${encodeURIComponent(id)}/history?take=50&skip=${activeHistorySkip}`);

    const statusNames={
      DRAFT:"پیش‌نویس",IN_STOCK:"موجود در انبار",
      RESERVED:"رزرو شده",SOLD:"فروخته‌شده",
      QUARANTINED:"قرنطینه",
      RETURNED_TO_SUPPLIER:"مرجوع به تأمین‌کننده",
      RETURN_PENDING:"در انتظار مرجوعی"
    };
    const eventNames={
      PURCHASED:"ثبت خرید",RESERVED:"رزرو برای سفارش",
      SOLD:"ثبت فروش",RELEASED:"آزادسازی رزرو",
      CUSTOMER_RETURNED:"دریافت از مشتری",
      QUARANTINED:"ورود به قرنطینه",
      RESTOCKED:"بازگشت به موجودی",
      SUPPLIER_RETURN_PENDING:"آماده‌سازی مرجوعی به تأمین‌کننده",
      RETURNED_TO_SUPPLIER:"مرجوعی به تأمین‌کننده",
      WARRANTY_STARTED:"شروع ضمانت",
      WARRANTY_ENDED:"پایان ضمانت",
      NOTE_UPDATED:"ثبت یادداشت یا تغییر وضعیت",
      RECONCILED:"تطبیق موجودی"
    };
    const actorNames={
      STAFF:"کارمند یا مدیر",SYSTEM:"سیستم",CUSTOMER:"مشتری"
    };
    const unit=d.unit||{};
    const identifiers=[
      unit.serialNumber?"سریال: "+unit.serialNumber:"",
      unit.imei1?"IMEI 1: "+unit.imei1:"",
      unit.imei2?"IMEI 2: "+unit.imei2:""
    ].filter(Boolean);

    unitsHistory.innerHTML=`
      <h3>تاریخچه دستگاه ${safe(unit.radinUnitCode||"")}</h3>
      <p>مشخصات: ${identifiers.length?identifiers.map(safe).join(" | "):"شناسه‌ای ثبت نشده است."}</p>
      <p>تعداد رویدادهای ثبت‌شده: ${Number(d.total||0).toLocaleString("fa-IR")}</p>
      ${d.items?.length?`
        <div class="radin-supplier-table-wrap"><table>
          <thead><tr>
            <th>رویداد</th><th>وضعیت قبلی</th><th>وضعیت جدید</th>
            <th>ثبت‌کننده</th><th>زمان</th><th>جزئیات</th>
          </tr></thead>
          <tbody>${d.items.map(x=>`
            <tr>
              <td>${safe(eventNames[x.action]||x.action||"نامشخص")}</td>
              <td>${safe(statusNames[x.fromStatus]||x.fromStatus||"—")}</td>
              <td>${safe(statusNames[x.toStatus]||x.toStatus||"—")}</td>
              <td>${safe(actorNames[x.actorType]||x.actorType||"نامشخص")}</td>
              <td>${x.createdAt?safe(new Date(x.createdAt).toLocaleString("fa-IR")):"—"}</td>
              <td>${x.details?`<code>${safe(JSON.stringify(x.details))}</code>`:"—"}</td>
            </tr>
          `).join("")}</tbody>
        </table></div>
      `:"<p>برای این دستگاه هنوز رویدادی ثبت نشده است.</p>"}
      ${d.total?`<div class="radin-customer-pagination">
        <button class="btn alt" data-unit-history-page="${Math.max(0,activeHistorySkip-50)}" ${activeHistorySkip===0?"disabled":""}>رویدادهای جدیدتر</button>
        <span>${activeHistorySkip+1} تا ${Math.min(activeHistorySkip+50,d.total)} از ${d.total} رویداد</span>
        <button class="btn alt" data-unit-history-page="${activeHistorySkip+50}" ${activeHistorySkip+50>=d.total?"disabled":""}>رویدادهای قدیمی‌تر</button>
      </div>`:""}
    `;
  }

  unitsSearch.addEventListener("input",()=>{
    if(activeVariantId) loadUnits(activeVariantId,0).catch(e=>unitsList.textContent=e.message);
  });
  unitsPanel.addEventListener("click",e=>{
    const h=e.target.closest("[data-unit-history]");
    const pg=e.target.closest("[data-units-page]");
    const historyPage=e.target.closest("[data-unit-history-page]");
    if(h) loadUnitHistory(h.dataset.unitHistory,0).catch(e=>unitsHistory.textContent=e.message);
    if(historyPage&&!historyPage.disabled) loadUnitHistory(activeHistoryUnitId,Number(historyPage.dataset.unitHistoryPage)).catch(e=>unitsHistory.textContent=e.message);
    if(pg&&!pg.disabled) loadUnits(activeVariantId,Number(pg.dataset.unitsPage)).catch(e=>unitsList.textContent=e.message);
  });

  async function load(searchText = search.value.trim(), page = radinCodesPage) {
    radinCodesPage=Math.max(1,Number(page)||1);
    const params=new URLSearchParams({page:String(radinCodesPage),pageSize:"50",search:String(searchText||"")});
    const data = await api("/admin/radin-codes?" + params.toString());
    const items = data.items || [];
    radinCodesPagination=data.pagination||radinCodesPagination;

    list.innerHTML = items.length ? `
      <div class="radin-supplier-table-wrap"><table>
        <thead>
          <tr>
            <th>کالا و تنوع</th>
            <th>شناسه رادین</th>
            <th>بارکد رادین</th>
            <th>بارکد کارخانه</th>
            <th>موجودی</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          ${items.map(item => `
            <tr>
              <td>${safe(item.productName)}<br><small>${safe(item.variantName)}</small></td>
              <td dir="ltr">${safe(item.radinCode || "تولید نشده")}</td>
              <td dir="ltr">${safe(item.radinBarcode || "تولید نشده")}</td>
              <td dir="ltr">${safe(item.factoryBarcode || item.factorySku || "—")}</td>
              <td>${Number(item.stockQuantity || 0).toLocaleString("fa-IR")}</td>
              <td>
                <button class="btn alt" data-show-units="${safe(item.variantId)}">دستگاه‌ها</button>
                ${item.radinCode && item.radinBarcode
                  ? `<button class="btn alt" data-copy-code="${safe(item.radinCode)}">کپی شناسه</button>`
                  : `<button class="btn" data-generate-code="${safe(item.variantId)}">تولید شناسه و بارکد</button>`}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table></div>
      <div class="radin-customer-pagination">
        <button class="btn alt" data-radin-codes-page="${radinCodesPage-1}" ${radinCodesPagination.hasPreviousPage?"":"disabled"}>قبلی</button>
        <span>${radinCodesPagination.total.toLocaleString("fa-IR")} تنوع · صفحه ${radinCodesPagination.page.toLocaleString("fa-IR")} از ${radinCodesPagination.totalPages.toLocaleString("fa-IR")}</span>
        <button class="btn alt" data-radin-codes-page="${radinCodesPage+1}" ${radinCodesPagination.hasNextPage?"":"disabled"}>بعدی</button>
      </div>
    ` : "<p>تنوع کالایی پیدا نشد.</p>";
  }

  list.addEventListener("click", async event => {
    const generate = event.target.closest("[data-generate-code]");
    const copy = event.target.closest("[data-copy-code]");
    const showUnits = event.target.closest("[data-show-units]");
    const pageButton=event.target.closest("[data-radin-codes-page]");
    if(pageButton&&!pageButton.disabled){await load(search.value.trim(),Number(pageButton.dataset.radinCodesPage));return;}
    if (showUnits) {
      try { await loadUnits(showUnits.dataset.showUnits, 0); }
      catch (error) { alert(error.message || "دریافت دستگاه‌ها ناموفق بود."); }
      return;
    }


    if (copy) {
      try {
        await navigator.clipboard.writeText(copy.dataset.copyCode);
        alert("شناسه کپی شد.");
      } catch {
        alert("کپی خودکار در این مرورگر در دسترس نیست.");
      }
      return;
    }

    if (!generate) return;
    if (!confirm("برای این تنوع کالا شناسه داخلی و بارکد CODE128 ساخته شود؟")) return;

    generate.disabled = true;
    try {
      await api(`/admin/variants/${encodeURIComponent(generate.dataset.generateCode)}/radin-codes`, {
        method: "POST",
        body: JSON.stringify({})
      });
      alert("شناسه داخلی و بارکد رادین ساخته شدند.");
      await load(search.value.trim(),radinCodesPage);
    } catch (error) {
      alert(error.message || "ساخت کدها انجام نشد.");
      generate.disabled = false;
    }
  });

  search.addEventListener("input", async event => {
    try { await load(event.target.value.trim(),1); }
    catch (error) { list.textContent = error.message || "دریافت اطلاعات ناموفق بود."; }
  });

  root.querySelector("#radinCodesRefresh").addEventListener("click", async () => {
    try { await load(search.value.trim(),radinCodesPage); }
    catch (error) { alert(error.message || "به‌روزرسانی ناموفق بود."); }
  });

  try { await load(); }
  catch (error) { list.textContent = error.message || "دریافت اطلاعات ناموفق بود."; }
}
// ================= END RADIN CENTRAL CODE MANAGEMENT =================



// ================= RADIN LABEL DESIGNER =================

async function radinLabelDesignerPage() {
  const root = document.getElementById("main");
  if (!root) return;

  root.innerHTML = `
    <section class="radin-suppliers radin-label-designer">
      <div class="radin-supplier-head">
        <div>
          <h2>طراحی و چاپ لیبل رادین</h2>
          <p>ساخت لیبل اختصاصی با یک بارکد داخلی CODE128 برای هر تنوع کالا</p>
        </div>
        <button class="btn alt" id="labelRefresh">به‌روزرسانی کالاها</button>
      </div>

      <section class="radin-supplier-card">
        <h3>تنظیمات طراحی</h3>
        <div class="radin-label-controls">
          <div>
            <label>اندازه لیبل</label>
            <select id="labelSize">
              <option value="50x30">۵۰ × ۳۰ میلی‌متر</option>
              <option value="60x40">۶۰ × ۴۰ میلی‌متر</option>
              <option value="70x50">۷۰ × ۵۰ میلی‌متر</option>
            </select>
          </div>
          <div>
            <label>نمایش قیمت</label>
            <select id="labelPrice">
              <option value="yes">نمایش قیمت خرده</option>
              <option value="no">بدون قیمت</option>
            </select>
          </div>
          <div>
            <label>جست‌وجوی کالا</label>
            <input id="labelSearch" placeholder="نام کالا، شناسه یا بارکد">
          </div>
        </div>
        <p class="radin-supplier-hint">
          ابتدا کالاها را انتخاب کن. کالاهای بدون کد را می‌توانی از همین صفحه کدگذاری کنی.
        </p>
      </section>

      <section class="radin-supplier-card">
        <div class="radin-label-list-head">
          <h3>انتخاب کالاها</h3>
          <button class="btn alt" id="labelSelectAll">انتخاب همه موارد نمایش‌داده‌شده</button>
        </div>
        <div id="labelProductsList">در حال دریافت کالاها...</div>
        <div class="radin-label-actions">
          <button class="btn" id="labelGenerateMissing">تولید کد برای کالاهای انتخاب‌شده</button>
          <button class="btn alt" id="labelPreview">ساخت پیش‌نمایش لیبل‌ها</button>
          <button class="btn" id="labelPrint">چاپ / ذخیره PDF</button>
        </div>
        <p id="labelStatus" class="radin-supplier-hint"></p>
      </section>

      <section class="radin-supplier-card">
        <h3>پیش‌نمایش لیبل</h3>
        <div id="radinLabelSheet" class="radin-label-sheet">
          <p>پس از انتخاب کالا و ساخت پیش‌نمایش، لیبل‌ها اینجا نمایش داده می‌شوند.</p>
        </div>
      </section>
    </section>
  `;

  const list = root.querySelector("#labelProductsList");
  const sheet = root.querySelector("#radinLabelSheet");
  const status = root.querySelector("#labelStatus");
  const search = root.querySelector("#labelSearch");

  let products = [];
  let selected = new Set();

  const safe = value => typeof esc === "function"
    ? esc(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
      }[ch]));

  async function loadProducts(term = "") {
    const data = await api(
      "/admin/radin-codes" + (term ? "?search=" + encodeURIComponent(term) : "")
    );

    products = Array.isArray(data) ? data : (data.items || []);

    const visibleIds = new Set(products.map(p => p.variantId));
    selected = new Set([...selected].filter(id => visibleIds.has(id)));

    list.innerHTML = products.length ? `
      <div class="radin-supplier-table-wrap">
        <table>
          <thead>
            <tr>
              <th>انتخاب</th>
              <th>کالا</th>
              <th>شناسه</th>
              <th>وضعیت کد</th>
              <th>موجودی</th>
            </tr>
          </thead>
          <tbody>
            ${products.map(p => `
              <tr>
                <td>
                  <input type="checkbox" data-label-select="${safe(p.variantId)}"
                    ${selected.has(p.variantId) ? "checked" : ""}>
                </td>
                <td>${safe(p.productName)}<br><small>${safe(p.variantName)}</small></td>
                <td dir="ltr">${safe(p.radinCode || "بدون شناسه")}</td>
                <td>${p.radinCode && p.radinBarcode
                  ? "کدگذاری شده" : "نیازمند تولید کد"}</td>
                <td>${Number(p.stockQuantity || 0).toLocaleString("fa-IR")}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    ` : "<p>کالایی پیدا نشد.</p>";
  }

  list.addEventListener("change", event => {
    const checkbox = event.target.closest("[data-label-select]");
    if (!checkbox) return;

    if (checkbox.checked) selected.add(checkbox.dataset.labelSelect);
    else selected.delete(checkbox.dataset.labelSelect);

    status.textContent = "تعداد کالاهای انتخاب‌شده: " +
      selected.size.toLocaleString("fa-IR");
  });

  async function loadLibrary(url) {
    const existing = document.querySelector(`script[data-radin-lib="${url}"]`);
    if (existing && existing.dataset.loaded === "yes") return;

    if (existing) {
      await new Promise((resolve, reject) => {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
      });
      return;
    }

    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.async = true;
      script.dataset.radinLib = url;
      script.onload = () => {
        script.dataset.loaded = "yes";
        resolve();
      };
      script.onerror = () => reject(new Error("بارگذاری کتابخانه طراحی ناموفق بود."));
      document.head.appendChild(script);
    });
  }

  async function renderLabels() {
    if (!selected.size) {
      alert("حداقل یک کالا انتخاب کن.");
      return;
    }

    status.textContent = "در حال آماده‌سازی بارکد داخلی...";

    try {
      await loadLibrary(
        "https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"
      );
      if (typeof JsBarcode !== "function") {
        throw new Error("کتابخانه بارکد در دسترس نیست.");
      }

      const chosen = products.filter(p => selected.has(p.variantId));
      const size = root.querySelector("#labelSize").value;
      const priceMode = root.querySelector("#labelPrice").value;
      const [width, height] = size.split("x");

      sheet.style.setProperty("--label-w", width + "mm");
      sheet.style.setProperty("--label-h", height + "mm");

      sheet.innerHTML = chosen.map((p, index) => `
        <article class="radin-print-label" data-label-index="${index}">
          <header>
            <strong>رادین</strong>
            <span>انتخاب هوشمندانه، خرید مطمئن</span>
          </header>
          <div class="radin-label-product">${safe(p.productName)}</div>
          <div class="radin-label-variant">${safe(p.variantName)}</div>
          <div class="radin-label-code" dir="ltr">${safe(p.radinCode)}</div>
          <svg class="radin-barcode"></svg>
          <div class="radin-label-details">
              ${priceMode === "yes"
                ? `<strong>${Number(p.retailPrice || 0).toLocaleString("fa-IR")} تومان</strong>`
                : ""}
              <small>موجودی: ${Number(p.stockQuantity || 0).toLocaleString("fa-IR")}</small>
          </div>
        </article>
      `).join("");

      chosen.forEach((p, index) => {
        const label = sheet.querySelector(`[data-label-index="${index}"]`);
        const barcode = label.querySelector(".radin-barcode");
        JsBarcode(barcode, p.radinBarcode, {
          format: "CODE128",
          lineColor: "#111111",
          width: 1.5,
          height: 34,
          displayValue: true,
          fontSize: 10,
          margin: 2
        });

      });

      status.textContent = chosen.length.toLocaleString("fa-IR") +
        " لیبل آماده شد. پیش‌نمایش را بررسی کن.";
    } catch (error) {
      status.textContent = error.message || "ساخت لیبل ناموفق بود.";
      alert(status.textContent);
    }
  }

  root.querySelector("#labelGenerateMissing").addEventListener("click", async () => {
    if (!selected.size) return alert("ابتدا کالاها را انتخاب کن.");

    const missing = products.filter(p =>
      selected.has(p.variantId) &&
      (!p.radinCode || !p.radinBarcode)
    );

    if (!missing.length) {
      return alert("تمام کالاهای انتخاب‌شده کد اختصاصی دارند.");
    }

    if (!confirm("برای " + missing.length +
      " تنوع کالا شناسه داخلی و بارکد CODE128 تولید شود؟")) return;

    let done = 0;
    for (const p of missing) {
      try {
        await api(`/admin/variants/${encodeURIComponent(p.variantId)}/radin-codes`, {
          method: "POST",
          body: JSON.stringify({})
        });
        done++;
      } catch (error) {
        alert("تولید کد برای " + p.productName + " ناموفق بود: " +
          (error.message || "خطا"));
      }
    }

    await loadProducts(search.value.trim());
    status.textContent = done.toLocaleString("fa-IR") +
      " مورد کدگذاری شد. حالا پیش‌نمایش را بساز.";
  });

  root.querySelector("#labelPreview").addEventListener("click", renderLabels);

  root.querySelector("#labelSelectAll").addEventListener("click", () => {
    products.forEach(p => selected.add(p.variantId));
    list.querySelectorAll("[data-label-select]").forEach(el => el.checked = true);
    status.textContent = selected.size.toLocaleString("fa-IR") +
      " کالا انتخاب شد.";
  });

  root.querySelector("#labelPrint").addEventListener("click", () => {
    if (!sheet.querySelector(".radin-print-label")) {
      return alert("ابتدا پیش‌نمایش لیبل‌ها را بساز.");
    }

    document.body.classList.add("radin-printing");
    window.print();
    setTimeout(() => document.body.classList.remove("radin-printing"), 1200);
  });

  search.addEventListener("input", async event => {
    try {
      await loadProducts(event.target.value.trim());
    } catch (error) {
      list.textContent = error.message || "جست‌وجو ناموفق بود.";
    }
  });

  root.querySelector("#labelRefresh").addEventListener("click", async () => {
    try {
      await loadProducts(search.value.trim());
    } catch (error) {
      alert(error.message || "به‌روزرسانی ناموفق بود.");
    }
  });

  try {
    await loadProducts();
  } catch (error) {
    list.textContent = error.message || "دریافت کالاها ناموفق بود.";
  }
}

// ================= END RADIN LABEL DESIGNER =================



// ================= RADIN SCANNER AND BRAND QR =================
async function radinScannerPage() {
  const root = document.getElementById("main");
  if (!root) return;

  root.innerHTML = `
    <section class="radin-suppliers">
      <div class="radin-supplier-head">
        <div>
          <h2>اسکنر هوشمند رادین</h2>
          <p>شناسایی کالا با دوربین یا ورود دستی کد</p>
        </div>
      </div>
      <section class="radin-supplier-card">
        <h3>اسکن کالا</h3>
        <div class="radin-scanner-actions">
          <button class="btn" id="radinStartScan">فعال‌سازی دوربین</button>
          <button class="btn alt" id="radinStopScan" disabled>توقف دوربین</button>
        </div>
        <video id="radinScannerVideo" playsinline muted></video>
        <p id="radinScannerStatus">دوربین را فعال کن یا کد را دستی وارد کن.</p>
        <div class="radin-scanner-manual">
          <input id="radinManualCode" placeholder="شناسه RD یا بارکد داخلی / کارخانه">
          <button class="btn alt" id="radinManualSearch">جست‌وجو</button>
        </div>
        <div id="radinScannerResult"></div>
      </section>
      <section class="radin-supplier-card">
        <h3>QR ثابت برند رادین</h3>
        <div class="radin-brand-qr-wrap">
          <div id="radinBrandQr"></div>
          <div><strong>رادین</strong><p>انتخاب هوشمندانه، خرید مطمئن</p></div>
        </div>
        <div class="radin-scanner-actions">
          <button class="btn alt" id="radinBrandQrDownload">ذخیره QR</button>
          <button class="btn" id="radinBrandQrPrint">چاپ QR</button>
        </div>
      </section>
    </section>`;

  const $ = selector => root.querySelector(selector);
  const video = $("#radinScannerVideo");
  const status = $("#radinScannerStatus");
  const result = $("#radinScannerResult");
  const start = $("#radinStartScan");
  const stop = $("#radinStopScan");
  const manual = $("#radinManualCode");
  const brandQr = $("#radinBrandQr");

  const safe = value => typeof esc === "function"
    ? esc(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    }[ch]));

  const brandUrl = "https://radin-store.pages.dev/";
  let stream = null;
  let detector = null;
  let scanning = false;
  let frame = null;
  let lastValue = "";
  let lastTime = 0;

  function stopCamera() {
    scanning = false;
    if (frame) cancelAnimationFrame(frame);
    frame = null;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    start.disabled = false;
    stop.disabled = true;
  }

  async function searchCode(value) {
    const code = String(value || "").trim();
    if (!code) return;

    status.textContent = "در حال جست‌وجو...";
    result.innerHTML = "";

    try {
      const data = await api("/admin/radin-codes?search=" + encodeURIComponent(code));
      const items = Array.isArray(data) ? data : (data.items || []);

      const exact = items.find(item =>
        [item.radinCode, item.radinBarcode, item.factoryBarcode, item.factorySku]
          .some(v => String(v || "").toLowerCase() === code.toLowerCase())
      );
      const matches = exact ? [exact] : items;

      if (!matches.length) {
        status.textContent = "کالایی با این کد پیدا نشد.";
        return;
      }

      result.innerHTML = matches.slice(0, 10).map(item => `
        <div class="radin-scanner-product">
          <strong>${safe(item.productName)}</strong>
          <span>${safe(item.variantName)}</span>
          <small dir="ltr">${safe(item.radinCode || item.factoryBarcode || item.factorySku || "")}</small>
          <span>موجودی: ${Number(item.stockQuantity || 0).toLocaleString("fa-IR")}</span>
          <span>قیمت خرده: ${Number(item.retailPrice || 0).toLocaleString("fa-IR")} تومان</span>
        </div>`).join("");

      status.textContent = "نتایج جست‌وجو: " + matches.length;
    } catch (error) {
      status.textContent = error.message || "جست‌وجو ناموفق بود.";
    }
  }

  async function scanLoop() {
    if (!scanning) return;
    if (video.readyState >= 2 && detector) {
      try {
        const codes = await detector.detect(video);
        if (codes.length) {
          const value = codes[0].rawValue;
          const now = Date.now();
          if (value && (value !== lastValue || now - lastTime > 2500)) {
            lastValue = value;
            lastTime = now;
            manual.value = value;
            await searchCode(value);
          }
        }
      } catch (_) {}
    }
    if (scanning) frame = requestAnimationFrame(scanLoop);
  }

  start.addEventListener("click", async () => {
    if (!navigator.mediaDevices?.getUserMedia || !("BarcodeDetector" in window)) {
      status.textContent = "اسکن دوربین در این مرورگر پشتیبانی نمی‌شود؛ ورود دستی فعال است.";
      return;
    }
    try {
      const supported = await BarcodeDetector.getSupportedFormats();
      const formats = ["code_128","ean_13","ean_8","code_39","itf"]
        .filter(format => supported.includes(format));
      detector = new BarcodeDetector({formats});
      stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal:"environment"}}, audio:false
      });
      video.srcObject = stream;
      await video.play();
      scanning = true;
      start.disabled = true;
      stop.disabled = false;
      status.textContent = "دوربین فعال است؛ کد را مقابل دوربین بگیر.";
      scanLoop();
    } catch (error) {
      stopCamera();
      status.textContent = error.message || "دسترسی به دوربین برقرار نشد.";
    }
  });

  stop.addEventListener("click", stopCamera);
  $("#radinManualSearch").addEventListener("click", () => searchCode(manual.value));
  manual.addEventListener("keydown", event => {
    if (event.key === "Enter") searchCode(manual.value);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopCamera();
  });

  try {
    const dataUrl = await radinBrandQrDataUrl();
    const image = document.createElement("img");
    image.alt = "QR ثابت ورود به وب‌سایت رادین";
    image.width = 220;
    image.height = 220;
    image.src = dataUrl;
    brandQr.replaceChildren(image);
  } catch (error) {
    brandQr.textContent = error.message || "ساخت QR ناموفق بود.";
  }

  function qrImage() {
    const image = brandQr.querySelector("img");
    return image?.src || "";
  }

  $("#radinBrandQrDownload").addEventListener("click", () => {
    const url = qrImage();
    if (!url) return alert("QR آماده نیست.");
    const link = document.createElement("a");
    link.href = url;
    link.download = "radin-brand-qr.gif";
    link.click();
  });

  $("#radinBrandQrPrint").addEventListener("click", () => {
    const url = qrImage();
    if (!url) return alert("QR آماده نیست.");
    const win = window.open("", "_blank");
    if (!win) return alert("مرورگر اجازه بازشدن پنجره چاپ را نداد.");
    win.document.write(`<html lang="fa" dir="rtl"><meta charset="utf-8">
      <body style="font-family:Tahoma;text-align:center;padding:25px">
      <h1>رادین</h1><p>انتخاب هوشمندانه، خرید مطمئن</p>
      <img src="${url}" style="width:65mm;height:65mm">
      <script>window.onload=()=>window.print();<\/script></body></html>`);
    win.document.close();
  });
}
// ================= END RADIN SCANNER AND BRAND QR =================


async function receivablesPayablesPage() {
  const main = document.getElementById("main");
  if (!main) return;
  const money = value => {
    try { return BigInt(value || 0).toLocaleString("fa-IR"); }
    catch { return "—"; }
  };
  main.innerHTML = `
    <section class="panel">
      <div class="radin-supplier-head">
        <div><h2>گزارش بدهکاران و بستانکاران</h2>
        <p class="muted">نمای کلی مطالبات مشتریان و بدهی تأمین‌کنندگان</p></div>
        <button class="btn alt" id="rpRefresh">به‌روزرسانی</button>
      </div>
      <div id="rpMessage" class="muted">در حال دریافت گزارش...</div>
      <div id="rpContent"></div>
    </section>`;
  const message = document.getElementById("rpMessage");
  const content = document.getElementById("rpContent");

  async function load() {
    message.textContent = "در حال محاسبه مانده حساب‌ها...";
    content.innerHTML = "";
    try {
      const data = await api("/admin/finance/receivables-payables");
      const c = data.customers || {};
      const s = data.suppliers || {};
      const cards = [
        ["طلب از مشتریان", c.debt],
        ["اعتبار و بستانکاری مشتریان", c.overpayment],
        ["اعتبار خرید مشتریان", c.storeCredit],
        ["بازپرداخت معوق مشتریان", c.pendingRefunds],
        ["بدهی قطعی به تأمین‌کنندگان", s.debt],
        ["چک‌های پرداختی در انتظار", s.pendingCheques],
        ["مبلغ قابل پرداخت فعلی", s.payableNow],
        ["بستانکاری نزد تأمین‌کنندگان", s.credit]
      ];
      const cardHtml = cards.map(([label, value]) => `
        <article class="radin-supplier-card">
          <small>${esc(label)}</small>
          <h3>${money(value)} <small>واحد ثبت‌شده</small></h3>
        </article>`).join("");
      const customerRows = (c.topDebtors || []).map(x => `
        <tr><td>${esc(x.name || "بدون نام")}</td>
        <td>${esc(x.mobile || "—")}</td><td>${money(x.totalDebt)}</td></tr>`).join("");
      const supplierRows = (s.topPayables || []).map(x => `
        <tr><td>${esc(x.name || "بدون نام")}</td>
        <td>${money(x.debt)}</td><td>${money(x.pending)}</td>
        <td>${money(x.available)}</td></tr>`).join("");
      content.innerHTML = `
        <div class="radin-supplier-grid">${cardHtml}</div>
        <p class="muted">تعداد مشتریان: ${money(c.count)} | تعداد تأمین‌کنندگان: ${money(s.count)}</p>
        <h3>مشتریان دارای بیشترین بدهی</h3>
        <div class="table-wrap"><table><thead><tr><th>مشتری</th><th>موبایل</th><th>مانده بدهی</th></tr></thead>
        <tbody>${customerRows || '<tr><td colspan="3">موردی وجود ندارد.</td></tr>'}</tbody></table></div>
        <h3>تأمین‌کنندگان دارای بیشترین مانده بدهی</h3>
        <div class="table-wrap"><table><thead><tr><th>تأمین‌کننده</th><th>بدهی قطعی</th><th>چک در انتظار</th><th>قابل پرداخت</th></tr></thead>
        <tbody>${supplierRows || '<tr><td colspan="4">موردی وجود ندارد.</td></tr>'}</tbody></table></div>
        <p class="muted">چک‌های در انتظار، پرداخت قطعی محسوب نشده‌اند. مانده مشتریان و تأمین‌کنندگان جداگانه نمایش داده می‌شود.</p>`;
      message.textContent = "گزارش به‌روز شد.";
    } catch (error) {
      message.textContent = error.message || "دریافت گزارش ناموفق بود.";
    }
  }
  document.getElementById("rpRefresh").onclick = load;
  await load();
}


async function inventoryCountsPage() {
  const main = document.getElementById("main");
  let counts = [];
  let selectedId = "";
  let search = "";

  const statusText = {
    DRAFT: "پیش‌نویس",
    IN_PROGRESS: "در حال شمارش",
    COMPLETED: "تکمیل‌شده",
    CANCELLED: "لغوشده"
  };

  const number = n => Number(n || 0).toLocaleString("fa-IR");
  const differenceText = n => {
    const v = Number(n || 0);
    if (v > 0) return `<strong style="color:#16834a">اضافی: ${number(v)}</strong>`;
    if (v < 0) return `<strong style="color:#c0392b">کسری: ${number(Math.abs(v))}</strong>`;
    return '<span class="muted">بدون اختلاف</span>';
  };

  async function load() {
    const data = await api("/admin/inventory-counts");
    counts = data.counts || [];
    if (!counts.some(x => x.id === selectedId)) {
      const active = counts.find(x => ["DRAFT", "IN_PROGRESS"].includes(x.status));
      selectedId = active?.id || counts[0]?.id || "";
    }
    render();
  }

  function render() {
    const active = counts.find(x => x.id === selectedId);
    const openCount = counts.some(x => ["DRAFT", "IN_PROGRESS"].includes(x.status));

    main.innerHTML = `
      <section class="panel">
        <h2>انبارگردانی رادین</h2>
        <p class="muted">شمارش واقعی کالاها و مقایسه با موجودی مبنا؛ موجودی اصلی تا تأیید نهایی تغییر نمی‌کند.</p>
        <form id="inventoryCountCreateForm">
          <label class="field">توضیحات دوره
            <input id="inventoryCountNote" maxlength="500" placeholder="مثلاً انبارگردانی پایان ماه">
          </label>
          <button class="btn" type="submit" ${openCount ? "disabled" : ""}>شروع دوره جدید</button>
          ${openCount ? '<small class="muted">برای شروع دوره جدید، دوره باز فعلی را تکمیل یا لغو کنید.</small>' : ""}
        </form>
      </section>

      <section class="panel">
        <h3>دوره‌های انبارگردانی</h3>
        ${counts.length ? counts.map(c => `
          <button class="btn alt" type="button" data-select-count="${esc(c.id)}">
            ${esc(c.countNumber)} — ${statusText[c.status] || esc(c.status)}
            (${number(c.items?.length || 0)} کالا)
          </button>
        `).join(" ") : '<p class="muted">هنوز دوره‌ای ثبت نشده است.</p>'}
      </section>

      ${active ? (() => {
        const items = active.items || [];
        const completed = items.filter(x => x.countedQuantity !== null).length;
        const total = items.length;
        const differences = items.filter(x => x.difference !== null && x.difference !== 0).length;
        const visible = items.filter(x => {
          const label = `${x.variant?.product?.name || ""} ${x.variant?.title || ""} ${x.variant?.sku || ""} ${x.variant?.barcode || ""}`.toLowerCase();
          return label.includes(search.toLowerCase());
        });
        const editable = ["DRAFT", "IN_PROGRESS"].includes(active.status);

        return `
          <section class="panel">
            <h3>${esc(active.countNumber)}</h3>
            <p>وضعیت: <strong>${statusText[active.status] || esc(active.status)}</strong></p>
            <div class="radin-summary-grid">
              <div><small>کل کالاها</small><strong>${number(total)}</strong></div>
              <div><small>شمارش‌شده</small><strong>${number(completed)}</strong></div>
              <div><small>باقی‌مانده</small><strong>${number(total-completed)}</strong></div>
              <div><small>دارای اختلاف</small><strong>${number(differences)}</strong></div>
            </div>
            <div style="height:10px;background:#eee;border-radius:10px;overflow:hidden;margin:12px 0">
              <div style="height:100%;width:${total ? completed/total*100 : 0}%;background:#e58a22"></div>
            </div>
            <p class="muted">پیشرفت شمارش: ${number(total ? Math.round(completed/total*100) : 0)}٪</p>
            <input id="inventoryCountSearch" placeholder="جست‌وجوی نام، کد کالا یا بارکد" value="${esc(search)}">
            <div style="overflow-x:auto">
              <table>
                <thead><tr>
                  <th>کالا</th><th>موجودی مبنا</th><th>شمارش واقعی</th><th>اختلاف</th><th>ثبت</th>
                </tr></thead>
                <tbody>
                ${visible.map(item => `
                  <tr>
                    <td>
                      <strong>${esc(item.variant?.product?.name || "کالا")}</strong>
                      <small>${esc(item.variant?.title || "")}</small>
                      <small>${esc(item.variant?.sku || item.variant?.barcode || "")}</small>
                    </td>
                    <td>${number(item.snapshotQuantity)}${item.systemQuantityAtCount !== null && item.systemQuantityAtCount !== undefined ? `<small>مبنا هنگام شمارش: ${number(item.systemQuantityAtCount)}</small>` : ""}</td>
                    <td>
                      ${editable
                        ? `<input type="number" min="0" step="1" id="count-${esc(item.id)}" value="${item.countedQuantity === null ? "" : item.countedQuantity}" placeholder="تعداد واقعی" style="width:100px">
                          ${item.variant?.serialTrackingEnabled ? `<div style="margin-top:8px"><button class="btn alt" type="button" data-snapshot-devices="${esc(item.id)}">آماده‌سازی فهرست گوشی‌ها</button>${Array.isArray(item.deviceSnapshot) ? `<details style="margin-top:8px"><summary>گوشی‌های پیدا‌شده (${(item.foundDeviceIds || []).length}/${item.deviceSnapshot.length})</summary>${item.deviceSnapshot.map(d => `<label style="display:block;margin:6px 0"><input type="checkbox" data-found-device="${esc(d.id)}" data-count-item="${esc(item.id)}" ${(item.foundDeviceIds || []).includes(d.id) ? "checked" : ""}> ${esc(d.radinUnitCode || "")} | ${esc(d.serialNumber || "")} | ${esc(d.imei1 || "")} | ${esc(d.imei2 || "")}</label>`).join("")}</details>` : ""}</div>` : ""}`
                        : number(item.countedQuantity)}
                    </td>
                    <td>${item.difference === null ? '<span class="muted">ثبت نشده</span>' : differenceText(item.difference)}</td>
                    <td>${editable
                      ? `<button class="btn alt" type="button" data-save-item="${esc(item.id)}">ثبت شمارش</button>`
                      : "—"}</td>
                  </tr>
                `).join("")}
                </tbody>
              </table>
            </div>
            ${editable ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
                <button class="btn" id="inventoryCountFinalize" type="button" ${completed !== total ? "disabled" : ""}>تأیید نهایی و اعمال اختلاف‌ها</button>
                <button class="btn alt" id="inventoryCountCancel" type="button">لغو دوره</button>
              </div>
              <p class="muted">تأیید نهایی فقط برای مدیر فعال است. پس از تأیید، شمارش قابل ویرایش نیست.</p>
            ` : active.status === "COMPLETED"
              ? '<p>این دوره تأیید شده است. موجودی اعمال‌شده در سوابق گردش موجودی ثبت شده است.</p>'
              : '<p>این دوره لغو شده و اثری بر موجودی کالاها ندارد.</p>'}
          </section>`;
      })() : ""}
    `;
  }

  main.onsubmit = async e => {
    if (e.target.id !== "inventoryCountCreateForm") return;
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const note = document.getElementById("inventoryCountNote").value.trim();
      await api("/admin/inventory-counts", {
        method: "POST",
        body: JSON.stringify({ note })
      });
      selectedId = "";
      search = "";
      await load();
    } catch (err) {
      alert(err.message || "شروع دوره انجام نشد.");
      btn.disabled = false;
    }
  };

  main.oninput = e => {
    if (e.target.id === "inventoryCountSearch") {
      search = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const input = document.getElementById("inventoryCountSearch");
      input?.focus();
      input?.setSelectionRange(pos, pos);
    }
  };

  main.onclick = async e => {
    const selectButton = e.target.closest("[data-select-count]");
    const saveButton = e.target.closest("[data-save-item]");
    const snapshotButton = e.target.closest("[data-snapshot-devices]");
    try {
      if (snapshotButton) {
        snapshotButton.disabled = true;
        await api(`/admin/inventory-counts/${selectedId}/items/${snapshotButton.dataset.snapshotDevices}/devices-snapshot`, { method: "POST" });
        await load();
        return;
      }
      if (selectButton) {
        selectedId = selectButton.dataset.selectCount;
        search = "";
        render();
        return;
      }

      if (saveButton) {
        const id = saveButton.dataset.saveItem;
        const input = document.getElementById(`count-${id}`);
        if (!input || input.value.trim() === "") {
          alert("تعداد شمارش‌شده را وارد کن؛ صفر هم قابل ثبت است.");
          return;
        }
        const value = Number(input.value);
        if (!Number.isSafeInteger(value) || value < 0) {
          alert("تعداد باید عدد صحیح و غیرمنفی باشد.");
          return;
        }
        saveButton.disabled = true;
        await api(`/admin/inventory-counts/${selectedId}/items/${id}`, {
          method: "POST",
          body: JSON.stringify({
            countedQuantity: value,
            foundDeviceIds: [...document.querySelectorAll(`[data-found-device][data-count-item="${id}"]:checked`)].map(x => x.dataset.foundDevice)
          })
        });
        await load();
        return;
      }

      if (e.target.id === "inventoryCountFinalize") {
        if (!window.confirm("آیا شمارش همه کالاها کامل و صحیح است؟ با تأیید، اختلاف‌ها روی موجودی فعلی اعمال می‌شوند.")) return;
        e.target.disabled = true;
        await api(`/admin/inventory-counts/${selectedId}/finalize`, {
          method: "POST",
          body: JSON.stringify({})
        });
        alert("انبارگردانی با موفقیت تأیید شد.");
        await load();
        return;
      }

      if (e.target.id === "inventoryCountCancel") {
        if (!window.confirm("دوره انبارگردانی لغو شود؟ موجودی کالاها تغییر نخواهد کرد.")) return;
        e.target.disabled = true;
        await api(`/admin/inventory-counts/${selectedId}/cancel`, {
          method: "POST",
          body: JSON.stringify({})
        });
        await load();
      }
    } catch (err) {
      alert(err.message || "عملیات انجام نشد.");
      await load();
    }
  };

  try {
    await load();
  } catch (err) {
    main.innerHTML = `<section class="panel"><h2>خطا در دریافت انبارگردانی</h2><p>${esc(err.message)}</p><button class="btn" onclick="inventoryCountsPage()">تلاش دوباره</button></section>`;
  }
}


async function inventoryValuePage() {
  const main = document.getElementById("main");
  const moneyValue = value =>
    new Intl.NumberFormat("fa-IR").format(BigInt(value || 0));
  const qtyValue = value =>
    Number(value || 0).toLocaleString("fa-IR");

  main.innerHTML = '<section class="panel"><h2>ارزش واقعی موجودی انبار</h2><p>در حال دریافت اطلاعات محموله‌ها...</p></section>';

  try {
    const result = await api("/admin/inventory-value");
    const summary = result.summary || {};
    const rows = result.rows || [];

    main.innerHTML = `
      <section class="panel">
        <h2>ارزش موجودی انبار</h2>
        <p class="muted">محاسبه بر اساس تعداد باقی‌مانده محموله‌های خرید و بهای ثبت‌شده آن‌ها.</p>
        <div class="radin-summary-grid">
          <div><small>ارزش با بهای واقعی</small><strong>${moneyValue(summary.exactValue)} تومان</strong></div>
          <div><small>ارزش تخمینی</small><strong>${moneyValue(summary.estimatedValue)} تومان</strong></div>
          <div><small>مجموع ارزش معلوم</small><strong>${moneyValue(summary.knownValue)} تومان</strong></div>
          <div><small>تعداد کالاهای دارای موجودی</small><strong>${qtyValue(summary.productCount)}</strong></div>
          <div><small>تعداد موجودی با بهای نامشخص</small><strong>${qtyValue(summary.unknownQuantity)}</strong></div>
          <div><small>مغایرت تعداد محموله و انبار</small><strong>${qtyValue(summary.mismatchCount)}</strong></div>
          <div><small>موجودی بدون سابقه گردش</small><strong>${qtyValue(summary.movementUnreconciledQuantity)}</strong></div>
          <div><small>گردش مازاد بر موجودی</small><strong>${qtyValue(summary.movementExcessQuantity)}</strong></div>
          <div><small>تنوع‌های دارای مغایرت گردش</small><strong>${qtyValue(summary.movementMismatchVariantCount)}</strong></div>
        </div>
        <p class="muted">ارزش تخمینی از قیمت خام محموله یا قیمت خرید ثبت‌شده کالا به دست آمده و ارزش قطعی محسوب نمی‌شود.</p>
        ${summary.mismatchCount ? '<p style="color:#b45309">هشدار: تعداد باقی‌مانده محموله‌ها با موجودی بعضی کالاها تطابق ندارد. ارزش آن موارد نیازمند بررسی است.</p>' : ''}
        ${Number(summary.movementUnreconciledQuantity || 0) || Number(summary.movementExcessQuantity || 0) ? '<p style="color:#b45309">هشدار: گردش ثبت‌شده با موجودی فعلی انبار تطبیق ندارد. پیش از اتکا به ارزش موجودی یا ثبت مانده افتتاحیه، انبارگردانی و تطبیق گردش‌ها لازم است.</p>' : ''}
      </section>

      ${(result.movementDiscrepancies || []).length ? `
        <section class="panel">
          <h3>تنوع‌های دارای مغایرت گردش</h3>
          <p class="muted">این فهرست همه تنوع‌ها را نشان می‌دهد؛ حتی کالاهایی که موجودی فعلی آن‌ها صفر است اما سابقه گردش ثبت‌شده با موجودی تطبیق ندارد.</p>
          <div style="overflow-x:auto">
            <table>
              <thead><tr><th>کالا</th><th>موجودی فعلی</th><th>گردش خالص ثبت‌شده</th><th>اختلاف</th></tr></thead>
              <tbody>
                ${result.movementDiscrepancies.map(item => `
                  <tr>
                    <td><strong>${esc(item.productName)}</strong><small>${esc(item.variantTitle)}</small><small>${esc(item.sku || item.barcode || "")}</small></td>
                    <td>${qtyValue(item.stockQuantity)}</td>
                    <td>${qtyValue(item.movementNetQuantity)}</td>
                    <td>${item.unreconciledQuantity > 0 ? "بدون گردش: " + qtyValue(item.unreconciledQuantity) : "گردش اضافه: " + qtyValue(Math.abs(item.unreconciledQuantity))}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </section>
      ` : ""}

      <section class="panel">
        <h3>جزئیات کالاهای موجود</h3>
        <div style="overflow-x:auto">
          <table>
            <thead><tr>
              <th>کالا</th><th>موجودی</th><th>ارزش واقعی</th><th>ارزش تخمینی</th><th>بهای نامشخص</th><th>اختلاف گردش</th><th>وضعیت</th>
            </tr></thead>
            <tbody>
              ${rows.map(row => `
                <tr>
                  <td><strong>${esc(row.productName)}</strong><small>${esc(row.variantTitle || "")}</small><small>${esc(row.sku || row.barcode || "")}</small></td>
                  <td>${qtyValue(row.stockQuantity)}</td>
                  <td>${moneyValue(row.exactValue)}</td>
                  <td>${moneyValue(row.estimatedValue)}</td>
                  <td>${qtyValue(row.unknownQuantity)} عدد</td>
                  <td>${row.unreconciledQuantity > 0 ? "بدون گردش: " + qtyValue(row.unreconciledQuantity) : row.unreconciledQuantity < 0 ? "گردش اضافه: " + qtyValue(Math.abs(row.unreconciledQuantity)) : "تطبیق"}</td>
                  <td>${row.mismatch ? '<strong style="color:#b45309">مغایرت محموله</strong>' : row.unknownQuantity ? '<span class="muted">بهای ناقص</span>' : "قابل محاسبه"}</td>
                </tr>
                ${row.lots.length ? `
                  <tr><td colspan="7">
                    <details>
                      <summary>جزئیات محموله‌ها</summary>
                      ${row.lots.map(lot => `<p>${esc(lot.invoiceNumber)} · ${qtyValue(lot.quantity)} عدد · ${moneyValue(lot.cost)} تومان · ${lot.kind === "EXACT" ? "بهای واقعی" : "تخمینی"}</p>`).join("")}
                    </details>
                  </td></tr>` : ""}
              `).join("") || '<tr><td colspan="7">موجودی فعالی برای گزارش وجود ندارد.</td></tr>'}
            </tbody>
          </table>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn alt" id="inventoryValueRefresh">به‌روزرسانی گزارش</button>
          ${Number(summary.movementUnreconciledQuantity || 0) || Number(summary.movementExcessQuantity || 0) ? '<button class="btn alt" id="inventoryValueCount">رفتن به انبارگردانی و تطبیق موجودی</button>' : ''}
          <button class="btn" id="inventoryValueExport">خروجی CSV اکسل</button>
        </div>
      </section>
    `;

    document.getElementById("inventoryValueRefresh").onclick = inventoryValuePage;
    const countButton = document.getElementById("inventoryValueCount");
    if (countButton) countButton.onclick = inventoryCountsPage;

    document.getElementById("inventoryValueExport").onclick = () => {
      const headers = [
        "نام کالا", "برند", "مدل", "کد کالا", "بارکد",
        "موجودی فعلی", "تعداد محموله ردیابی‌شده",
        "ارزش واقعی (تومان)", "ارزش تخمینی (تومان)",
        "تعداد با بهای نامشخص", "اختلاف گردش انبار", "وضعیت",
        "شماره فاکتور", "تعداد محموله", "بهای محموله (تومان)",
        "نوع بها", "تاریخ فاکتور"
      ];

      const safe = value => {
        let text = String(value ?? "");
        if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
      };

      const lines = [headers.map(safe).join(",")];

      for (const row of rows) {
        const status = row.mismatch
          ? "مغایرت موجودی"
          : row.unknownQuantity
            ? "بهای نامشخص"
            : "قابل محاسبه";

        if (row.lots?.length) {
          for (const lot of row.lots) {
            lines.push([
              row.productName, row.brand, row.variantTitle,
              row.sku, row.barcode, row.stockQuantity,
              row.trackedLotQuantity, row.exactValue,
              row.estimatedValue, row.unknownQuantity, row.unreconciledQuantity, status,
              lot.invoiceNumber, lot.quantity, lot.cost,
              lot.kind === "EXACT" ? "واقعی" : "تخمینی",
              lot.invoiceDate ? new Date(lot.invoiceDate).toLocaleDateString("fa-IR") : ""
            ].map(safe).join(","));
          }
        } else {
          lines.push([
            row.productName, row.brand, row.variantTitle,
            row.sku, row.barcode, row.stockQuantity,
            row.trackedLotQuantity, row.exactValue,
            row.estimatedValue, row.unknownQuantity, row.unreconciledQuantity, status,
            "", "", "", "", ""
          ].map(safe).join(","));
        }
      }

      const csv = "\uFEFF" + lines.join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "radin-inventory-value-" +
        new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    };
  } catch (err) {
    main.innerHTML = `<section class="panel"><h2>دریافت گزارش ناموفق بود</h2><p>${esc(err.message || "خطای نامشخص")}</p><button class="btn" onclick="inventoryValuePage()">تلاش دوباره</button></section>`;
  }
}


async function inventoryMovementPage() {
  main.innerHTML = `
    <section class="panel">
      <h2>گردش سرمایه انبار</h2>
      <p>خرید، خروج بابت فروش، مرجوعی تأمین‌کننده و بازگشت کالای قابل‌فروش را در بازه انتخابی مقایسه کن.</p>
      <div class="form-grid">
        <label>از تاریخ<input id="movementFrom" type="date"></label>
        <label>تا تاریخ<input id="movementTo" type="date"></label>
      </div>
      <button class="btn" id="movementLoad">نمایش گزارش</button>
      <div id="movementSummary" class="grid"></div>
      <div id="movementDetails"></div>
    </section>`;

  const fmt = value => {
    try { return new Intl.NumberFormat("fa-IR").format(BigInt(value || 0)) + " تومان"; }
    catch { return "—"; }
  };
  const qty = value => new Intl.NumberFormat("fa-IR").format(Number(value || 0));
  const card = (title, data) => `
    <div class="card">
      <strong>${title}</strong>
      <p>تعداد: ${qty(data.quantity)}</p>
      <p>بهای دقیق: ${fmt(data.exact)}</p>
      <p>بهای تخمینی: ${fmt(data.estimated)}</p>
      <p>تعداد با بهای نامشخص: ${qty(data.unknownQuantity)}</p>
    </div>`;

  async function load() {
    const from = document.getElementById("movementFrom").value;
    const to = document.getElementById("movementTo").value;
    const query = (from ? "&from=" + encodeURIComponent(from) : "") +
                  (to ? "&to=" + encodeURIComponent(to) : "");
    const summary = document.getElementById("movementSummary");
    const details = document.getElementById("movementDetails");
    summary.innerHTML = "در حال دریافت گزارش…";
    details.innerHTML = "";
    try {
      const [data, stock] = await Promise.all([
        api("/admin/inventory-movement?" + query.replace(/^&/, "")),
        api("/admin/inventory-value")
      ]);
      summary.innerHTML =
        card("خریدهای ثبت‌شده", data.purchases) +
        card("بهای کالای فروخته‌شده", data.sales) +
        card("مرجوعی به تأمین‌کننده", data.supplierReturns) +
        card("مرجوعی قابل‌فروش مشتری", data.customerReturnsRestocked);

      details.innerHTML = `
        <h3>خالص گردش بهای موجودی در بازه</h3>
        <div class="card">
          <p>خالص بهای دقیق: <strong>${fmt(data.net.exact)}</strong></p>
          <p>خالص بهای تخمینی: <strong>${fmt(data.net.estimated)}</strong></p>
          <p>خالص مجموع بهای شناخته‌شده: <strong>${fmt(data.net.known)}</strong></p>
        </div>
        <h3>ارزش موجودی فعلی انبار</h3>
        <div class="card">
          <p>بهای دقیق: <strong>${fmt(stock.exactValue)}</strong></p>
          <p>بهای تخمینی: <strong>${fmt(stock.estimatedValue)}</strong></p>
          <p>مجموع بهای شناخته‌شده: <strong>${fmt(stock.knownValue)}</strong></p>
          <p>تعداد با بهای نامشخص: ${qty(stock.unknownQuantity)}</p>
          <p>مغایرت محموله و موجودی: ${qty(stock.mismatchCount)}</p>
        </div>
        <p class="muted">ارزش موجودی، وضعیت فعلی انبار است؛ خالص گردش، تغییرات ثبت‌شده در بازه انتخابی را نشان می‌دهد.</p>`;
    } catch (error) {
      summary.innerHTML = `<p class="error">${esc(error.message || "دریافت گزارش ناموفق بود.")}</p>`;
    }
  }

  document.getElementById("movementLoad").onclick = load;
  await load();
}


async function comboBasketsPage() {
  const main = document.getElementById("main");
  let products = [], baskets = [], folders = [], editingId = null;
  const collectionLabels = { family:"همراه خانواده", power:"شارژ و انرژی", audio:"موسیقی و سرگرمی", value:"اقتصادی", gift:"هدیه", wholesale:"همکاری عمده", workspace:"کامپیوتر و میزکار", gaming:"گیمینگ کامپیوتر", console:"لوازم جانبی کنسول" };
  main.innerHTML = `<section class="panel"><div class="header"><div><h2>مدیریت سبدهای آماده رادین</h2><p class="muted">سبدهای آماده با ترکیب چند کالای واقعی؛ موجودی از اجزای انبار محاسبه می‌شود.</p></div><button class="btn alt" id="comboReload">به‌روزرسانی</button></div><div id="comboList">در حال دریافت...</div></section>
  <section class="panel"><h3 id="comboFormTitle">ساخت سبد آماده جدید</h3><form id="comboForm" class="grid">
  <label>عنوان سبد<input id="comboTitle" required maxlength="140"></label><label>مجموعه مستقل ۹گانه<select id="comboCollectionKey"><option value="">بدون اتصال به مجموعه</option><option value="family">همراه خانواده</option><option value="power">شارژ و انرژی</option><option value="audio">موسیقی و سرگرمی</option><option value="value">اقتصادی</option><option value="gift">هدیه</option><option value="wholesale">همکاری عمده</option><option value="workspace">کامپیوتر و میزکار</option><option value="gaming">گیمینگ کامپیوتر</option><option value="console">لوازم جانبی کنسول</option></select><small class="muted">این انتخاب مستقل از پوشه‌بندی ۶ دسته و ۳۰ زیرپوشه است.</small></label><label>پوشه و زیرپوشه فروشگاه<select id="comboFolderId"><option value="">بدون دسته‌بندی</option></select></label><label>نشانی تصویر<input id="comboImage" type="url" maxlength="2000"></label>
  <label>توضیحات<textarea id="comboDescription" maxlength="1200"></textarea></label>
  <label>وضعیت<select id="comboStatus"><option value="DRAFT">پیش‌نویس</option><option value="ACTIVE">فعال</option><option value="ARCHIVED">بایگانی</option></select></label>
  <label>نوع تخفیف<select id="comboDiscountType"><option value="PERCENT">درصدی</option><option value="AMOUNT">مبلغ ثابت (تومان)</option></select></label>
  <label>مقدار تخفیف<input id="comboDiscountValue" inputmode="numeric" value="0" required></label>
  <label>شروع عرضه<input id="comboStartsAt" type="datetime-local"></label><label>پایان عرضه<input id="comboEndsAt" type="datetime-local"></label>
  <label>ترتیب نمایش<input id="comboSortOrder" type="number" value="0"></label>
  <div class="panel" style="grid-column:1/-1"><div class="header"><b>اجزای سبد (حداقل دو قلم متفاوت)</b><button type="button" class="btn alt" id="comboAddItem">افزودن قلم</button></div><div id="comboItems"></div></div>
  <div><button class="btn" type="submit" id="comboSave">ذخیره سبد</button> <button class="btn alt" type="button" id="comboReset">سبد جدید</button></div><p id="comboMessage" role="status"></p></form></section>`;

  const folderPanel = document.createElement("section");
  folderPanel.className = "panel";
  folderPanel.innerHTML = "<h3>پوشه‌بندی سبدهای ترکیبی رادین</h3><p class=\"muted\">پوشه‌ها و زیرپوشه‌های ذخیره‌شده در پایگاه داده؛ تعداد سبدهای متصل به هر بخش نمایش داده می‌شود.</p><div id=\"comboFolderTree\" class=\"grid\"></div>";
  main.insertBefore(folderPanel, main.firstElementChild);
  function renderFolderTree() {
    const roots = folders.filter(folder => !folder.parentId);
    document.getElementById("comboFolderTree").innerHTML = roots.map(folder => {
      const children = folders.filter(child => child.parentId === folder.id);
      return "<article class=\"item\" style=\"padding:14px;min-width:0\"><div style=\"font-size:26px\">" + esc(folder.icon || "🧺") + "</div><strong>" + esc(folder.name) + "</strong><div class=\"muted\" style=\"font-size:12px;margin:7px 0\">" + quantity(folder.basketCount || 0) + " سبد</div><div style=\"display:flex;flex-wrap:wrap;gap:6px\">" + children.map(child => "<span style=\"border:1px solid #e8dfd3;border-radius:20px;padding:4px 8px;font-size:12px\">" + esc(child.name) + " · " + quantity(child.basketCount || 0) + "</span>").join("") + "</div></article>";
    }).join("");
    document.getElementById("comboFolderId").innerHTML = "<option value=\"\">بدون دسته‌بندی</option>" + folders.filter(folder => folder.parentId).map(folder => "<option value=\"" + esc(folder.id) + "\">" + esc(folders.find(parent => parent.id === folder.parentId)?.name || "") + " ← " + esc(folder.name) + "</option>").join("");
  }

  const itemHost = document.getElementById("comboItems");
  const productOptions = () => products.flatMap(p => (p.variants || []).filter(v => v.isActive).map(v => ({id:v.id,label:`${p.name} - ${v.title}`}))).map(v=>`<option value="${esc(v.id)}">${esc(v.label)}</option>`).join("");
  function addItem(row={}) {
    const div=document.createElement("div");div.className="grid combo-item-row";div.style.cssText="grid-template-columns:minmax(0,1fr) 120px auto;align-items:end;margin:8px 0";
    div.innerHTML=`<label>کالا و تنوع<select class="combo-variant" required><option value="">انتخاب کالا</option>${productOptions()}</select></label><label>تعداد در هر سبد<input class="combo-qty" type="number" min="1" max="50" value="${Number(row.quantity||1)}" required></label><button type="button" class="btn alt combo-remove">حذف</button>`;
    div.querySelector(".combo-variant").value=row.variantId||"";div.querySelector(".combo-remove").onclick=()=>div.remove();itemHost.append(div);
  }
  function reset() { editingId=null;document.getElementById("comboForm").reset();document.getElementById("comboFolderId").value="";document.getElementById("comboCollectionKey").value="";document.getElementById("comboStatus").value="DRAFT";document.getElementById("comboDiscountValue").value="0";document.getElementById("comboItems").innerHTML="";addItem();addItem();document.getElementById("comboFormTitle").textContent="ساخت سبد ترکیبی";document.getElementById("comboSave").textContent="ذخیره سبد"; }
  async function load() {
    [products,baskets,folders]=await Promise.all([api("/admin/products"),api("/admin/combo-baskets"),api("/admin/combo-basket-folders")]);
    if(!Array.isArray(products))products=products.products||[];
    renderFolderTree();
    document.getElementById("comboList").innerHTML=baskets.length?`<div class="table-wrap"><table><thead><tr><th>سبد</th><th>اجزا</th><th>قیمت پایه</th><th>تخفیف</th><th>ظرفیت فعلی</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>${baskets.map(b=>`<tr><td><b>${esc(b.title)}</b><div class="muted">${esc(b.description||"")}</div><div style="margin-top:7px;font-size:12px;color:#a45a27">مجموعه: ${esc(collectionLabels[b.collectionKey]||"بدون مجموعه")}</div><div class="muted" style="font-size:11px">پوشه فروشگاه: ${esc(b.folder?.name||"بدون پوشه")}</div></td><td>${b.items.map(i=>`<div style="padding:5px 0;border-bottom:1px solid #eee"><b>${esc(i.productName)} - ${esc(i.variantTitle)}</b><div class="muted">تعداد در هر سبد: ${quantity(i.quantity)} · موجودی کل: ${quantity(i.stockQuantity)} · رزروشده: ${quantity(i.reservedQuantity)} · قابل استفاده: ${quantity(Math.max(0,Number(i.stockQuantity||0)-Number(i.reservedQuantity||0)))}</div></div>`).join("")}</td><td>${money(b.subtotal)}</td><td>${b.discountType==="PERCENT"?quantity(b.discountValue)+"٪":money(b.discountValue)}</td><td>${quantity(b.availableQuantity)}</td><td>${({DRAFT:"پیش‌نویس",ACTIVE:"فعال",ARCHIVED:"بایگانی"})[b.status]||b.status}</td><td><button class="btn alt" data-combo-edit="${esc(b.id)}">ویرایش</button></td></tr>`).join("")}</tbody></table></div>`:"هنوز سبدی ثبت نشده است.";
    document.querySelectorAll("[data-combo-edit]").forEach(btn=>btn.onclick=()=>edit(baskets.find(x=>x.id===btn.dataset.comboEdit)));
  }
  function edit(b) { if(!b)return;editingId=b.id;document.getElementById("comboTitle").value=b.title;document.getElementById("comboFolderId").value=b.folderId||"";document.getElementById("comboCollectionKey").value=b.collectionKey||"";document.getElementById("comboImage").value=b.imageUrl||"";document.getElementById("comboDescription").value=b.description||"";document.getElementById("comboStatus").value=b.status;document.getElementById("comboDiscountType").value=b.discountType;document.getElementById("comboDiscountValue").value=b.discountValue;document.getElementById("comboStartsAt").value=b.startsAt?new Date(b.startsAt).toISOString().slice(0,16):"";document.getElementById("comboEndsAt").value=b.endsAt?new Date(b.endsAt).toISOString().slice(0,16):"";document.getElementById("comboSortOrder").value=b.sortOrder||0;itemHost.innerHTML="";b.items.forEach(i=>addItem(i));document.getElementById("comboFormTitle").textContent="ویرایش سبد آماده";document.getElementById("comboSave").textContent="ذخیره تغییرات";main.scrollIntoView({behavior:"smooth"}); }
  document.getElementById("comboAddItem").onclick=()=>addItem();document.getElementById("comboReset").onclick=reset;document.getElementById("comboReload").onclick=()=>load().catch(e=>alert(e.message));
  document.getElementById("comboForm").onsubmit=async e=>{e.preventDefault();const rows=[...itemHost.querySelectorAll(".combo-item-row")];const payload={title:document.getElementById("comboTitle").value.trim(),collectionKey:document.getElementById("comboCollectionKey").value||null,folderId:document.getElementById("comboFolderId").value||null,imageUrl:document.getElementById("comboImage").value.trim()||null,description:document.getElementById("comboDescription").value.trim()||null,status:document.getElementById("comboStatus").value,discountType:document.getElementById("comboDiscountType").value,discountValue:document.getElementById("comboDiscountValue").value.trim(),startsAt:document.getElementById("comboStartsAt").value?new Date(document.getElementById("comboStartsAt").value).toISOString():null,endsAt:document.getElementById("comboEndsAt").value?new Date(document.getElementById("comboEndsAt").value).toISOString():null,sortOrder:Number(document.getElementById("comboSortOrder").value||0),items:rows.map(r=>({variantId:r.querySelector(".combo-variant").value,quantity:Number(r.querySelector(".combo-qty").value)}))};try{await api(editingId?`/admin/combo-baskets/${editingId}`:"/admin/combo-baskets",{method:editingId?"PATCH":"POST",body:JSON.stringify(payload)});document.getElementById("comboMessage").textContent="سبد ترکیبی ذخیره شد.";reset();await load();}catch(err){document.getElementById("comboMessage").textContent=err.message;}};
  reset();await load();
}

async function posPage() {
  let products = [];
  let comboBaskets = [];
  let cart = [];
  let busy = false;

  main.innerHTML = `
    <section class="panel">
      <h2>صندوق فروش حضوری</h2>
      <p class="muted">فروش خرده‌فروشی، تسویه کامل و ثبت فاکتور به نام «مشتری حضوری»</p>
      <input id="posSearch" placeholder="جست‌وجوی نام کالا، برند، کد یا بارکد">
      <div id="posProducts" class="grid"></div>
      <div id="posComboSection" hidden><h3>سبدهای ترکیبی فعال</h3><div id="posComboProducts" class="grid"></div></div>
    </section>
    <section class="panel">
      <h3>سبد فروش</h3>
      <div id="posCart"></div>
      <label>روش پرداخت</label>
      <select id="posMethod">
        <option value="CASH">نقدی</option>
        <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
        <option value="BANK_TRANSFER">انتقال بانکی</option>
        <option value="CHEQUE">چک</option>
      </select>
      <div id="posChequeFields" hidden>
        <input id="posChequeNumber" placeholder="شماره چک">
        <input id="posBankName" placeholder="نام بانک">
        <input id="posIssuerName" placeholder="نام صادرکننده (اختیاری)">
        <label>تاریخ سررسید چک</label>
        <input id="posChequeDate" type="date">
      </div>
      <h3 id="posTotal">جمع کل: ۰</h3>
      <button class="btn" id="posSubmit">ثبت فروش و صدور فاکتور</button>
      <p id="posMessage" aria-live="polite"></p>
    </section>
    <section class="panel">
      <h3>بازیابی فاکتور حضوری</h3>
      <input id="posInvoiceNumber" placeholder="شماره فاکتور">
      <button class="btn alt" id="posFindInvoice">جست‌وجوی فاکتور</button>
      <div id="posInvoiceResult"></div>
    </section>`;

  const moneyText = value => Number(value || 0).toLocaleString("fa-IR") + " تومان";
  const productBox = document.getElementById("posProducts");
  const comboBox = document.getElementById("posComboProducts");
  const cartBox = document.getElementById("posCart");
  const message = document.getElementById("posMessage");

  let lastInvoice = null;
  let posPendingRequest = null;

  async function printPosInvoice(invoice) {
    if (!invoice) return;
    const w = window.open("", "_blank");
    if (!w) return alert("مرورگر اجازه بازشدن پنجره چاپ را نداد.");
    let brandQr;
    try { brandQr = await radinBrandQrDataUrl(); }
    catch (error) { w.close(); return alert(error.message || "ساخت QR رسمی رادین ناموفق بود."); }

    const safe = v => escapeHtml(String(v ?? "—"));
    const dateText = v => v ? new Date(v).toLocaleString("fa-IR") : "—";
    const methods = {CASH:"نقدی",CARD_TO_CARD:"کارت‌به‌کارت",BANK_TRANSFER:"انتقال بانکی",CHEQUE:"چک"};
    const cheque = (invoice.cheques || [])[0];
    const payment = (invoice.payments || [])[0];
    const method = cheque ? "CHEQUE" : (payment?.method || "");

    const rows = (invoice.items || []).map((it,i) => {
      const units = (it.inventoryUnits || []).map(u => {
        const ids = [
          u.radinUnitCode ? "کد رادین: " + u.radinUnitCode : "",
          u.serialNumber ? "سریال: " + u.serialNumber : "",
          u.imei1 ? "IMEI 1: " + u.imei1 : "",
          u.imei2 ? "IMEI 2: " + u.imei2 : ""
        ].filter(Boolean).map(safe).join(" | ");
        const dates = [
          u.warrantyStartAt ? "شروع ضمانت: " + dateText(u.warrantyStartAt) : "",
          u.warrantyEndAt ? "پایان ضمانت: " + dateText(u.warrantyEndAt) : ""
        ].filter(Boolean).map(safe).join(" | ");
        return ids || dates ? `<small>${ids}<br>${dates}</small>` : "";
      }).filter(Boolean);
      const warranty = Number(it.warrantyMonths || 0) > 0
        ? `ضمانت ${Number(it.warrantyMonths).toLocaleString("fa-IR")} ماهه`
        : "فاقد ضمانت";
      return `<tr><td>${i+1}</td><td><b>${safe(it.productTitle)}</b>
              <div class="muted">${safe(it.variantTitle)}${it.comboBasketTitle ? " | سبد ترکیبی: "+safe(it.comboBasketTitle) : ""}</div>
              <small>${safe(warranty)}${it.warrantyTerms ? " | " + safe(it.warrantyTerms) : ""}</small>
              ${units.join("<br>")}</td>
            <td>${Number(it.quantity || 0).toLocaleString("fa-IR")}</td>
        <td>${moneyText(it.unitPrice)}</td><td>${moneyText(it.lineTotal)}</td></tr>`;
    }).join("");

    const chequeHtml = cheque ? `<section class="cheque">
      <b>اطلاعات چک</b><p>شماره: ${safe(cheque.chequeNumber)} | بانک: ${safe(cheque.bankName)}</p>
      <p>سررسید: ${dateText(cheque.dueDate)} | وضعیت: ${safe(cheque.status)}</p>
      <p>مبلغ: ${moneyText(cheque.amount)}</p>
      <small>مبلغ چک پس از وصول قطعی، در حساب فروشگاه منظور می‌شود.</small>
    </section>` : "";

    w.document.write(`<!doctype html><html lang="fa" dir="rtl"><head>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>فاکتور ${safe(invoice.orderNumber)} - رادین</title>
      <style>
      @page{size:A4;margin:12mm}*{box-sizing:border-box}
      body{font-family:Tahoma,Arial;color:#29231e;line-height:2;margin:0;padding:20px}
      .sheet{max-width:780px;margin:auto;border:1px solid #e8d9c8;border-top:5px solid #e87524;padding:24px;border-radius:12px}
      header{text-align:center;border-bottom:1px solid #eadfd3;padding-bottom:15px}
      .brand{font-size:30px;font-weight:bold}.muted{color:#887b70;font-size:11px}
      .slogan{color:#8b7562;font-size:13px}.heading{display:inline-block;margin-top:10px;padding:3px 22px;border:1px solid #e87524;border-radius:25px}
      .info{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#faf6f0;padding:13px;margin:18px 0;border-radius:9px;font-size:12px}
      table{width:100%;border-collapse:collapse;font-size:12px}th{background:#302923;color:white}
      th,td{padding:9px 7px;border:1px solid #e8dfd5;text-align:right;vertical-align:top}
      .total{margin-top:16px;padding:13px;background:#fff3e8;border:1px solid #f1c49e;border-radius:9px;font-size:18px;font-weight:bold}
      .cheque,.note{margin-top:15px;padding:13px;border-radius:8px;background:#faf6f0}
      .cheque{border:1px dashed #d7a477}.note{text-align:center;border-right:4px solid #e87524}
      .note p{font-size:12px;margin:5px}.note strong{font-size:16px}
      .identity{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center;gap:14px;margin-top:22px;padding:14px;border:1px solid #e8d9c8;border-radius:10px;text-align:center}
      .seal svg{width:104px;height:104px}.seal small,.signature small,.brand-qr small{display:block;color:#887b70;font-size:10px}
      .sign-line{display:block;height:42px;border-bottom:1px solid #555;margin:8px}.brand-qr img{width:88px;height:88px}.identity-note{font-size:10px;color:#887b70;text-align:center;margin-top:7px}
      footer{text-align:center;margin-top:18px;color:#806d5d;font-size:12px}
      footer b{color:#e87524;font-size:15px}
      @media print{body{padding:0}.sheet{border-radius:0}}
      </style></head><body><div class="sheet">
      <header><div class="brand">رادین</div><div class="slogan">انتخاب هوشمندانه، خرید مطمئن</div>
      <div class="heading">فاکتور فروش حضوری</div></header>
      <section class="info">
      <div>شماره فاکتور: <b>${safe(invoice.orderNumber)}</b></div>
      <div>تاریخ: ${dateText(invoice.createdAt)}</div>
      <div>مشتری: ${safe(invoice.customerName || "مشتری حضوری")}</div>
      <div>نوع فروش: حضوری</div>
      <div>روش پرداخت: ${safe(methods[method] || "—")}</div>
      <div>وضعیت پرداخت: ${safe(invoice.paymentStatus)}</div></section>
      <table><thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5">اقلامی ثبت نشده است.</td></tr>'}</tbody></table>
      <div class="total">مبلغ کل فاکتور: ${moneyText(invoice.totalAmount)}</div>
      ${chequeHtml}
      <section class="note"><strong>از انتخاب شما سپاسگزاریم 🌿</strong>
      <p>اعتماد شما، انگیزه ما برای بهتر بودن است.</p>
      <p><b>یک خرید دیگر، یک قدم نزدیک‌تر به مزایای بیشتر!</b></p>
      <p>در باشگاه مشتریان رادین، خریدهای شما بی‌تأثیر نمی‌مانند.
      با ادامه خرید، تخفیف‌های وفاداری برایتان فعال می‌شود.</p>
      <p>شاید خرید بعدی شما، شروع یک مزیت ویژه باشد!</p></section>
      <section class="identity">
        <div class="seal"><svg viewBox="0 0 160 160" role="img" aria-label="مهر اختصاصی رادین"><circle cx="80" cy="80" r="70" fill="none" stroke="#a85b2b" stroke-width="3"/><circle cx="80" cy="80" r="61" fill="none" stroke="#a85b2b" stroke-width="1.5" stroke-dasharray="3 3"/><text x="80" y="69" text-anchor="middle" font-size="27" font-weight="bold" fill="#a85b2b">رادین</text><path d="M42 82H118" stroke="#a85b2b" stroke-width="1.5"/><text x="80" y="101" text-anchor="middle" font-size="10" fill="#a85b2b">انتخاب هوشمندانه</text><text x="80" y="115" text-anchor="middle" font-size="10" fill="#a85b2b">خرید مطمئن</text></svg><small>مهر اختصاصی فروشگاه</small></div>
        <div class="signature"><b>امضای مسئول مجاز فروش</b><span class="sign-line"></span><small>محل تأیید صادرکننده فاکتور</small></div>
        <div class="brand-qr"><img src="${brandQr}" alt="QR وب‌سایت رسمی رادین"><small>وب‌سایت رسمی رادین</small></div>
      </section>
      <div class="identity-note">QR این سند فقط به وب‌سایت رادین هدایت می‌شود؛ مهر گرافیکی به‌تنهایی امضای الکترونیکی معتبر قانونی محسوب نمی‌شود.</div>
      <footer><b>رادین؛ انتخاب هوشمندانه، خرید مطمئن</b>
      <div>ممنون که ما را برای خریدتان انتخاب کردید.</div></footer>
      </div><script>window.onload=()=>window.print();<\/script></body></html>`);
    w.document.close();
  }


  function renderProducts(filter = "") {
    const q = filter.trim().toLowerCase();
    const rows = products.flatMap(p => p.variants.map(v => ({...v, productName:p.name, brand:p.brand})))
      .filter(v => !q || [v.productName,v.brand,v.title,v.sku,v.barcode].some(x => String(x || "").toLowerCase().includes(q)));

    productBox.innerHTML = rows.map(v => `
      <div class="card">
        <strong>${escapeHtml(v.productName)} ${escapeHtml(v.title)}</strong>
        <div>${moneyText(v.retailPrice)}</div>
        <small>موجودی: ${v.stockQuantity}</small>
        <button class="btn alt" data-pos-add="${escapeHtml(v.id)}">افزودن</button>
      </div>`).join("") || "<p>کالای موجودی پیدا نشد.</p>";
  }

  function renderComboProducts() {
    const rows = comboBaskets.filter(b => b.status === "ACTIVE" && Number(b.availableQuantity) > 0 && Number(b.finalPrice) > 0);
    comboBox.innerHTML = rows.map(b => `<div class="card"><strong>🎁 ${escapeHtml(b.title)}</strong><div>${escapeHtml(b.items.map(i => `${i.productName} ${i.variantTitle} × ${i.quantity}`).join("، "))}</div><div>قیمت سبد: ${moneyText(b.finalPrice)}</div><small>ظرفیت: ${quantity(b.availableQuantity)}</small><button class="btn alt" data-pos-add-combo="${escapeHtml(b.id)}">افزودن سبد</button></div>`).join("") || "<p class=muted>سبد ترکیبی فعالی موجود نیست.</p>";
  }

  function renderCart() {
    let total = 0;
    cartBox.innerHTML = cart.map(item => {
      const price = Number(item.retailPrice);
      const line = price * item.quantity;
      total += line;
      return `<div class="row">
        <span>${item.type === "combo" ? "🎁 سبد ترکیبی: " : ""}${escapeHtml(item.productName || "")}${item.productName ? " - " : ""}${escapeHtml(item.title)}</span>
        <span>${item.quantity} × ${moneyText(price)}</span>
        <button data-pos-minus="${escapeHtml(item.id)}">−</button>
        <button data-pos-plus="${escapeHtml(item.id)}">+</button>
        <button data-pos-remove="${escapeHtml(item.id)}">حذف</button>
      </div>`;
    }).join("") || "<p>سبد خرید خالی است.</p>";
    document.getElementById("posTotal").textContent = "جمع کل: " + moneyText(total);
  }

  try {
    products = await api("/admin/pos/products");
    comboBaskets = [];
    renderProducts();
    renderComboProducts();
  } catch (e) {
    message.textContent = e.message || "دریافت کالاها ناموفق بود.";
  }

  document.getElementById("posSearch").oninput = e => renderProducts(e.target.value);

  comboBox.onclick = e => {
    const button = e.target.closest("[data-pos-add-combo]");
    if (!button) return;
    const b = comboBaskets.find(x => x.id === button.dataset.posAddCombo);
    if (!b || b.status !== "ACTIVE" || Number(b.availableQuantity) < 1) return;
    const used = new Set(cart.filter(x => x.type !== "combo").map(x => x.id));
    for (const row of cart.filter(x => x.type === "combo")) (comboBaskets.find(x => x.id === row.basketId)?.items || []).forEach(i => used.add(i.variantId));
    if (b.items.some(i => used.has(i.variantId))) { message.textContent = "یکی از کالاهای این سبد قبلاً به‌صورت تکی یا در سبد ترکیبی دیگری انتخاب شده است."; return; }
    const id = "combo:" + b.id;
    const old = cart.find(x => x.id === id);
    if (old) { if (old.quantity < Number(b.availableQuantity)) old.quantity++; }
    else cart.push({ id, type:"combo", basketId:b.id, title:b.title, retailPrice:Number(b.finalPrice), quantity:1, stockQuantity:Number(b.availableQuantity) });
    renderCart();
  };

  productBox.onclick = e => {
    const button = e.target.closest("[data-pos-add]");
    if (!button) return;
    const v = products.flatMap(p => p.variants.map(x => ({...x, productName:p.name})))
      .find(x => x.id === button.dataset.posAdd);
    if (!v) return;
    if (cart.some(x => x.type === "combo" && (comboBaskets.find(b => b.id === x.basketId)?.items || []).some(i => i.variantId === v.id))) { message.textContent = "این کالا در یکی از سبدهای ترکیبی انتخاب شده است؛ ابتدا آن سبد را حذف کن."; return; }
    const old = cart.find(x => x.id === v.id);
    if (old) {
      if (old.quantity >= v.stockQuantity) return;
      old.quantity++;
    } else {
      cart.push({...v, quantity:1});
    }
    renderCart();
  };

  cartBox.onclick = e => {
    const plus = e.target.closest("[data-pos-plus]");
    const minus = e.target.closest("[data-pos-minus]");
    const remove = e.target.closest("[data-pos-remove]");
    const id = plus?.dataset.posPlus || minus?.dataset.posMinus || remove?.dataset.posRemove;
    if (!id) return;
    const item = cart.find(x => x.id === id);
    if (!item) return;
    if (plus && item.quantity < item.stockQuantity) item.quantity++;
    if (minus) item.quantity--;
    if (remove || item.quantity <= 0) cart = cart.filter(x => x.id !== id);
    renderCart();
  };

  const method = document.getElementById("posMethod");
  const chequeFields = document.getElementById("posChequeFields");
  method.onchange = () => { chequeFields.hidden = method.value !== "CHEQUE"; };

  document.getElementById("posSubmit").onclick = async () => {
    if (busy) return;
    busy = true;
    message.textContent = "در حال ثبت فروش...";
    try {
      let payload = {
        items: cart.filter(x => x.type !== "combo").map(x => ({variantId:x.id, quantity:x.quantity})),
        comboBaskets: cart.filter(x => x.type === "combo").map(x => ({basketId:x.basketId, quantity:x.quantity})),
        method: method.value
      };
      if (method.value === "CHEQUE") {
        payload.chequeNumber = document.getElementById("posChequeNumber").value.trim();
        payload.bankName = document.getElementById("posBankName").value.trim();
        payload.issuerName = document.getElementById("posIssuerName").value.trim();
        payload.chequeDueDate = document.getElementById("posChequeDate").value;
      }
      let pending = posPendingRequest;
      try {
        const saved = localStorage.getItem("radin-pos-pending-sale");
        if (saved) pending = JSON.parse(saved);
      } catch (_) {}

      if (!cart.length) {
        if (!pending?.payload) {
          message.textContent = "سبد فروش خالی است.";
          return;
        }
        payload = pending.payload;
      } else if (pending && JSON.stringify(pending.payload) !== JSON.stringify(payload)) {
        message.textContent = "یک فروش قبلی هنوز تعیین تکلیف نشده؛ برای تلاش مجدد همان اقلام را انتخاب کن.";
        return;
      }

      if (!pending) {
        const key = globalThis.crypto?.randomUUID?.() ||
          ("pos-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
        pending = { key, payload };
      }
      posPendingRequest = pending;
      try { localStorage.setItem("radin-pos-pending-sale", JSON.stringify(pending)); } catch (_) {}
      payload.idempotencyKey = pending.key;

      const result = await api("/admin/pos/sales", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(payload)
      });
      posPendingRequest = null;
      try { localStorage.removeItem("radin-pos-pending-sale"); } catch (_) {}
      cart = [];
      renderCart();
      document.getElementById("posInvoiceNumber").value = result.orderNumber;
    message.textContent = "فروش ثبت شد؛ در حال آماده‌سازی فاکتور...";
    try {
      lastInvoice = await api("/admin/pos/sales/" + encodeURIComponent(result.orderNumber));
      message.innerHTML = "فاکتور " + escapeHtml(result.orderNumber) +
        " ثبت شد. مبلغ: " + moneyText(result.totalAmount) +
        ' <button type="button" class="btn" id="posPrintLast">چاپ فاکتور / ذخیره PDF</button>';
      document.getElementById("posPrintLast").onclick = () => void printPosInvoice(lastInvoice);
    } catch (_) {
      message.textContent = "فروش ثبت شد؛ برای چاپ، شماره فاکتور را در بخش بازیابی جست‌وجو کن.";
    }
    } catch (e) {
      message.textContent = e.message || "ثبت فروش انجام نشد.";
    } finally {
      busy = false;
    }
  };

  document.getElementById("posFindInvoice").onclick = async () => {
    const number = document.getElementById("posInvoiceNumber").value.trim();
    if (!number) return;
    const box = document.getElementById("posInvoiceResult");
    box.textContent = "در حال جست‌وجو...";
    try {
      const invoice = await api("/admin/pos/sales/" + encodeURIComponent(number));
      lastInvoice = invoice;
      box.innerHTML = `<h4>فاکتور ${escapeHtml(invoice.orderNumber)}</h4>
        <p>وضعیت پرداخت: ${escapeHtml(invoice.paymentStatus)}</p>
        <p>مبلغ کل: ${moneyText(invoice.totalAmount)}</p>
        ${invoice.items.map(x => `<p>${escapeHtml(x.productTitle)} - ${escapeHtml(x.variantTitle)} | ${x.quantity} عدد | ${moneyText(x.lineTotal)}</p>`).join("")}
        ${invoice.cheques.map(x => `<p>چک ${escapeHtml(x.chequeNumber)} - ${escapeHtml(x.bankName)} - ${escapeHtml(x.status)}</p>`).join("")}
        <button type="button" class="btn" id="posPrintFound">چاپ فاکتور / ذخیره PDF</button>`;
      document.getElementById("posPrintFound").onclick = () => printPosInvoice(lastInvoice);
    } catch (e) {
      box.textContent = e.message || "فاکتور پیدا نشد.";
    }
  };

  renderCart();
}


// Radin chart of accounts UI
async function chartOfAccountsPage() {
  const main = document.getElementById("main");
  if (!main) return;

  main.innerHTML = `
    <section class="finance-report-panel">
      <div class="finance-report-head">
        <div>
          <h2>کدینگ حسابداری رادین</h2>
          <p>مدیریت حساب‌های اصلی و زیرحساب‌های دفتر کل</p>
        </div>
        <button type="button" class="btn alt" id="chartReload">به‌روزرسانی</button><button type="button" class="btn alt" id="chartTrialBtn" ${currentStaff?.role==="OWNER"?"":"hidden"}>تراز آزمایشی</button>
      </div>

      <form id="chartCreateForm" class="finance-report-filters" ${currentStaff?.role==="OWNER"?"":"hidden"}>
        <label>کد حساب<input id="chartCode" inputmode="numeric" maxlength="12" required placeholder="مثلاً 1011"></label>
        <label>نام حساب<input id="chartName" maxlength="120" required placeholder="نام حساب"></label>
        <label>نوع حساب
          <select id="chartType" required>
            <option value="ASSET">دارایی</option>
            <option value="LIABILITY">بدهی</option>
            <option value="EQUITY">حقوق مالکانه</option>
            <option value="REVENUE">درآمد</option>
            <option value="EXPENSE">هزینه</option>
          </select>
        </label>
        <label>ماهیت
          <select id="chartBalance">
            <option value="DEBIT">بدهکار</option>
            <option value="CREDIT">بستانکار</option>
          </select>
        </label>
        <label>حساب والد
          <select id="chartParent"><option value="">حساب اصلی</option></select>
        </label>
        <label>توضیحات<input id="chartDescription" maxlength="500" placeholder="اختیاری"></label>
        <button class="btn" type="submit">ثبت حساب جدید</button>
      </form>

      <div class="finance-report-filters">
        <label>جست‌وجوی حساب
          <input id="chartSearch" placeholder="کد یا نام حساب">
        </label>
        <span id="chartMessage" role="status"></span>
      </div>

      <div style="overflow-x:auto">
        <table class="finance-report-table" style="width:100%">
          <thead><tr>
            <th>کد</th><th>نام حساب</th><th>نوع</th>
            <th>ماهیت</th><th>حساب والد</th><th>وضعیت</th>
            <th>زیرحساب</th><th>گردش سند</th><th>عملیات</th>
          </tr></thead>
          <tbody id="chartRows"><tr><td colspan="9">در حال بارگذاری...</td></tr></tbody>
        </table>
      </div>

      <section id="chartTrialPanel" hidden style="margin-top:24px">
        <h3>تراز آزمایشی دفتر کل</h3>
        <div class="finance-report-filters">
          <label>از تاریخ<input type="date" id="trialFrom"></label>
          <label>تا تاریخ<input type="date" id="trialTo"></label>
          <button type="button" class="btn" id="trialRefresh">تهیه گزارش</button>
        </div>
        <p id="trialStatus" role="status"></p>
        <div style="overflow-x:auto">
          <table class="finance-report-table" style="width:100%">
            <thead><tr>
              <th>کد</th><th>حساب</th>
              <th>افتتاحیه بدهکار</th><th>افتتاحیه بستانکار</th>
              <th>گردش بدهکار</th><th>گردش بستانکار</th>
              <th>پایان دوره بدهکار</th><th>پایان دوره بستانکار</th>
            </tr></thead>
            <tbody id="trialRows"></tbody>
            <tfoot id="trialTotals"></tfoot>
          </table>
        </div>
      </section>
      <p class="muted">حساب‌های دارای سابقه سند حذف نمی‌شوند؛ تغییر کد و ساختار حساب‌های سیستمی نیز از این صفحه مجاز نیست.</p>
    </section>
  `;

  const $c = id => document.getElementById(id);
  const typeNames = {
    ASSET:"دارایی", LIABILITY:"بدهی", EQUITY:"حقوق مالکانه",
    REVENUE:"درآمد", EXPENSE:"هزینه"
  };
  let allAccounts = [];

  async function loadAccounts(query = "") {
    const data = await api("/admin/finance/chart-of-accounts" +
      (query ? "?q=" + encodeURIComponent(query) : ""));
    allAccounts = data.accounts || [];

    $c("chartParent").innerHTML =
      '<option value="">حساب اصلی</option>' +
      allAccounts.filter(a => a.isActive).map(a =>
        `<option value="${esc(a.id)}">${esc(a.code)} - ${esc(a.name)}</option>`
      ).join("");

    $c("chartRows").innerHTML = allAccounts.length ? allAccounts.map(a => `
      <tr>
        <td>${esc(a.code)}</td>
        <td>${esc(a.name)}${a.isSystem ? ' <small>سیستمی</small>' : ''}</td>
        <td>${typeNames[a.type] || esc(a.type)}</td>
        <td>${a.normalBalance === "DEBIT" ? "بدهکار" : "بستانکار"}</td>
        <td>${a.parent ? esc(a.parent.code + " - " + a.parent.name) : "—"}</td>
        <td>${a.isActive ? "فعال" : "غیرفعال"}</td>
        <td>${quantity(a._count?.children || 0)}</td>
        <td>${quantity(a._count?.journalLines || 0)}</td>
        <td>${currentStaff?.role==="OWNER" ? `<button type="button" class="btn alt chartEdit" data-id="${esc(a.id)}">ویرایش نام</button>` : '<small class="muted">فقط مشاهده</small>'}</td>
      </tr>
    `).join("") : '<tr><td colspan="9">حسابی پیدا نشد.</td></tr>';

    document.querySelectorAll(".chartEdit").forEach(btn => {
      btn.onclick = async () => {
        const account = allAccounts.find(a => a.id === btn.dataset.id);
        if (!account) return;
        const name = prompt("نام جدید حساب:", account.name);
        if (name === null) return;
        const description = prompt("توضیحات حساب:", account.description || "");
        if (description === null) return;
        try {
          await api("/admin/finance/chart-of-accounts/" + encodeURIComponent(account.id), {
            method:"PATCH",
            body:JSON.stringify({name,description})
          });
          $c("chartMessage").textContent = "حساب ویرایش شد.";
          await loadAccounts($c("chartSearch").value.trim());
        } catch(e) {
          $c("chartMessage").textContent = e.message;
        }
      };
    });
  }

  $c("chartCreateForm").onsubmit = async e => {
    e.preventDefault();
    const body = {
      code:$c("chartCode").value.trim(),
      name:$c("chartName").value.trim(),
      type:$c("chartType").value,
      normalBalance:$c("chartBalance").value,
      parentId:$c("chartParent").value || null,
      description:$c("chartDescription").value.trim() || null
    };
    try {
      await api("/admin/finance/chart-of-accounts", {
        method:"POST", body:JSON.stringify(body)
      });
      $c("chartMessage").textContent = "حساب جدید ثبت شد.";
      e.target.reset();
      await loadAccounts($c("chartSearch").value.trim());
    } catch(err) {
  async function loadTrialBalance() {
    const panel = $c("chartTrialPanel");
    panel.hidden = false;
    $c("trialStatus").textContent = "در حال تهیه گزارش...";
    const params = new URLSearchParams();
    if ($c("trialFrom").value) params.set("from", $c("trialFrom").value);
    if ($c("trialTo").value) params.set("to", $c("trialTo").value);

    try {
      const data = await api("/admin/finance/trial-balance" +
        (params.toString() ? "?" + params.toString() : ""));
      const rows = data.rows || [];
      $c("trialRows").innerHTML = rows.map(r => `
        <tr>
          <td>${esc(r.code)}</td><td>${esc(r.name)}</td>
          <td>${money(r.openingDebitBalance)}</td>
          <td>${money(r.openingCreditBalance)}</td>
          <td>${money(r.debit)}</td><td>${money(r.credit)}</td>
          <td>${money(r.debitBalance)}</td>
          <td>${money(r.creditBalance)}</td>
        </tr>
      `).join("") || '<tr><td colspan="8">حسابی برای گزارش وجود ندارد.</td></tr>';

      const t = data.totals;
      $c("trialTotals").innerHTML = `<tr>
        <th colspan="2">جمع کل</th>
        <th>${money(t.openingDebitBalance)}</th>
        <th>${money(t.openingCreditBalance)}</th>
        <th>${money(t.debit)}</th><th>${money(t.credit)}</th>
        <th>${money(t.debitBalance)}</th>
        <th>${money(t.creditBalance)}</th>
      </tr>`;
      $c("trialStatus").textContent = t.balanced
        ? "جمع بدهکار و بستانکار برابر است."
        : "هشدار: جمع بدهکار و بستانکار برابر نیست؛ اسناد دفتر کل باید بررسی شوند.";
    } catch (e) {
      $c("trialStatus").textContent = e.message || "تهیه گزارش ناموفق بود.";
    }
  }

        $c("trialStatus").textContent = e.message || "تهیه گزارش ناموفق بود.";
    }
  }

  $c("chartTrialBtn").onclick = loadTrialBalance;
  $c("trialRefresh").onclick = loadTrialBalance;

  $c("chartReload").onclick = () => loadAccounts($c("chartSearch").value.trim())
    .catch(e => $c("chartMessage").textContent = e.message);
  $c("chartSearch").oninput = () => loadAccounts($c("chartSearch").value.trim())
    .catch(e => $c("chartMessage").textContent = e.message);

  await loadAccounts();
}


// Radin official financial statements
async function financialStatementsPage() {
  const main = document.getElementById("main");
  if (!main) return;

  main.innerHTML = `
    <section class="finance-report-panel">
      <div class="finance-report-head">
        <div>
          <h2>صورت‌های مالی رادین</h2>
          <p>گزارش رسمی بر پایه اسناد ثبت‌شده دفتر کل دوطرفه</p>
        </div>
        <button class="btn alt" id="statementsRefresh">به‌روزرسانی</button>
      </div>
      <div class="finance-report-filters">
        <label>از تاریخ سود و زیان
          <input type="date" id="statementsFrom">
        </label>
        <label>تا تاریخ / تاریخ ترازنامه
          <input type="date" id="statementsTo">
        </label>
        <button class="btn" id="statementsRun">نمایش صورت‌های مالی</button>
      </div>
      <div id="statementsMessage" class="muted">برای دریافت گزارش، تاریخ را انتخاب کنید یا نمایش گزارش را بزنید.</div>
      <section class="radin-statement-analytics" aria-label="تحلیل تصویری صورت‌های مالی">
        <article class="radin-statement-chart">
          <h3>ترکیب سود و زیان دوره</h3>
          <p>مقایسه درآمد، هزینه و نتیجه خالص بر اساس دفتر کل</p>
          <div id="statementProfitChart" class="radin-statement-bars"><span class="muted">در انتظار داده‌ها...</span></div>
        </article>
        <article class="radin-statement-chart">
          <h3>ساختار مالی در تاریخ گزارش</h3>
          <p>مقایسه دارایی‌ها، بدهی‌ها و حقوق مالکانه</p>
          <div id="statementBalanceChart" class="radin-statement-bars"><span class="muted">در انتظار داده‌ها...</span></div>
        </article>
      </section>
      <section class="panel">
        <h3>صورت سود و زیان</h3>
        <div class="finance-report-summary" id="statementsProfitSummary"></div>
        <div style="overflow-x:auto">
          <table class="admin-table">
            <thead><tr><th>کد حساب</th><th>عنوان حساب</th><th>نوع</th><th>مبلغ دوره (تومان)</th></tr></thead>
            <tbody id="statementsProfitRows"></tbody>
          </table>
        </div>
      </section>
      <section class="panel">
        <h3>ترازنامه</h3>
        <div class="finance-report-summary" id="statementsBalanceSummary"></div>
        <div id="statementsBalanceStatus"></div>
        <div style="overflow-x:auto">
          <table class="admin-table">
            <thead><tr><th>کد حساب</th><th>عنوان حساب</th><th>نوع</th><th>مانده تا تاریخ گزارش (تومان)</th></tr></thead>
            <tbody id="statementsBalanceRows"></tbody>
          </table>
        </div>
      </section>
    </section>`;

  const el = id => document.getElementById(id);
  const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const money = value => new Intl.NumberFormat("fa-IR").format(BigInt(value || 0)) + " تومان";
  const typeNames = {
    ASSET:"دارایی", LIABILITY:"بدهی", EQUITY:"حقوق مالکانه",
    REVENUE:"درآمد", EXPENSE:"هزینه"
  };

  async function load() {
    const from = el("statementsFrom").value;
    const to = el("statementsTo").value;
    if (from && to && from > to) {
      el("statementsMessage").textContent = "تاریخ شروع نباید بعد از تاریخ پایان باشد.";
      return;
    }
    el("statementsMessage").textContent = "در حال دریافت اطلاعات دفتر کل...";
    el("statementsRun").disabled = true;
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const data = await api("/admin/finance/statements" + (params.size ? "?" + params.toString() : ""));
      const pl = data.profitLoss;
      const bs = data.balanceSheet;
      const postedEntryCount = Number(data.postedEntryCount || 0);

      el("statementsProfitSummary").innerHTML = `
        <div class="panel"><small>کل درآمد خالص</small><h3>${money(pl.revenue)}</h3></div>
        <div class="panel"><small>کل هزینه‌ها</small><h3>${money(pl.expenses)}</h3></div>
        <div class="panel"><small>سود / زیان خالص دوره</small><h3>${money(pl.netProfit)}</h3></div>`;

      const magnitude = value => {
        const amount = BigInt(value || 0);
        return amount < 0n ? -amount : amount;
      };
      const chartBar = (label, value, max, tone) => {
        const amount = BigInt(value || 0);
        const absolute = magnitude(amount);
        const ceiling = BigInt(max || 0);
        const width = ceiling > 0n ? Math.max(absolute > 0n ? 1 : 0, Number(absolute * 1000n / ceiling) / 10) : 0;
        return '<div class="radin-statement-bar-row"><div><span>'+safe(label)+'</span><strong>'+money(amount)+'</strong></div><div class="radin-statement-bar-track"><i class="'+tone+'" style="width:'+width+'%"></i></div></div>';
      };
      const profitItems = [
        ["درآمد",pl.revenue,"income"],
        ["هزینه",pl.expenses,"expense"],
        ["سود خالص",pl.netProfit,"result"]
      ];
      const profitMax = profitItems.reduce((m,x)=>magnitude(x[1])>m?magnitude(x[1]):m,0n);
      el("statementProfitChart").innerHTML = profitItems.map(x=>chartBar(x[0],x[1],profitMax,x[2])).join("");
      const balanceItems = [
        ["دارایی",bs.assets,"asset"],
        ["بدهی",bs.liabilities,"liability"],
        ["حقوق مالکانه",bs.totalEquity,"equity"]
      ];
      const balanceMax = balanceItems.reduce((m,x)=>BigInt(x[1]||0)>m?BigInt(x[1]||0):m,0n);
      el("statementBalanceChart").innerHTML = balanceItems.map(x=>chartBar(x[0],x[1],balanceMax,x[2])).join("");

            el("statementsProfitRows").innerHTML = pl.rows.length
        ? pl.rows.map(r => `<tr><td>${safe(r.code)}</td><td>${safe(r.name)}</td><td>${typeNames[r.type] || safe(r.type)}</td><td>${money(r.amount)}</td></tr>`).join("")
        : '<tr><td colspan="4">در این بازه سند درآمد یا هزینه‌ای ثبت نشده است.</td></tr>';

      el("statementsBalanceSummary").innerHTML = `
        <div class="panel"><small>جمع دارایی‌ها</small><h3>${money(bs.assets)}</h3></div>
        <div class="panel"><small>جمع بدهی‌ها</small><h3>${money(bs.liabilities)}</h3></div>
        <div class="panel"><small>حقوق مالکانه با سود انباشته</small><h3>${money(bs.totalEquity)}</h3></div>
        <div class="panel"><small>بدهی و حقوق مالکانه</small><h3>${money(bs.liabilitiesAndEquity)}</h3></div>
        <div class="panel"><small>تعداد اسناد قطعی دفتر کل</small><h3>${new Intl.NumberFormat("fa-IR").format(postedEntryCount)}</h3></div>`;
      el("statementsBalanceRows").innerHTML = bs.rows.length
        ? bs.rows.map(r => `<tr><td>${safe(r.code)}</td><td>${safe(r.name)}</td><td>${typeNames[r.type] || safe(r.type)}</td><td>${money(r.balance)}</td></tr>`).join("")
        : '<tr><td colspan="4">مانده‌ای برای نمایش وجود ندارد.</td></tr>';

      el("statementsBalanceStatus").innerHTML = !postedEntryCount
        ? '<div class="radin-statement-balance-check warning"><strong>هنوز سند حسابداری قطعی ثبت نشده است</strong><span>تراز صفر به‌تنهایی به معنای تأیید صحت حسابداری نیست؛ مانده‌های افتتاحیه و اسناد اولیه باید ثبت و تطبیق شوند.</span></div>'
        : bs.balanced
          ? '<div class="radin-statement-balance-check good"><strong>تراز حسابداری برقرار است</strong><span>جمع دارایی‌ها با مجموع بدهی‌ها و حقوق مالکانه برابر است.</span></div>'
          : '<div class="radin-statement-balance-check warning"><strong>اختلاف در ترازنامه</strong><span>اختلاف تراز: '+money(bs.difference)+'؛ اسناد و مانده‌های افتتاحیه باید بررسی شوند.</span></div>';
      /* balance status rendered above; legacy block replaced */

      el("statementsMessage").textContent =
        `گزارش دریافت شد؛ ${new Intl.NumberFormat("fa-IR").format(postedEntryCount)} سند قطعی در دفتر کل. سود و زیان: ${from || "ابتدای سوابق"} تا ${to || "آخرین سند"}؛ ترازنامه تا ${to || "آخرین سند ثبت‌شده"}.`;
    } catch (error) {
      el("statementsMessage").textContent = "دریافت صورت‌های مالی ناموفق بود: " + (error.message || "خطای نامشخص");
    } finally {
      el("statementsRun").disabled = false;
    }
  }

  el("statementsRun").onclick = load;
  el("statementsRefresh").onclick = load;
  await load();
}


function clubAdminPaginationMarkup(meta) {
  const page = meta || {};
  const current = Math.max(1, Number(page.page) || 1);
  const pages = Math.max(0, Number(page.totalPages) || 0);
  const total = Math.max(0, Number(page.total) || 0);
  return `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0">
    <span class="muted">صفحه ${current} از ${pages} · مجموع ${total} مورد</span>
    <div class="row" style="gap:8px">
      <button class="btn alt" type="button" data-club-page="prev" ${!page.hasPrevious ? "disabled" : ""}>قبلی</button>
      <button class="btn alt" type="button" data-club-page="next" ${!page.hasNext ? "disabled" : ""}>بعدی</button>
    </div>
  </div>`;
}

async function weeklyAppreciationPage() {
  const main = document.getElementById("main");
  const escWeekly = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[char]));
  main.innerHTML = `
    <section class="panel">
      <h2>قدردانی هفتگی همراهان رادین</h2>
      <p class="muted">این بخش برای معرفی مشارکت‌های ارزشمند است. فقط پیام‌هایی نمایش داده می‌شوند که صاحب پیام درخواست انتشار عمومی داده و مدیریت نیز آن را تأیید کرده باشد. نام کامل یا شماره تماس مشتری در این صفحه نمایش داده نمی‌شود.</p>
      <div class="toolbar">
        <button class="btn alt" id="waReload">به‌روزرسانی نامزدهای مجاز</button>
        <span class="muted" id="waCount">در حال دریافت...</span>
      </div>
      <div id="waCandidates">در حال دریافت پیام‌های واجد شرایط...</div>
    </section>
    <section class="panel">
      <h3>ساخت معرفی هفته</h3>
      <p class="muted">نام نمایشی را فقط با رضایت روشن همان عضو وارد کن. پاسخ‌های ارزشمند در این نسخه دستی ثبت می‌شوند، چون منبع نظرات هنوز رضایت انتشار نام را جداگانه ثبت نمی‌کند. هدیه را فقط پس از بررسی موجودی واقعی و بودجه ثبت کن. انتشار عمومی پیش‌فرض خاموش است.</p>
      <form id="waForm">
        <label>دسته قدردانی</label>
        <select id="waCategory">
          <option value="BEST_SUGGESTION">پیشنهاد برتر هفته</option>
          <option value="HELPFUL_PARTICIPATION">مشارکت مفید هفته</option>
          <option value="BEST_ANSWER">پاسخ ارزشمند هفته</option>
        </select>
        <label>نام نمایشی مورد تأیید عضو</label>
        <input id="waDisplayName" maxlength="60" required placeholder="نام یا شناسه‌ای که خود عضو تأیید کرده">
        <label>شرح کوتاه مشارکت</label>
        <textarea id="waContribution" rows="3" maxlength="700" required placeholder="بدون اطلاعات خصوصی یا شماره تماس"></textarea>
        <label>هدیه یا قدردانی واقعی (اختیاری)</label>
        <input id="waGift" maxlength="160" placeholder="فقط هدیه‌ای که موجودی و بودجه‌اش تأیید شده">
        <label>متن معرفی نهایی</label>
        <textarea id="waBody" rows="5" minlength="10" maxlength="12000" required></textarea>
        <div class="toolbar">
          <label><input id="waConsent" type="checkbox" required> رضایت انتشار همین نام نمایشی و مشارکت را از عضو گرفته‌ام.</label>
          <label><input id="waGiftConfirmed" type="checkbox"> موجودی و بودجه هدیه را بررسی و تأیید کرده‌ام (در صورت ثبت هدیه).</label>
          <label><input id="waFeatured" type="checkbox"> نمایش به‌عنوان مطلب ویژه</label>
        </div>
        <label>وضعیت انتشار</label>
        <select id="waStatus"><option value="DRAFT">پیش‌نویس (پیشنهادی)</option><option value="PUBLISHED">انتشار عمومی</option></select>
        <div class="toolbar">
          <button class="btn" type="submit">ذخیره معرفی هفته</button>
          <button class="btn alt" type="button" id="waReset">پاک‌کردن فرم</button>
        </div>
        <p id="waMessage" class="muted" aria-live="polite"></p>
      </form>
    </section>
    <section class="panel">
      <h3>معرفی‌های هفتگی قبلی</h3>
      <div id="waPublished">در حال دریافت...</div>
    </section>`;
  const el = id => document.getElementById(id);
  const categoryLabel = value => ({ BEST_SUGGESTION:"پیشنهاد برتر هفته", HELPFUL_PARTICIPATION:"مشارکت مفید هفته", BEST_ANSWER:"پاسخ ارزشمند هفته" }[value] || "منتخب هفته");
  const makeBody = () => {
    const name = el("waDisplayName").value.trim();
    const contribution = el("waContribution").value.trim();
    const gift = el("waGift").value.trim();
    return `🌟 ${categoryLabel(el("waCategory").value)}\n\nاز همراهی ${name} عزیز سپاسگزاریم.\n\n${contribution}${gift ? `\n\n🎁 قدردانی رادین: ${gift}` : ""}\n\n«انتخاب هوشمندانه، خرید مطمئن»`;
  };
  let candidatePage = 1;
  const candidatePageSize = 50;
  let currentCandidates = [];
  const loadCandidates = async () => {
    el("waCandidates").textContent = "در حال دریافت...";
    try {
      const result = await api(`/admin/club/feedback?feedbackPage=${candidatePage}&feedbackPageSize=${candidatePageSize}`);
      const items = (result.items || []).filter(item =>
        item.wantsPublic === true && item.publicApproved === true &&
        item.status === "ANSWERED" && ["SUGGESTION","IDEA"].includes(item.category)
      );
      currentCandidates = items;
      const pagination = result.pagination || {};
      const pageNav = Number(pagination.totalPages) > 1 ? `
        <div class="toolbar" style="justify-content:space-between;align-items:center">
          <span class="muted">صفحه ${pagination.page || candidatePage} از ${pagination.totalPages}</span>
          <span>
            <button class="btn alt" type="button" data-wa-page="prev" ${!pagination.hasPrevious ? "disabled" : ""}>قبلی</button>
            <button class="btn alt" type="button" data-wa-page="next" ${!pagination.hasNext ? "disabled" : ""}>بعدی</button>
          </span>
        </div>` : "";
      el("waCount").textContent = `در این صفحه ${items.length} پیام دارای رضایت و تأیید انتشار`;
      el("waCandidates").innerHTML = (items.length ? items.map(item => `
        <article class="card" style="margin:10px 0;padding:14px">
          <strong>${escWeekly(item.title)}</strong>
          <p class="muted">${item.category === "SUGGESTION" ? "پیشنهاد" : "ایده"} · پاسخ‌داده‌شده و مجاز برای انتشار</p>
          <p>${escWeekly(String(item.body || "").slice(0,360))}</p>
          <button class="btn alt" type="button" data-wa-select="${escWeekly(item.id)}">استفاده به‌عنوان نامزد</button>
        </article>`).join("") : "<p class='muted'>در این صفحه پیام واجد شرایطی نیست. برای بررسی صفحه‌های دیگر از دکمه‌های صفحه‌بندی استفاده کن.</p>") + pageNav;
    } catch (error) {
      el("waCandidates").textContent = error.message || "دریافت نامزدها انجام نشد.";
      el("waCount").textContent = "خطا در دریافت";
    }
  };
  let previousPage = 1;
  const previousPageSize = 50;
  const loadPrevious = async () => {
    try {
      const result = await api(`/admin/club/content?contentPage=${previousPage}&contentPageSize=${previousPageSize}`);
      const items = (result.items || []).filter(item => item.type === "WEEKLY_SPOTLIGHT");
      const pagination = result.pagination || {};
      const pageNav = Number(pagination.totalPages) > 1 ? `
        <div class="toolbar" style="justify-content:space-between;align-items:center">
          <span class="muted">صفحه ${pagination.page || previousPage} از ${pagination.totalPages}</span>
          <span>
            <button class="btn alt" type="button" data-wa-history-page="prev" ${!pagination.hasPrevious ? "disabled" : ""}>قبلی</button>
            <button class="btn alt" type="button" data-wa-history-page="next" ${!pagination.hasNext ? "disabled" : ""}>بعدی</button>
          </span>
        </div>` : "";
      el("waPublished").innerHTML = (items.length ? items.map(item => `
        <article class="card" style="margin:8px 0;padding:12px">
          <strong>${escWeekly(item.title)}</strong>
          <p class="muted">${item.status === "PUBLISHED" ? "منتشرشده" : item.status === "ARCHIVED" ? "آرشیو" : "پیش‌نویس"} · ${item.publishedAt ? new Date(item.publishedAt).toLocaleDateString("fa-IR") : "هنوز منتشر نشده"}</p>
          <p>${escWeekly(item.summary || "")}</p>
          <button class="btn alt" type="button" data-wa-audit="${escWeekly(item.id)}">مشاهده سوابق تأیید</button>
          <div class="muted" data-wa-audit-host="${escWeekly(item.id)}" hidden></div>
        </article>`).join("") : "<p class='muted'>در این صفحه معرفی هفتگی وجود ندارد.</p>") + pageNav;
    } catch (error) { el("waPublished").textContent = error.message || "دریافت سوابق انجام نشد."; }
  };
  el("waPublished").addEventListener("click", async event => {
    const pageButton = event.target.closest("[data-wa-history-page]");
    if (pageButton && !pageButton.disabled) {
      previousPage = Math.max(1, previousPage + (pageButton.dataset.waHistoryPage === "next" ? 1 : -1));
      loadPrevious();
      return;
    }
    const button = event.target.closest("[data-wa-audit]");
    if (!button) return;
    const contentId = button.dataset.waAudit;
    const host = el("waPublished").querySelector(`[data-wa-audit-host="${contentId}"]`);
    if (!host) return;
    host.hidden = false;
    host.textContent = "در حال دریافت سوابق تأیید...";
    button.disabled = true;
    try {
      const result = await api(`/admin/club/content/${encodeURIComponent(contentId)}/audit`);
      const actionLabels = { CREATED: "ایجاد معرفی", UPDATED: "ویرایش معرفی", PUBLISHED: "انتشار عمومی", ARCHIVED: "آرشیو معرفی" };
      const items = result.items || [];
      host.innerHTML = items.length ? items.map(entry => `
        <div class="notice" style="margin-top:8px;padding:10px">
          <strong>${escWeekly(actionLabels[entry.action] || entry.action)}</strong>
          <p class="muted">${escWeekly(entry.staff?.fullName || "مدیر")} · ${entry.createdAt ? new Date(entry.createdAt).toLocaleString("fa-IR") : "زمان نامشخص"}</p>
          <p class="muted">رضایت انتشار: ${entry.consentConfirmed ? "تأیید شد" : "تأیید نشده"} · تأیید هدیه: ${entry.giftConfirmed ? "تأیید شد" : "تأیید نشده"}</p>
          ${entry.giftDescription ? `<p>هدیه ثبت‌شده: ${escWeekly(entry.giftDescription)}</p>` : ""}
        </div>`).join("") : "<p class='muted'>هنوز سابقه تأییدی ثبت نشده است.</p>";
    } catch (error) {
      host.textContent = error.message || "دریافت سوابق تأیید انجام نشد.";
    } finally {
      button.disabled = false;
    }
  });
  el("waCandidates").addEventListener("click", event => {
    const pageButton = event.target.closest("[data-wa-page]");
    if (pageButton && !pageButton.disabled) {
      candidatePage = Math.max(1, candidatePage + (pageButton.dataset.waPage === "next" ? 1 : -1));
      loadCandidates();
      return;
    }
    const selectButton = event.target.closest("[data-wa-select]");
    if (!selectButton) return;
    const item = currentCandidates.find(candidate => candidate.id === selectButton.dataset.waSelect);
    if (!item) return;
    el("waContribution").value = "";
    el("waMessage").textContent = "نامزد انتخاب شد. متن خام پیام کپی نمی‌شود؛ خلاصه‌ای عمومی و بدون اطلاعات خصوصی بنویس و نام نمایشی را فقط با رضایت عضو وارد کن.";
    if (el("waDisplayName").value.trim()) el("waBody").value = makeBody();
  });
  ["waDisplayName","waContribution","waGift","waCategory"].forEach(id => {
    el(id).addEventListener("input", () => { if (el("waDisplayName").value.trim() && el("waContribution").value.trim()) el("waBody").value = makeBody(); });
    el(id).addEventListener("change", () => { if (el("waDisplayName").value.trim() && el("waContribution").value.trim()) el("waBody").value = makeBody(); });
  });
  el("waForm").addEventListener("submit", async event => {
    event.preventDefault();
    const message = el("waMessage");
    const gift = el("waGift").value.trim();
    if (gift && !el("waGiftConfirmed").checked) {
      message.textContent = "برای ثبت هدیه، ابتدا موجودی واقعی و بودجه آن را تأیید کن.";
      return;
    }
    if (!el("waConsent").checked) {
      message.textContent = "بدون تأیید رضایت عضو، امکان ثبت معرفی وجود ندارد.";
      return;
    }
    try {
      const name = el("waDisplayName").value.trim();
      const contribution = el("waContribution").value.trim();
      const body = el("waBody").value.trim() || makeBody();
      const category = el("waCategory").value;
      const result = await api("/admin/club/content", {
        method: "POST",
        body: JSON.stringify({
          title: `${categoryLabel(category)} — ${name}`,
          summary: contribution.slice(0,500),
          body,
          type: "WEEKLY_SPOTLIGHT",
          status: el("waStatus").value,
          audience: "ALL",
          featured: el("waFeatured").checked,
          consentConfirmed: el("waConsent").checked,
          giftDescription: gift || null,
          giftConfirmed: !gift || el("waGiftConfirmed").checked,
          sourceName: "باشگاه مشتریان رادین",
          sourceUrl: null,
          imageUrl: null,
          scheduledAt: null,
          expiresAt: null
        })
      });
      message.textContent = result.message || "معرفی هفته ذخیره شد.";
      el("waForm").reset();
      await loadPrevious();
    } catch (error) {
      message.textContent = error.message || "ذخیره معرفی هفته انجام نشد.";
    }
  });
  el("waReset").onclick = () => { el("waForm").reset(); el("waMessage").textContent = ""; };
  el("waReload").onclick = loadCandidates;
  await Promise.all([loadCandidates(), loadPrevious()]);
}


async function clubContentPage() {
  const main = document.getElementById("main");
  let editingId = null;
  let page = 1;
  const pageSize = 25;
  const types = {
    NEWS:"خبر فناوری", ARTICLE:"مقاله", GUIDE:"راهنمای خرید", ADVERTISEMENT:"تبلیغات", WEEKLY_SPOTLIGHT:"قهرمانان و منتخب‌های هفته",
    TIP:"نکته کاربردی", GADGET:"معرفی گجت", OFFER:"پیشنهاد ویژه",
    AUTO_NEWS:"خبر فناوری خودکار", AUTO_GADGET:"معرفی محصول خودکار", AUTO_TIP:"نکته روزانه خودکار"
  };
  const statuses = {
    DRAFT:"پیش‌نویس", SCHEDULED:"زمان‌بندی‌شده",
    PUBLISHED:"منتشرشده", ARCHIVED:"آرشیو"
  };
  const dateValue = value => value ? new Date(value).toISOString().slice(0,16) : "";
  main.innerHTML = `
    <section class="panel">
      <h2>مدیریت محتوای باشگاه رادین</h2>
      <p class="muted">مطالب را ثبت کن، پیش‌نمایش بگیر و پس از تأیید منتشر یا زمان‌بندی کن. برای «قهرمانان هفته»، فقط نام نمایشی با رضایت عضو و پس از تأیید مدیریت منتشر شود؛ نوع مشارکت و هدیه واقعی را شفاف ثبت کن.</p>
      <form id="clubContentForm">
        <label>عنوان مطلب</label><input id="ccTitle" required minlength="3" maxlength="160">
        <label>نوع محتوا</label>
        <select id="ccType">
          ${Object.entries(types).filter(([k])=>!k.startsWith("AUTO_")).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}
        </select>
        <label>خلاصه کوتاه</label><textarea id="ccSummary" rows="2" maxlength="500"></textarea>
        <label>متن مطلب</label><textarea id="ccBody" rows="7" required minlength="10" maxlength="12000"></textarea>
        <label>آدرس تصویر (اختیاری)</label><input id="ccImage" type="url" placeholder="https://..."><div id="ccImagePreview" class="radin-content-image-preview"><span>پیش‌نمایش تصویر مطلب</span></div>
        <label>نام منبع</label><input id="ccSourceName" maxlength="120">
        <label>لینک منبع</label><input id="ccSourceUrl" type="url" placeholder="https://...">
        <label>مخاطب</label>
        <select id="ccAudience"><option value="ALL">همه مشتریان</option><option value="RETAIL">خرده‌فروشی</option><option value="WHOLESALE">عمده‌فروشی</option></select>
        <label>وضعیت</label>
        <select id="ccStatus"><option value="DRAFT">پیش‌نویس</option><option value="PUBLISHED">انتشار پس از ذخیره</option><option value="SCHEDULED">زمان‌بندی</option></select>
        <label>زمان انتشار (برای زمان‌بندی)</label><input id="ccSchedule" type="datetime-local">
        <label>تاریخ پایان نمایش (اختیاری)</label><input id="ccExpires" type="datetime-local">
        <label><input id="ccFeatured" type="checkbox"> نمایش به‌عنوان مطلب ویژه</label>
        <div id="ccWeeklyConsentWrap" class="notice" hidden>
          <label><input id="ccWeeklyConsent" type="checkbox"> رضایت روشن عضو برای انتشار همین نام نمایشی و مشارکت را تأیید می‌کنم.</label>
          <label><input id="ccWeeklyGiftConfirmed" type="checkbox"> اگر در متن هدیه‌ای ذکر شده، موجودی واقعی و بودجه آن را بررسی و تأیید کرده‌ام.</label>
          <small>برای ثبت یا انتشار قهرمان هفته، تأیید رضایت الزامی است. درج هدیه نیز به تأیید موجودی و بودجه نیاز دارد. اطلاعات خصوصی را در متن عمومی وارد نکن.</small>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">
          <button class="btn" type="submit" id="ccSave">ذخیره محتوا</button>
          <button class="btn alt" type="button" id="ccCancel" hidden>لغو ویرایش</button>
          <button class="btn alt" type="button" id="ccReload">به‌روزرسانی فهرست</button>
        </div>
        <p id="ccMessage" class="muted"></p>
      </form>
    </section>
    <section class="panel">
      <h3>فهرست مطالب</h3><div id="ccList">در حال دریافت...</div>
    </section>`;
  const el = id => document.getElementById(id);
  const renderClubContentImagePreview = () => {
    const host = el("ccImagePreview");
    if (!host) return;
    let url = "";
    try { const parsed = new URL(el("ccImage").value.trim()); if (["https:","http:"].includes(parsed.protocol)) url = parsed.href; } catch {}
    host.innerHTML = url ? `<img src="${esc(url)}" alt="پیش‌نمایش تصویر محتوا"><span>پیش‌نمایش تصویر</span>` : "<span>آدرس تصویر را وارد کن تا پیش‌نمایش نمایش داده شود</span>";
    host.querySelector("img")?.addEventListener("error", () => { host.innerHTML = "<span>تصویر در دسترس نیست؛ آدرس را بررسی کن.</span>"; }, {once:true});
  };
  el("ccImage").addEventListener("input", renderClubContentImagePreview);

  const fields = ["title","type","summary","body","imageUrl","sourceName","sourceUrl","audience","status","scheduledAt","expiresAt","featured"];
  const readForm = () => ({
    title:el("ccTitle").value.trim(), type:el("ccType").value,
    summary:el("ccSummary").value.trim() || null,
    body:el("ccBody").value.trim(), imageUrl:el("ccImage").value.trim() || null,
    sourceName:el("ccSourceName").value.trim() || null,
    sourceUrl:el("ccSourceUrl").value.trim() || null,
    audience:el("ccAudience").value, status:el("ccStatus").value,
    scheduledAt:el("ccSchedule").value ? new Date(el("ccSchedule").value).toISOString() : null,
    expiresAt:el("ccExpires").value ? new Date(el("ccExpires").value).toISOString() : null,
    featured:el("ccFeatured").checked,
    ...(el("ccType").value === "WEEKLY_SPOTLIGHT" ? {
      consentConfirmed: el("ccWeeklyConsent").checked,
      giftConfirmed: el("ccWeeklyGiftConfirmed").checked
    } : {})
  });
  const reset = () => {
    editingId = null;
    [...el("ccType").options].filter(option => option.dataset.generatedType === "true").forEach(option => option.remove());
    el("clubContentForm").reset();
    el("ccWeeklyConsentWrap").hidden = el("ccType").value !== "WEEKLY_SPOTLIGHT";
    el("ccWeeklyConsent").checked = false;
    el("ccWeeklyGiftConfirmed").checked = false;
    el("ccCancel").hidden = true; el("ccSave").textContent = "ذخیره محتوا";
  };
  const syncWeeklyConsent = () => {
    const isWeekly = el("ccType").value === "WEEKLY_SPOTLIGHT";
    el("ccWeeklyConsentWrap").hidden = !isWeekly;
    if (!isWeekly) el("ccWeeklyConsent").checked = false;
  };
  el("ccType").addEventListener("change", syncWeeklyConsent);
  const load = async () => {
    try {
      const result = await api("/admin/club/content?contentPage=" + page + "&contentPageSize=" + pageSize);
      el("ccList").innerHTML = result.items.length ? result.items.map(item => `
        <article class="panel" style="margin:10px 0">
          <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap">
            <strong>${esc(item.title)}</strong><span class="muted">${statuses[item.status] || item.status}</span>
          </div>
          <p class="muted">${types[item.type] || item.type} · ${item.featured ? "ویژه" : "عادی"} · ${item.audience === "ALL" ? "همه مشتریان" : item.audience === "RETAIL" ? "خرده‌فروشی" : "عمده‌فروشی"}</p>${item.imageUrl ? `<img src="${esc(item.imageUrl)}" alt="" loading="lazy" style="width:100%;max-height:160px;object-fit:cover;border-radius:14px;margin:8px 0">` : ""}
          <p>${esc(item.summary || "")}</p>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button class="btn alt" data-edit="${item.id}">ویرایش</button>
            ${item.status !== "ARCHIVED" ? `<button class="btn alt" data-archive="${item.id}">انتقال به آرشیو</button>` : ""}
          </div>
        </article>`).join("") : '<p class="muted">هنوز محتوایی ثبت نشده است.</p>';
      el("ccList").insertAdjacentHTML("beforeend", clubAdminPaginationMarkup(result.pagination));
      result.items.forEach(item => {
        const edit = el("ccList").querySelector(`[data-edit="${item.id}"]`);
        edit?.addEventListener("click", () => {
          editingId = item.id;
          el("ccTitle").value = item.title;
          if (![...el("ccType").options].some(option => option.value === item.type)) {
            const option = document.createElement("option");
            option.value = item.type;
            option.textContent = types[item.type] || item.type;
            option.dataset.generatedType = "true";
            el("ccType").appendChild(option);
          }
          el("ccType").value = item.type;
          syncWeeklyConsent();
          el("ccWeeklyConsent").checked = false;
          el("ccSummary").value = item.summary || "";
          el("ccBody").value = item.body;
          el("ccImage").value = item.imageUrl || "";
          renderClubContentImagePreview();
          el("ccSourceName").value = item.sourceName || "";
          el("ccSourceUrl").value = item.sourceUrl || "";
          el("ccAudience").value = item.audience;
          el("ccStatus").value = item.status === "ARCHIVED" ? "DRAFT" : item.status;
          el("ccSchedule").value = dateValue(item.scheduledAt);
          el("ccExpires").value = dateValue(item.expiresAt);
          el("ccFeatured").checked = item.featured;
          el("ccCancel").hidden = false;
          el("ccSave").textContent = "ذخیره ویرایش";
          main.scrollIntoView({behavior:"smooth"});
        });
        el("ccList").querySelector(`[data-archive="${item.id}"]`)?.addEventListener("click", async () => {
          try {
            const data = {...item, status:"ARCHIVED", scheduledAt:null, expiresAt:item.expiresAt ? new Date(item.expiresAt).toISOString() : null};
            data.title=item.title; data.body=item.body; data.type=item.type;
            data.audience=item.audience; data.featured=item.featured;
            await api(`/admin/club/content/${item.id}`, {method:"PATCH",body:JSON.stringify({...data,status:"ARCHIVED"})});
            await load();
          } catch(e) { alert(e.message); }
        });
      });
    } catch (e) { el("ccList").textContent = e.message; }
  };
  el("ccList").addEventListener("click", event => {
    const button = event.target.closest("[data-club-page]");
    if (!button || button.disabled) return;
    page = Math.max(1, page + (button.dataset.clubPage === "next" ? 1 : -1));
    load();
  });
  el("clubContentForm").addEventListener("submit", async event => {
    event.preventDefault();
    const message = el("ccMessage");
    try {
      const data = readForm();
      if (data.status === "SCHEDULED" && !data.scheduledAt) throw new Error("زمان انتشار را مشخص کن.");
      const path = editingId ? `/admin/club/content/${editingId}` : "/admin/club/content";
      await api(path, {method:editingId ? "PATCH" : "POST", body:JSON.stringify(data)});
      message.textContent = "محتوا با موفقیت ذخیره شد.";
      reset(); await load();
    } catch(e) { message.textContent = e.message || "ذخیره محتوا انجام نشد."; }
  });
  el("ccCancel").onclick = reset;
  el("ccReload").onclick = load;
  await load();
}



async function clubPointsPage() {
  const main = document.getElementById("main");
  main.innerHTML = `
    <section class="panel">
      <h2>مدیریت امتیازها و هدایای باشگاه</h2>
      <p class="muted">امتیاز فعالیت و هدایا مستقل از اعتبار خرید و معرفی دوستان هستند.</p>
      <button class="btn alt" id="cpRefresh">به‌روزرسانی</button>
      <p id="cpMessage" class="muted"></p>
    </section>
    <section class="panel">
      <h3>تعریف فعالیت و امتیاز</h3><p class="muted">برای ماموریت روزانه از شناسه MISSION_ و برای ماموریت هفتگی از MISSION_WEEKLY_ شروع کن. در ماموریت هفتگی، «حداکثر دفعات هر عضو» سقف هر هفته است؛ حد روزانه هم می‌تواند هم‌زمان فعال باشد. گزینه «نیازمند تأیید مدیریت» را روشن بگذار؛ امتیاز فقط پس از تأیید ثبت می‌شود.</p>
      <form id="cpRuleForm">
        <label>شناسه انگلیسی و یکتا</label><input id="cpKey" required maxlength="60" placeholder="MISSION_WEEKLY_IDEA">
        <label>عنوان فعالیت</label><input id="cpTitle" required maxlength="120">
        <label>توضیحات</label><textarea id="cpDesc" maxlength="500"></textarea>
        <label>امتیاز</label><input id="cpPoints" type="number" min="0" max="1000000" value="0" required>
        <label>حداکثر دفعات روزانه (اختیاری)</label><input id="cpDaily" type="number" min="1">
        <label>حداکثر دفعات هر عضو (برای MISSION_WEEKLY_ سقف هفتگی)</label><input id="cpMax" type="number" min="1">
        <label><input id="cpEnabled" type="checkbox"> فعال باشد</label>
        <label><input id="cpApproval" type="checkbox" checked> نیازمند تأیید مدیریت باشد</label>
        <button class="btn" type="submit">ثبت قانون</button>
      </form>
      <div id="cpRules"></div>
    </section>
    <section class="panel">
      <h3>تعریف هدیه</h3>
      <form id="cpRewardForm">
        <label>نام هدیه</label><input id="cpRewardTitle" required maxlength="120">
        <label>توضیحات</label><textarea id="cpRewardDesc" maxlength="1000"></textarea>
        <label>لینک تصویر</label><input id="cpRewardImage" type="url">
        <label>امتیاز لازم</label><input id="cpRewardPoints" type="number" min="1" required>
        <label>موجودی</label><input id="cpRewardStock" type="number" min="0" value="0" required>
        <label>بهای تمام‌شده هر هدیه (تومان، فقط مدیریت)</label><input id="cpRewardCost" type="number" min="0" value="0">
        <label>حداکثر دریافت هر عضو (اختیاری)</label><input id="cpRewardMax" type="number" min="1">
        <label>شروع ارائه (اختیاری)</label><input id="cpRewardFrom" type="datetime-local">
        <label>پایان ارائه (اختیاری)</label><input id="cpRewardUntil" type="datetime-local">
        <label><input id="cpRewardActive" type="checkbox"> فعال و قابل نمایش باشد</label>
        <button class="btn" type="submit">ثبت هدیه</button>
      </form>
      <div id="cpRewards"></div>
    </section>
    <section class="panel">
      <h3>ثبت امتیاز برای عضو</h3>
      <form id="cpGrantForm">
        <label>جست‌وجوی عضو با نام یا شماره موبایل</label><input id="cpCustomerSearch" autocomplete="off" placeholder="نام یا شماره موبایل را وارد کن"><input id="cpCustomer" type="hidden" required><div id="cpCustomerSearchResults"></div><p id="cpSelectedCustomer" class="muted">هنوز عضوی انتخاب نشده است.</p>
        <label>قانون فعالیت</label><select id="cpGrantRule" required></select>
        <label>توضیح</label><input id="cpGrantDesc" maxlength="300">
        <button class="btn" type="submit">ثبت امتیاز</button>
      </form>
    </section>
    <section class="panel"><h3>درخواست‌های هدیه</h3><div id="cpRequests"></div></section>
    <section class="panel"><h3>سوابق امتیاز</h3><div id="cpEntries"></div></section>
  `;

  const el = id => document.getElementById(id);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const msg = v => { el("cpMessage").textContent = v; };
  const num = v => Number(v || 0).toLocaleString("fa-IR");
  const money = v => { try { return BigInt(v || 0).toLocaleString("fa-IR"); } catch { return num(v); } };
  const localDateInput = value => value ? (() => {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "" : new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16);
  })() : "";
  const dateLabel = value => value ? new Date(value).toLocaleString("fa-IR") : "بدون محدودیت";
  const names = {
    REQUESTED:"در انتظار بررسی", APPROVED:"تأییدشده",
    PREPARING:"در حال آماده‌سازی", SHIPPED:"ارسال‌شده",
    DELIVERED:"تحویل‌شده", REJECTED:"ردشده", CANCELLED:"لغوشده",
    PENDING:"در انتظار تأیید", POSTED:"قطعی", VOIDED:"باطل‌شده"
  };
  let data;
  let requestsPage = 1;
  let entriesPage = 1;
  let grantRequestKey = null;
  let customerSearchTimer = null;
  const pageSize = 50;

  async function load() {
    msg("در حال دریافت...");
    data = await api("/admin/club/points?requestsPage=" + requestsPage + "&requestsPageSize=" + pageSize + "&entriesPage=" + entriesPage + "&entriesPageSize=" + pageSize);
    el("cpRules").innerHTML = "<h4>قوانین ثبت‌شده</h4>" +
      (data.rules || []).map(r => `
        <div class="panel">
          <b>${esc(r.title)}</b>
          <p>${esc(r.key)} | ${num(r.points)} امتیاز | ${r.enabled ? "فعال" : "غیرفعال"}</p>
          <button class="btn alt" data-rule-toggle="${esc(r.id)}">${r.enabled ? "غیرفعال‌کردن" : "فعال‌کردن"}</button>
          <button class="btn alt" data-rule-points="${esc(r.id)}">تغییر امتیاز</button>
        </div>`).join("") || "<p>قانونی ثبت نشده است.</p>";

    el("cpRewards").innerHTML = "<h4>هدایا</h4>" +
      (data.rewards || []).map(r => `
        <div class="panel">
          <b>${esc(r.title)}</b>
          <p>${num(r.pointsCost)} امتیاز | موجودی ${num(r.stockQuantity)} | بهای هدیه ${money(r.costAmount)} تومان | ${r.isActive ? "فعال" : "غیرفعال"}</p>
          <small>شروع: ${esc(dateLabel(r.availableFrom))} | پایان: ${esc(dateLabel(r.availableUntil))} | سقف هر عضو: ${r.maxPerCustomer == null ? "بدون سقف" : num(r.maxPerCustomer)}</small>
          <button class="btn alt" data-reward-edit="${esc(r.id)}">ویرایش کامل هدیه</button>
        </div>`).join("") || "<p>هنوز هدیه‌ای تعریف نشده است. برای فعال‌شدن دریافت هدیه، موجودی واقعی، بهای تمام‌شده و امتیاز لازم را ثبت کن؛ هدیه بدون موجودی نمایش داده نمی‌شود.</p>";

    el("cpGrantRule").innerHTML = '<option value="">انتخاب قانون</option>' +
      (data.rules || []).filter(r => r.enabled && !r.key.startsWith("MISSION_") && !["DAILY_QUIZ_CORRECT","CLUB_POLL_VOTE","CLUB_CONTEST_CORRECT"].includes(r.key)).map(r =>
        `<option value="${esc(r.id)}">${esc(r.title)} (${num(r.points)})</option>`
      ).join("");

    const transitions = {
      REQUESTED:[["APPROVED","تأیید"],["REJECTED","رد"]],
      APPROVED:[["PREPARING","آماده‌سازی"],["REJECTED","رد"]],
      PREPARING:[["SHIPPED","ثبت ارسال"],["REJECTED","رد"]],
      SHIPPED:[["DELIVERED","ثبت تحویل"]]
    };
    el("cpRequests").innerHTML = (data.requests || []).map(r => `
      <div class="panel">
        <b>${esc(r.requestNumber)} — ${esc(r.reward?.title)}</b>
        <p>عضو: ${esc(r.customer?.fullName)} | ${esc(r.customer?.mobile)}</p>
        <p>امتیاز رزروشده: ${num(r.pointsReserved)} | ${names[r.status] || esc(r.status)} | ${dateLabel(r.createdAt)}</p>
        ${r.deliveryNote ? `<small>یادداشت: ${esc(r.deliveryNote)}</small>` : ""}
        ${(transitions[r.status] || []).map(([st,label]) =>
          `<button class="btn alt" data-request="${esc(r.id)}" data-next="${st}">${label}</button>`
        ).join(" ")}
      </div>`).join("") || "<p>درخواستی وجود ندارد.</p>";
    const requestMeta = data.requestsPagination || { page: requestsPage, total: data.requests?.length || 0, totalPages: 1 };
    el("cpRequests").insertAdjacentHTML("beforeend", `
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px">
        <span class="muted">صفحه ${num(requestMeta.page)} از ${num(requestMeta.totalPages)} · ${num(requestMeta.total)} درخواست</span>
        <div class="row" style="gap:8px">
          <button class="btn alt" type="button" data-requests-page="prev" ${!requestMeta.hasPrevious ? "disabled" : ""}>قبلی</button>
          <button class="btn alt" type="button" data-requests-page="next" ${!requestMeta.hasNext ? "disabled" : ""}>بعدی</button>
        </div>
      </div>`);

    el("cpEntries").innerHTML = (data.entries || []).map(e => `
      <div class="panel">
        <b>${esc(e.customer?.fullName)} — ${esc(e.customer?.mobile)}</b>
        <p>${esc(e.description)} | ${num(e.amount)} امتیاز | ${names[e.status] || esc(e.status)}</p>
        ${e.status === "PENDING" && e.type === "CREDIT" ?
          `<button class="btn alt" data-approve="${esc(e.id)}">تأیید امتیاز</button><button class="btn alt" data-reject="${esc(e.id)}">رد درخواست</button>` : ""}
      </div>`).join("") || "<p>سابقه‌ای وجود ندارد.</p>";
    const entryMeta = data.entriesPagination || { page: entriesPage, total: data.entries?.length || 0, totalPages: 1 };
    el("cpEntries").insertAdjacentHTML("beforeend", `
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px">
        <span class="muted">صفحه ${num(entryMeta.page)} از ${num(entryMeta.totalPages)} · ${num(entryMeta.total)} سابقه</span>
        <div class="row" style="gap:8px">
          <button class="btn alt" type="button" data-entries-page="prev" ${!entryMeta.hasPrevious ? "disabled" : ""}>قبلی</button>
          <button class="btn alt" type="button" data-entries-page="next" ${!entryMeta.hasNext ? "disabled" : ""}>بعدی</button>
        </div>
      </div>`);
    msg("اطلاعات به‌روزرسانی شد.");
  }

  el("cpRefresh").onclick = () => load().catch(e => msg(e.message));
  el("cpRequests").addEventListener("click", event => {
    const button = event.target.closest("[data-requests-page]");
    if (!button || button.disabled) return;
    requestsPage = Math.max(1, requestsPage + (button.dataset.requestsPage === "next" ? 1 : -1));
    load().catch(e => msg(e.message));
  });
  el("cpEntries").addEventListener("click", event => {
    const button = event.target.closest("[data-entries-page]");
    if (!button || button.disabled) return;
    entriesPage = Math.max(1, entriesPage + (button.dataset.entriesPage === "next" ? 1 : -1));
    load().catch(e => msg(e.message));
  });

  el("cpRuleForm").onsubmit = async ev => {
    ev.preventDefault();
    try {
      await api("/admin/club/point-rules", {method:"POST", body:JSON.stringify({
        key:el("cpKey").value.trim(), title:el("cpTitle").value.trim(),
        description:el("cpDesc").value.trim() || null,
        points:Number(el("cpPoints").value),
        dailyLimit:el("cpDaily").value ? Number(el("cpDaily").value) : null,
        maxPerCustomer:el("cpMax").value ? Number(el("cpMax").value) : null,
        enabled:el("cpEnabled").checked, requiresApproval:el("cpApproval").checked
      })});
      ev.target.reset(); el("cpApproval").checked = true; await load();
    } catch(e) { msg(e.message); }
  };

  el("cpRewardForm").onsubmit = async ev => {
    ev.preventDefault();
    try {
      await api("/admin/club/rewards", {method:"POST", body:JSON.stringify({
        title:el("cpRewardTitle").value.trim(),
        description:el("cpRewardDesc").value.trim() || null,
        imageUrl:el("cpRewardImage").value.trim() || null,
        pointsCost:Number(el("cpRewardPoints").value),
        stockQuantity:Number(el("cpRewardStock").value),
        costAmount:String(el("cpRewardCost").value || 0),
        maxPerCustomer:el("cpRewardMax").value ? Number(el("cpRewardMax").value) : null,
        availableFrom:el("cpRewardFrom").value ? new Date(el("cpRewardFrom").value).toISOString() : null,
        availableUntil:el("cpRewardUntil").value ? new Date(el("cpRewardUntil").value).toISOString() : null,
        isActive:el("cpRewardActive").checked
      })});
      ev.target.reset(); el("cpRewardStock").value = 0;
      el("cpRewardCost").value = 0; await load();
    } catch(e) { msg(e.message); }
  };

  el("cpCustomerSearch").addEventListener("input", () => {
    el("cpCustomer").value = "";
    el("cpSelectedCustomer").textContent = "عضوی انتخاب نشده است.";
    clearTimeout(customerSearchTimer);
    const query = el("cpCustomerSearch").value.trim();
    if (query.length < 2) { el("cpCustomerSearchResults").innerHTML = ""; return; }
    customerSearchTimer = setTimeout(async () => {
      try {
        const result = await api("/admin/customers?search=" + encodeURIComponent(query) + "&page=1&pageSize=10");
        const items = Array.isArray(result) ? result : (result.items || []);
        el("cpCustomerSearchResults").innerHTML = items.map(customer => `
          <button type="button" class="btn alt" data-cp-customer="${esc(customer.id)}" data-cp-name="${esc(customer.fullName || customer.name || "")}" data-cp-mobile="${esc(customer.mobile || "")}" style="display:block;width:100%;text-align:right;margin:4px 0">
            ${esc(customer.fullName || customer.name || "مشتری")} · ${esc(customer.mobile || "")}
          </button>`).join("") || "<small>مشتری پیدا نشد.</small>";
      } catch(error) { el("cpCustomerSearchResults").textContent = error.message; }
    }, 300);
  });
  el("cpCustomerSearchResults").addEventListener("click", event => {
    const button = event.target.closest("[data-cp-customer]");
    if (!button) return;
    grantRequestKey = null;
    el("cpCustomer").value = button.dataset.cpCustomer;
    el("cpCustomerSearch").value = button.dataset.cpName + " · " + button.dataset.cpMobile;
    el("cpSelectedCustomer").textContent = "عضو انتخاب‌شده: " + el("cpCustomerSearch").value;
    el("cpCustomerSearchResults").innerHTML = "";
  });
  el("cpGrantRule").addEventListener("change", () => { grantRequestKey = null; });
  el("cpGrantForm").onsubmit = async ev => {
    ev.preventDefault();
    const submit = ev.submitter || el("cpGrantForm").querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      if (!el("cpCustomer").value.trim()) throw new Error("ابتدا مشتری را از نتایج جست‌وجو انتخاب کن.");
      if (!grantRequestKey) grantRequestKey = "activity:" + (window.crypto?.randomUUID?.() || (Date.now() + "-" + Math.random().toString(16).slice(2)));
      await api("/admin/club/points/grant", {method:"POST", body:JSON.stringify({
        customerId:el("cpCustomer").value.trim(),
        ruleId:el("cpGrantRule").value,
        description:el("cpGrantDesc").value.trim() || null,
        idempotencyKey:grantRequestKey
      })});
      grantRequestKey = null;
      el("cpGrantDesc").value = ""; await load();
    } catch(e) { msg(e.message); }
    finally { if (submit) submit.disabled = false; }
  };

  el("cpRules").onclick = async ev => {
    const toggle = ev.target.closest("[data-rule-toggle]");
    const edit = ev.target.closest("[data-rule-points]");
    try {
      if (toggle) {
        const r = data.rules.find(x => x.id === toggle.dataset.ruleToggle);
        await api("/admin/club/point-rules/" + encodeURIComponent(r.id),
          {method:"PATCH", body:JSON.stringify({enabled:!r.enabled})});
      } else if (edit) {
        const r = data.rules.find(x => x.id === edit.dataset.rulePoints);
        const v = prompt("امتیاز جدید", String(r.points));
        if (v === null) return;
        const points = Number(v);
        if (!Number.isSafeInteger(points) || points < 0) throw new Error("مقدار امتیاز معتبر نیست.");
        await api("/admin/club/point-rules/" + encodeURIComponent(r.id),
          {method:"PATCH", body:JSON.stringify({points})});
      } else return;
      await load();
    } catch(e) { msg(e.message); }
  };

  el("cpRewards").onclick = async ev => {
    const b = ev.target.closest("[data-reward-edit]");
    if (!b) return;
    const r = data.rewards.find(x => x.id === b.dataset.rewardEdit);
    const title = prompt("نام هدیه", r.title);
    if (title === null) return;
    const description = prompt("توضیحات هدیه", r.description || "");
    if (description === null) return;
    const imageUrl = prompt("لینک تصویر (برای حذف خالی بگذارید)", r.imageUrl || "");
    if (imageUrl === null) return;
    const points = prompt("امتیاز لازم", String(r.pointsCost));
    if (points === null) return;
    const stock = prompt("موجودی فعلی (درخواست‌های رزروشده را کم نکنید)", String(r.stockQuantity));
    if (stock === null) return;
    const cost = prompt("بهای تمام‌شده هر هدیه به تومان", String(r.costAmount || 0));
    if (cost === null) return;
    const max = prompt("حداکثر دریافت هر عضو؛ خالی یعنی بدون سقف", r.maxPerCustomer == null ? "" : String(r.maxPerCustomer));
    if (max === null) return;
    const from = prompt("شروع ارائه به قالب YYYY-MM-DDTHH:mm؛ خالی یعنی بدون محدودیت", localDateInput(r.availableFrom));
    if (from === null) return;
    const until = prompt("پایان ارائه به قالب YYYY-MM-DDTHH:mm؛ خالی یعنی بدون محدودیت", localDateInput(r.availableUntil));
    if (until === null) return;
    const active = confirm("هدیه فعال و قابل نمایش باشد؟");
    try {
      const payload = {
        title:title.trim(), description:description.trim() || null,
        imageUrl:imageUrl.trim() || null, pointsCost:Number(points),
        stockQuantity:Number(stock), costAmount:String(cost),
        maxPerCustomer:max.trim() ? Number(max) : null,
        availableFrom:from.trim() ? new Date(from).toISOString() : null,
        availableUntil:until.trim() ? new Date(until).toISOString() : null,
        isActive:active
      };
      if (!payload.title || !Number.isSafeInteger(payload.pointsCost) || payload.pointsCost <= 0 ||
          !Number.isSafeInteger(payload.stockQuantity) || payload.stockQuantity < 0 ||
          !/^\d+$/.test(payload.costAmount) ||
          (payload.maxPerCustomer !== null && (!Number.isSafeInteger(payload.maxPerCustomer) || payload.maxPerCustomer <= 0)) ||
          (payload.availableFrom && Number.isNaN(Date.parse(payload.availableFrom))) ||
          (payload.availableUntil && Number.isNaN(Date.parse(payload.availableUntil))) ||
          (payload.availableFrom && payload.availableUntil && Date.parse(payload.availableUntil) <= Date.parse(payload.availableFrom))) {
        throw new Error("اطلاعات هدیه یا بازه زمانی معتبر نیست.");
      }
      await api("/admin/club/rewards/" + encodeURIComponent(r.id), {
        method:"PATCH", body:JSON.stringify(payload)
      });
      await load();
    } catch(e) { msg(e.message); }
  };

  el("cpRequests").onclick = async ev => {
    const b = ev.target.closest("[data-request]");
    if (!b) return;
    const note = prompt("توضیح ارسال یا تحویل (اختیاری)", "") || null;
    try {
      await api("/admin/club/reward-requests/" + encodeURIComponent(b.dataset.request), {
        method:"PATCH", body:JSON.stringify({status:b.dataset.next, deliveryNote:note})
      });
      await load();
    } catch(e) { msg(e.message); }
  };

  el("cpEntries").onclick = async ev => {
    const approve = ev.target.closest("[data-approve]");
    const reject = ev.target.closest("[data-reject]");
    if (!approve && !reject) return;
    if (reject && !confirm("این درخواست امتیاز رد شود؟ امتیاز به حساب عضو اضافه نخواهد شد.")) return;
    const id = approve ? approve.dataset.approve : reject.dataset.reject;
    const action = approve ? "approve" : "reject";
    try {
      await api("/admin/club/points/" + encodeURIComponent(id) + "/" + action,
        {method:"PATCH", body:JSON.stringify({})});
      await load();
    } catch(e) { msg(e.message); }
  };

  await load();
}


async function clubPollsPage() {
  const main=document.getElementById("main");
  let editingId=null;
  let page=1;
  const pageSize=25;
  const statuses={DRAFT:"پیش‌نویس",PUBLISHED:"منتشرشده",CLOSED:"بسته‌شده",ARCHIVED:"آرشیو"};
  const dateValue=v=>v?new Date(v).toISOString().slice(0,16):"";
  main.innerHTML=`
  <section class="panel">
    <h2>مدیریت نظرسنجی‌های باشگاه</h2>
    <p class="muted">نظرسنجی‌ها برای همه بازدیدکنندگان قابل مشاهده‌اند؛ ثبت رأی نیازمند ورود به حساب است.</p>
    <form id="pollForm">
      <label>عنوان نظرسنجی</label><input id="pollTitle" required minlength="3" maxlength="160">
      <label>توضیحات</label><textarea id="pollDesc" rows="2" maxlength="1000"></textarea>
      <label>گزینه‌ها (هر گزینه در یک خط؛ حداقل ۲ و حداکثر ۸ گزینه)</label>
      <textarea id="pollOptions" rows="5" required placeholder="گزینه اول&#10;گزینه دوم"></textarea>
      <label>زمان شروع (اختیاری)</label><input id="pollStart" type="datetime-local">
      <label>زمان پایان (اختیاری)</label><input id="pollEnd" type="datetime-local">
      <label>وضعیت هنگام ذخیره</label>
      <select id="pollStatus"><option value="DRAFT">پیش‌نویس</option><option value="PUBLISHED">انتشار</option></select>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="btn" id="pollSave" type="submit">ذخیره نظرسنجی</button>
        <button class="btn alt" id="pollCancel" type="button" hidden>لغو ویرایش</button>
        <button class="btn alt" id="pollRefresh" type="button">به‌روزرسانی فهرست</button>
      </div>
      <p id="pollMessage" class="muted"></p>
    </form>
  </section>
  <section class="panel"><h3>فهرست نظرسنجی‌ها و نتایج</h3><div id="pollList">در حال دریافت...</div></section>`;
  const el=id=>document.getElementById(id);
  const reset=()=>{
    editingId=null;el("pollForm").reset();el("pollCancel").hidden=true;
    el("pollSave").textContent="ذخیره نظرسنجی";
    el("pollStatus").disabled=false;
  };
  const load=async()=>{
    try{
      const data=await api("/admin/club/polls?pollsPage=" + page + "&pollsPageSize=" + pageSize);
      el("pollList").innerHTML=data.items.length?data.items.map(p=>{
        const voteCounts=new Map((p.voteStats||[]).map(v=>[Number(v.optionIndex),Number(v.count)||0]));
        const total=Array.from(voteCounts.values()).reduce((sum,value)=>sum+value,0);
        const counts=(Array.isArray(p.options)?p.options:[]).map((label,index)=>{
          const n=voteCounts.get(index)||0;
          return `<div style="margin:8px 0"><div class="row" style="justify-content:space-between"><span>${esc(label)}</span><strong>${n} رأی · ${total?Math.round(n*100/total):0}%</strong></div><div style="height:8px;background:var(--line,#ddd);border-radius:8px;overflow:hidden"><div style="height:100%;width:${total?n*100/total:0}%;background:var(--accent,#e87524)"></div></div></div>`;
        }).join("");
        return `<article class="panel" style="margin:12px 0">
          <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><strong>${esc(p.title)}</strong><span class="muted">${statuses[p.status]||p.status}</span></div>
          <p class="muted">${esc(p.description||"")} · مجموع ${total} رأی</p>
          ${counts}
          <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
            ${["DRAFT","PUBLISHED"].includes(p.status)?`<button class="btn alt" data-poll-edit="${p.id}">ویرایش</button>`:""}
            ${p.status==="DRAFT"?`<button class="btn" data-poll-publish="${p.id}">انتشار</button>`:""}
            ${p.status==="PUBLISHED"?`<button class="btn alt" data-poll-close="${p.id}">بستن نظرسنجی</button>`:""}
            ${p.status!=="ARCHIVED"?`<button class="btn alt" data-poll-archive="${p.id}">آرشیو</button>`:""}
          </div></article>`;
      }).join(""):'<p class="muted">هنوز نظرسنجی ثبت نشده است.</p>';
      el("pollList").insertAdjacentHTML("beforeend", clubAdminPaginationMarkup(data.pagination));
      data.items.forEach(p=>{
        el("pollList").querySelector(`[data-poll-edit="${p.id}"]`)?.addEventListener("click",()=>{
          editingId=p.id;el("pollTitle").value=p.title;el("pollDesc").value=p.description||"";
          el("pollOptions").value=p.options.join("\n");el("pollStart").value=dateValue(p.startsAt);
          el("pollEnd").value=dateValue(p.endsAt);el("pollStatus").value=p.status;
          el("pollStatus").disabled=true;el("pollCancel").hidden=false;
          el("pollSave").textContent="ذخیره ویرایش";
          main.scrollIntoView({behavior:"smooth"});
        });
        for(const [attr,status] of [["publish","PUBLISHED"],["close","CLOSED"],["archive","ARCHIVED"]]){
          el("pollList").querySelector(`[data-poll-${attr}="${p.id}"]`)?.addEventListener("click",async()=>{
            if(!confirm("وضعیت این نظرسنجی تغییر کند؟"))return;
            try{await api(`/admin/club/polls/${p.id}`,{method:"PATCH",body:JSON.stringify({status})});await load();}
            catch(e){alert(e.message);}
          });
        }
      });
    }catch(e){el("pollList").textContent=e.message||"دریافت نظرسنجی‌ها ناموفق بود.";}
  };
  el("pollList").addEventListener("click", event => {
    const button=event.target.closest("[data-club-page]");
    if(!button||button.disabled)return;
    page=Math.max(1,page+(button.dataset.clubPage==="next"?1:-1));
    load();
  });
  el("pollForm").addEventListener("submit",async e=>{
    e.preventDefault();
    try{
      const options=el("pollOptions").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
      if(options.length<2||options.length>8)throw new Error("باید بین ۲ تا ۸ گزینه وارد کنی.");
      const data={
        title:el("pollTitle").value.trim(),description:el("pollDesc").value.trim()||null,
        options,status:el("pollStatus").value,
        startsAt:el("pollStart").value?new Date(el("pollStart").value).toISOString():null,
        endsAt:el("pollEnd").value?new Date(el("pollEnd").value).toISOString():null
      };
      const path=editingId?`/admin/club/polls/${editingId}`:"/admin/club/polls";
      await api(path,{method:editingId?"PATCH":"POST",body:JSON.stringify(data)});
      el("pollMessage").textContent="نظرسنجی ذخیره شد.";
      reset();await load();
    }catch(e){el("pollMessage").textContent=e.message||"ذخیره انجام نشد.";}
  });
  el("pollCancel").onclick=reset;
  el("pollRefresh").onclick=load;
  await load();
}


async function clubContestsPage() {
  const main = document.getElementById("main");
  let editingId = null;
  let editingHasSubmissions = false;
  let page = 1;
  const pageSize = 25;
  const statuses = {DRAFT:"پیش‌نویس",PUBLISHED:"در حال برگزاری",CLOSED:"پایان‌یافته",ARCHIVED:"آرشیو"};
  main.innerHTML = `
    <section class="panel">
      <h2>مدیریت مسابقات باشگاه رادین</h2>
      <p class="muted">مسابقه را بساز، پاسخ صحیح را تعیین کن و زمان شروع و پایان را تنظیم کن. انتشار و پایان زمان‌دار خودکار انجام می‌شود.</p>
      <form id="contestForm">
        <label>عنوان مسابقه</label><input id="ctTitle" required minlength="3" maxlength="160">
        <label>توضیحات</label><textarea id="ctDescription" rows="2" maxlength="2000"></textarea>
        <label>سؤال مسابقه</label><textarea id="ctQuestion" required minlength="5" maxlength="3000"></textarea>
        <label>گزینه‌ها (هر گزینه در یک خط)</label><textarea id="ctOptions" required rows="4" placeholder="گزینه اول&#10;گزینه دوم"></textarea>
        <label>شماره گزینه صحیح</label><input id="ctCorrect" type="number" min="1" max="8" value="1" required>
        <p class="muted">شماره گزینه از ۱ شروع می‌شود.</p>
        <label>زمان شروع</label><input id="ctStart" type="datetime-local">
        <label>زمان پایان</label><input id="ctEnd" type="datetime-local">
        <label>وضعیت</label><select id="ctStatus"><option value="DRAFT">پیش‌نویس</option><option value="PUBLISHED">در حال برگزاری</option><option value="CLOSED">پایان‌یافته</option><option value="ARCHIVED">آرشیو</option></select>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px">
          <button class="btn" id="ctSave" type="submit">ثبت مسابقه</button>
          <button class="btn alt" type="button" id="ctCancel" hidden>لغو ویرایش</button>
          <button class="btn alt" type="button" id="ctReload">به‌روزرسانی</button>
        </div>
        <p id="ctMessage" class="muted"></p>
      </form>
    </section>
    <section class="panel"><h3>فهرست و نتایج مسابقات</h3><div id="ctList">در حال دریافت...</div></section>`;
  const el = id => document.getElementById(id);
  const dateValue = value => value ? new Date(value).toLocaleString("fa-IR") : "تعیین نشده";

  const load = async () => {
    try {
      const result = await api("/admin/club/contests?contestsPage=" + page + "&contestsPageSize=" + pageSize);
      el("ctList").innerHTML = result.items.length ? result.items.map(item => `
        <article class="panel" style="margin:10px 0">
          <strong>${esc(item.title)}</strong>
          <p>${esc(item.question)}</p>
          <p class="muted">${statuses[item.status] || item.status} · شروع: ${dateValue(item.startsAt)} · پایان: ${dateValue(item.endsAt)}</p>
          <p>شرکت‌کنندگان: ${item.stats.total} · پاسخ صحیح: ${item.stats.correct} · پاسخ نادرست: ${item.stats.incorrect} · درصد موفقیت: ${item.stats.accuracy}٪</p>
          <div>${(item.options || []).map((option,i) => `<p>${i+1}. ${esc(option)} ${i===item.correctOptionIndex ? "✓ پاسخ صحیح" : ""}</p>`).join("")}</div>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            ${`<button class="btn alt" data-contest-edit="${item.id}">${item.stats.total===0 ? "ویرایش کامل" : "ویرایش عنوان و توضیح"}</button>`}
            ${item.status==="DRAFT" ? `<button class="btn alt" data-publish="${item.id}">انتشار فوری</button>` : ""}
            ${item.status!=="ARCHIVED" ? `<button class="btn alt" data-archive="${item.id}">آرشیو</button>` : ""}
          </div>
        </article>`).join("") : '<p class="muted">هنوز مسابقه‌ای ثبت نشده است.</p>';

      el("ctList").insertAdjacentHTML("beforeend", clubAdminPaginationMarkup(result.pagination));
      result.items.forEach(item => {
        el("ctList").querySelector(`[data-contest-edit="${item.id}"]`)?.addEventListener("click", () => {
          editingId = item.id;
          el("ctTitle").value = item.title;
          el("ctDescription").value = item.description || "";
          el("ctQuestion").value = item.question;
          el("ctOptions").value = (item.options || []).join("\n");
          editingHasSubmissions = item.stats.total > 0;
          el("ctCorrect").value = Number(item.correctOptionIndex) + 1;
          el("ctStart").value = item.startsAt ? new Date(item.startsAt).toISOString().slice(0,16) : "";
          el("ctEnd").value = item.endsAt ? new Date(item.endsAt).toISOString().slice(0,16) : "";
          el("ctStatus").value = item.status;
          ["ctQuestion","ctOptions","ctCorrect"].forEach(id => { el(id).disabled = editingHasSubmissions; });
          el("ctSave").textContent = "ذخیره ویرایش";
          el("ctCancel").hidden = false;
          main.scrollIntoView({behavior:"smooth"});
        });
        el("ctList").querySelector(`[data-publish="${item.id}"]`)?.addEventListener("click", async () => {
          try { await api(`/admin/club/contests/${item.id}`, {method:"PATCH",body:JSON.stringify({status:"PUBLISHED"})}); await load(); }
          catch(e) { alert(e.message); }
        });
        el("ctList").querySelector(`[data-archive="${item.id}"]`)?.addEventListener("click", async () => {
          try { await api(`/admin/club/contests/${item.id}`, {method:"PATCH",body:JSON.stringify({status:"ARCHIVED"})}); await load(); }
          catch(e) { alert(e.message); }
        });
      });
    } catch(e) { el("ctList").textContent = e.message; }
  };

  el("ctList").addEventListener("click", event => {
    const button=event.target.closest("[data-club-page]");
    if(!button||button.disabled)return;
    page=Math.max(1,page+(button.dataset.clubPage==="next"?1:-1));
    load();
  });
  const resetContestForm = () => {
    editingId = null;
    editingHasSubmissions = false;
    ["ctQuestion","ctOptions","ctCorrect"].forEach(id => { el(id).disabled = false; });
    el("contestForm").reset();
    el("ctSave").textContent = "ثبت مسابقه";
    el("ctCancel").hidden = true;
  };
  el("ctCancel").onclick = resetContestForm;
  el("contestForm").addEventListener("submit", async event => {
    event.preventDefault();
    const payload = {
      title:el("ctTitle").value.trim(),
      description:el("ctDescription").value.trim() || null,
      status:el("ctStatus").value,
      startsAt:el("ctStart").value ? new Date(el("ctStart").value).toISOString() : null,
      endsAt:el("ctEnd").value ? new Date(el("ctEnd").value).toISOString() : null
    };
    if (!editingHasSubmissions || !editingId) {
      payload.question = el("ctQuestion").value.trim();
      payload.options = el("ctOptions").value.split("\n").map(x=>x.trim()).filter(Boolean);
      payload.correctOptionIndex = Number(el("ctCorrect").value)-1;
    }
    try {
      const result = await api(editingId ? "/admin/club/contests/" + encodeURIComponent(editingId) : "/admin/club/contests",{method:editingId ? "PATCH" : "POST",body:JSON.stringify(payload)});
      el("ctMessage").textContent = result.message || "مسابقه ثبت شد.";
      resetContestForm();
      await load();
    } catch(e) { el("ctMessage").textContent = e.message; }
  });
  el("ctReload").onclick = load;
  await load();
}


async function clubFeedbackPage() {
  const main=document.getElementById("main");
  const labels={SUGGESTION:"پیشنهاد",COMPLAINT:"شکایت",IDEA:"ایده",QUESTION:"سؤال",OTHER:"سایر"};
  const statuses={NEW:"جدید",IN_REVIEW:"در حال بررسی",ANSWERED:"پاسخ داده‌شده",CLOSED:"بسته‌شده"};
  let page=1;
  const pageSize=25;
  main.innerHTML=`<section class="panel"><h2>رادین گوش می‌دهد</h2><p class="muted">پیام‌های کاربران، پاسخ مدیریت و اجازه انتشار عمومی</p><button class="btn alt" id="cfReload">به‌روزرسانی پیام‌ها</button><div id="cfList">در حال دریافت...</div></section>`;
  const el=id=>document.getElementById(id);
  async function load(){
    try{
      const result=await api("/admin/club/feedback?feedbackPage=" + page + "&feedbackPageSize=" + pageSize);
      el("cfList").innerHTML=result.items.length?result.items.map(x=>`
        <article class="panel" style="margin:12px 0">
          <strong>${esc(x.title)}</strong>
          <p>${labels[x.category]||x.category} · ${statuses[x.status]||x.status}</p>
          <p>فرستنده: ${esc(x.customer?.fullName||"")} · ${esc(x.customer?.mobile||"")}</p>
          <p style="white-space:pre-wrap">${esc(x.body)}</p>
          <p>درخواست انتشار عمومی: ${x.wantsPublic?"بله":"خیر"} · تأیید مدیریت: ${x.publicApproved?"بله":"خیر"}</p>
          <label>پاسخ مدیریت</label><textarea id="cfr-${x.id}" rows="3">${esc(x.adminReply||"")}</textarea>
          <label>وضعیت</label><select id="cfs-${x.id}">
            ${Object.entries(statuses).map(([k,v])=>`<option value="${k}" ${x.status===k?"selected":""}>${v}</option>`).join("")}
          </select>
          <label><input type="checkbox" id="cfp-${x.id}" ${x.publicApproved?"checked":""} ${!x.wantsPublic?"disabled":""}> اجازه انتشار عمومی (فقط با درخواست کاربر)</label>
          <button class="btn" data-save="${x.id}">ذخیره پاسخ و وضعیت</button>
        </article>`).join(""):"<p>پیامی ثبت نشده است.</p>";
      el("cfList").insertAdjacentHTML("beforeend", clubAdminPaginationMarkup(result.pagination));
      result.items.forEach(x=>{
        el("cfList").querySelector(`[data-save="${x.id}"]`)?.addEventListener("click",async()=>{
          try{
            await api(`/admin/club/feedback/${x.id}`,{method:"PATCH",body:JSON.stringify({
              adminReply:el(`cfr-${x.id}`).value,
              status:el(`cfs-${x.id}`).value,
              publicApproved:el(`cfp-${x.id}`).checked
            })});
            await load();
          }catch(e){alert(e.message);}
        });
      });
    }catch(e){el("cfList").textContent=e.message;}
  }
  el("cfList").addEventListener("click", event => {
    const button=event.target.closest("[data-club-page]");
    if(!button||button.disabled)return;
    page=Math.max(1,page+(button.dataset.clubPage==="next"?1:-1));
    load();
  });
  el("cfReload").onclick=load;
  await load();
}


async function productReviewsPage() {
  const host = document.getElementById("app");
  if (!host) return;
  let page = 1;
  const pageSize = 50;
  host.innerHTML = `
    <section class="panel">
      <h2>مدیریت نظرات محصولات</h2>
      <p class="muted">نظرها فقط پس از تأیید مدیریت در صفحه محصول نمایش داده می‌شوند.</p>
      <div class="toolbar">
        <select id="prStatus">
          <option value="">همه نظرها</option>
          <option value="PENDING">در انتظار بررسی</option>
          <option value="APPROVED">تأییدشده</option>
          <option value="REJECTED">ردشده</option>
        </select>
        <button class="btn" id="prReload">بروزرسانی</button>
      </div>
      <div id="prList">در حال دریافت...</div>
    </section>`;
  const list = host.querySelector("#prList");
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  async function load() {
    list.textContent = "در حال دریافت...";
    try {
      const params = new URLSearchParams({ reviewsPage: String(page), reviewsPageSize: String(pageSize) });
      const status = host.querySelector("#prStatus").value;
      if (status) params.set("status", status);
      const d = await api("/admin/product-reviews?" + params.toString());
      list.innerHTML = d.items.length ? d.items.map(x => `
        <article class="card" style="margin:12px 0;padding:14px">
          <strong>${esc(x.product?.name || x.orderItem?.productTitle)}</strong>
          <span> | ${esc(x.orderItem?.variantTitle || "")}</span>
          <p>مشتری: ${esc(x.customer?.fullName || "—")} | ${esc(x.customer?.mobile || "")}</p>
          <p>فاکتور: ${esc(x.orderItem?.order?.orderNumber || "—")} | امتیاز: ${"★".repeat(x.rating)}${"☆".repeat(5-x.rating)}</p>
          <h4>${esc(x.title)}</h4><p style="white-space:pre-wrap">${esc(x.body)}</p>
          <textarea data-reply="${esc(x.id)}" rows="2" placeholder="پاسخ اختیاری مدیریت">${esc(x.adminReply || "")}</textarea>
          <div class="toolbar">
            <button class="btn" data-review="${esc(x.id)}" data-status="APPROVED">تأیید و انتشار</button>
            <button class="btn alt" data-review="${esc(x.id)}" data-status="REJECTED">رد نظر</button>
            <button class="btn alt" data-review="${esc(x.id)}" data-status="PENDING">بازگشت به انتظار</button>
          </div>
        </article>`).join("") : "<p>نظری در این فهرست وجود ندارد.</p>";
      list.insertAdjacentHTML("beforeend", clubAdminPaginationMarkup(d.pagination));
    } catch (e) { list.textContent = e.message; }
  }
  host.querySelector("#prReload").onclick = load;
  host.querySelector("#prStatus").onchange = () => { page = 1; load(); };
  list.addEventListener("click", async e => {
    const pager = e.target.closest("[data-club-page]");
    if (pager && !pager.disabled) {
      page = Math.max(1, page + (pager.dataset.direction === "next" ? 1 : -1));
      await load();
      return;
    }
    const b = e.target.closest("[data-review]");
    if (!b) return;
    b.disabled = true;
    try {
      await api("/admin/product-reviews/" + encodeURIComponent(b.dataset.review), {
        method: "PATCH",
        body: JSON.stringify({
          status: b.dataset.status,
          adminReply: list.querySelector(`[data-reply="${CSS.escape(b.dataset.review)}"]`)?.value || ""
        })
      });
      page = 1;
      await load();
    } catch (err) { alert(err.message); b.disabled = false; }
  });
  await load();
}


async function clubAutomationPage() {
  const main = document.getElementById("main");
  let runsPage = 1;
  const pageSize = 25;
  main.innerHTML = `<section class="panel">
    <h2>مدیریت هوشمند باشگاه</h2>
    <p>زمان‌بندی انتشار محتوای ثبت‌شده، نظرسنجی‌ها و مسابقه‌ها</p>
    <div id="clubAutomationForm">در حال دریافت تنظیمات...</div>
    <h3>گزارش آخرین اجراها</h3>
    <div id="clubAutomationRuns"></div>
  </section>`;

  const load = async () => {
    const data = await api("/admin/club/automation?runsPage=" + runsPage + "&runsPageSize=" + pageSize);
    const x = data.settings;
    el("clubAutomationForm").innerHTML = `
      <form id="clubAutomationSettingsForm">
        <label><input type="checkbox" name="enabled" ${x.enabled ? "checked" : ""}> فعال‌بودن موتور خودکار</label><br>
        <label><input type="checkbox" name="contentEnabled" ${x.contentEnabled ? "checked" : ""}> انتشار و آرشیو محتوا</label><br>
        <label><input type="checkbox" name="pollsEnabled" ${x.pollsEnabled ? "checked" : ""}> زمان‌بندی نظرسنجی‌ها</label><br>
        <label><input type="checkbox" name="contestsEnabled" ${x.contestsEnabled ? "checked" : ""}> زمان‌بندی مسابقه‌ها</label><br>
        <hr><h3>نبض تازه رادین · پخش خودکار شبانه‌روزی</h3>
        <label><input type="checkbox" name="livePulseEnabled" ${x.livePulseEnabled !== false ? "checked" : ""}> فعال‌بودن نبض تازه</label>
        <label>مدت نمایش هر کارت (ثانیه)
          <input type="number" name="livePulseIntervalSeconds" min="10" max="30" value="${Math.max(10, Math.min(30, Number(x.livePulseIntervalSeconds) || 10))}">
        </label>
        <div class="grid">
          <label>سهمیه خبر در ۲۴ ساعت<input type="number" name="livePulseNewsPerDay" min="0" max="100" value="${x.livePulseNewsPerDay ?? 12}"></label>
          <label>سهمیه تبلیغ در ۲۴ ساعت<input type="number" name="livePulseAdsPerDay" min="0" max="100" value="${x.livePulseAdsPerDay ?? 8}"></label>
          <label>سهمیه تخفیف در ۲۴ ساعت<input type="number" name="livePulseDiscountsPerDay" min="0" max="100" value="${x.livePulseDiscountsPerDay ?? 8}"></label>
          <label>سهمیه محصول در ۲۴ ساعت<input type="number" name="livePulseProductsPerDay" min="0" max="100" value="${x.livePulseProductsPerDay ?? 12}"></label>
          <label>سهمیه سبد ترکیبی در ۲۴ ساعت<input type="number" name="livePulseBasketsPerDay" min="0" max="100" value="${x.livePulseBasketsPerDay ?? 8}"></label>
          <label>سهمیه مطالب باشگاه در ۲۴ ساعت<input type="number" name="livePulseClubPerDay" min="0" max="100" value="${x.livePulseClubPerDay ?? 8}"></label>
        </div>
        <p class="muted">انتخاب و ترتیب محتوا خودکار است؛ سهمیه صفر یعنی آن گروه در نبض پخش نشود. محتوا فقط در صورت داشتن مقصد واقعی منتشر می‌شود.</p>
        <label>فاصله بررسی زمان‌بندی (دقیقه)
          <input type="number" name="intervalMinutes" min="60" max="1440" value="${Math.max(60, Number(x.intervalMinutes) || 60)}">
        </label>
        <p>آخرین بررسی: ${x.lastRunAt ? new Date(x.lastRunAt).toLocaleString("fa-IR") : "هنوز ثبت نشده"}</p>
        <button class="btn" type="submit">ذخیره تنظیمات</button>
      </form>`;
    el("clubAutomationSettingsForm").onsubmit = async e => {
      e.preventDefault();
      const f = e.currentTarget;
      const body = {
        enabled: f.enabled.checked,
        contentEnabled: f.contentEnabled.checked,
        pollsEnabled: f.pollsEnabled.checked,
        contestsEnabled: f.contestsEnabled.checked,
        intervalMinutes: Number(f.intervalMinutes.value),
        livePulseEnabled: f.livePulseEnabled.checked,
        livePulseIntervalSeconds: Number(f.livePulseIntervalSeconds.value),
        livePulseNewsPerDay: Number(f.livePulseNewsPerDay.value),
        livePulseAdsPerDay: Number(f.livePulseAdsPerDay.value),
        livePulseDiscountsPerDay: Number(f.livePulseDiscountsPerDay.value),
        livePulseProductsPerDay: Number(f.livePulseProductsPerDay.value),
        livePulseBasketsPerDay: Number(f.livePulseBasketsPerDay.value),
        livePulseClubPerDay: Number(f.livePulseClubPerDay.value)
      };
      try {
        await api("/admin/club/automation", { method: "PATCH", body: JSON.stringify(body) });
        alert("تنظیمات ذخیره شد.");
        await load();
      } catch (error) { alert(error.message); }
    };

    el("clubAutomationRuns").innerHTML = data.runs.length ? data.runs.map(r => `
      <article class="card" style="margin:8px 0;padding:12px">
        <strong>${r.status === "SUCCESS" ? "موفق" : r.status === "FAILED" ? "ناموفق" : "در حال اجرا"}</strong>
        <span>${new Date(r.startedAt).toLocaleString("fa-IR")}</span>
        ${r.error ? `<p>${esc(r.error)}</p>` : ""}
        ${r.result ? `<pre>${esc(JSON.stringify(r.result, null, 2))}</pre>` : ""}
      </article>`).join("") : "هنوز گزارشی ثبت نشده است.";
    el("clubAutomationRuns").insertAdjacentHTML("beforeend", clubAdminPaginationMarkup(data.pagination));
  };
  el("clubAutomationRuns").addEventListener("click", event => {
    const button=event.target.closest("[data-club-page]");
    if(!button||button.disabled)return;
    runsPage=Math.max(1,runsPage+(button.dataset.clubPage==="next"?1:-1));
    load().catch(error=>alert(error.message));
  });
  try { await load(); } catch (error) { main.innerHTML = `<p>${esc(error.message)}</p>`; }
}


async function clubNewsPage() {
  const root = document.getElementById("main");
  let page = 1;
  const pageSize = 25;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);

  const statusNames = {
    NEEDS_TRANSLATION: "نیازمند ترجمه",
    TRANSLATED: "ترجمه‌شده",
    PENDING_APPROVAL: "آماده تأیید",
    PUBLISHED: "منتشرشده",
    REJECTED: "ردشده",
    ARCHIVED: "بایگانی‌شده"
  };

  root.innerHTML = `
    <section class="panel">
      <h2>مدیریت خبرهای فناوری باشگاه رادین</h2>
      <p class="muted">خبرها به‌صورت خودکار دریافت می‌شوند. ترجمه و انتشار عمومی فقط پس از بررسی و تأیید مدیریت انجام می‌شود.</p>
      <div class="panel" style="margin:12px 0">
        <b>دریافت خودکار خبرها</b>
        <span id="clubNewsAutomationState" class="muted">در حال بررسی...</span>
        <button class="btn alt" id="clubNewsAutomationToggle">...</button>
      </div>
      <div id="clubNewsSummary" class="grid"></div>
      <h3>منابع خبری</h3>
      <div id="clubNewsSources" class="grid"></div>
      <div class="row" style="align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <h3>صف خبرهای دریافتی</h3>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="btn" id="clubNewsTranslateBatch">ترجمه ۵۰ خبر بعدی</button>
          <button class="btn alt" id="clubNewsRefresh">به‌روزرسانی</button>
        </div>
      </div>
      <form id="clubNewsFilters" class="row" style="gap:8px;flex-wrap:wrap;align-items:end">
        <label>وضعیت خبر
          <select id="clubNewsStatusFilter">
            <option value="">همه وضعیت‌ها</option>
            <option value="NEEDS_TRANSLATION">نیازمند ترجمه</option>
            <option value="TRANSLATED">ترجمه‌شده</option>
            <option value="PENDING_APPROVAL">آماده تأیید</option>
            <option value="PUBLISHED">منتشرشده</option>
            <option value="REJECTED">ردشده</option>
            <option value="ARCHIVED">بایگانی‌شده</option>
          </select>
        </label>
        <label style="flex:1;min-width:180px">جست‌وجو در عنوان، خلاصه یا لینک
          <input id="clubNewsSearch" type="search" maxlength="200" placeholder="نام موضوع یا کلمه کلیدی">
        </label>
        <button class="btn" type="submit">اعمال فیلتر</button>
        <button class="btn alt" id="clubNewsClearFilters" type="button">پاک‌کردن فیلتر</button>
      </form>
      <p class="muted">هر بار حداکثر ۵۰ خبر در دسته‌های ۵تایی ترجمه می‌شود. هزینه مصرف مدل از اعتبار پیش‌پرداختی AI Gateway کسر می‌شود؛ خبرها فقط برای تأیید آماده می‌شوند و بدون تأیید مدیریت منتشر نخواهند شد.</p>
      <div id="clubNewsItems"></div>
    </section>`;

  const summary = document.getElementById("clubNewsSummary");
  const sourcesBox = document.getElementById("clubNewsSources");
  const itemsBox = document.getElementById("clubNewsItems");
  let pendingTranslationCount = 0;

  async function load() {
    summary.innerHTML = "در حال دریافت اطلاعات...";
    const params = new URLSearchParams({ newsPage: String(page), newsPageSize: String(pageSize) });
    const statusFilter = document.getElementById("clubNewsStatusFilter").value;
    const searchTerm = document.getElementById("clubNewsSearch").value.trim();
    if (statusFilter) params.set("status", statusFilter);
    if (searchTerm) params.set("q", searchTerm);
    const [data, automation] = await Promise.all([
      api("/admin/club/news?" + params.toString()),
      api("/admin/club/automation")
    ]);

    const newsEnabled = automation.settings.newsEnabled !== false;
    document.getElementById("clubNewsAutomationState").textContent =
      newsEnabled ? "فعال؛ بررسی منابع در بازه شش‌ساعته" : "غیرفعال";
    document.getElementById("clubNewsAutomationToggle").textContent =
      newsEnabled ? "غیرفعال کردن دریافت خودکار" : "فعال کردن دریافت خودکار";

    const counts = Object.fromEntries(
      (data.counts || []).map(x => [x.status, x._count?._all || 0])
    );
    pendingTranslationCount = Number(counts.NEEDS_TRANSLATION || 0);
    document.getElementById("clubNewsTranslateBatch").disabled = pendingTranslationCount === 0;
    document.getElementById("clubNewsTranslateBatch").textContent = pendingTranslationCount === 0 ? "صف ترجمه خالی است" : "ترجمه ۵۰ خبر بعدی (" + pendingTranslationCount + " در صف)";

    summary.innerHTML = `
      <div class="panel"><b>${counts.NEEDS_TRANSLATION || 0}</b><p>نیازمند ترجمه</p></div>
      <div class="panel"><b>${counts.PENDING_APPROVAL || 0}</b><p>آماده تأیید</p></div>
      <div class="panel"><b>${counts.PUBLISHED || 0}</b><p>منتشرشده</p></div>
      <div class="panel"><b>${Number(data.pagination?.total || 0)}</b><p>خبرهای منطبق با فیلتر</p></div>`;

    sourcesBox.innerHTML = (data.sources || []).map(source => `
      <div class="panel" style="margin:5px 0">
        <b>${esc(source.name)}</b>
        <p class="muted">${esc(source.url)}</p>
        <p>${source.enabled ? "فعال" : "غیرفعال"} ·
        ${source.lastSuccessAt ? "آخرین دریافت موفق: " + esc(new Date(source.lastSuccessAt).toLocaleString("fa-IR")) : "هنوز دریافت موفق نداشته"}
        </p>
        ${source.lastError ? `<p style="color:#b45309">خطا: ${esc(source.lastError)}</p>` : ""}
        <button class="btn alt" data-source-toggle="${esc(source.id)}" data-enabled="${source.enabled}">
          ${source.enabled ? "غیرفعال کردن منبع" : "فعال کردن منبع"}
        </button>
      </div>`).join("") || "<p>منبعی ثبت نشده است.</p>";

    itemsBox.innerHTML = (data.items || []).map(item => `
      <article class="panel" style="margin:12px 0">
        <div class="row" style="justify-content:space-between;gap:10px;flex-wrap:wrap">
          <b>${esc(item.source?.name || "منبع خبری")}</b>
          <span class="muted">${esc(statusNames[item.status] || item.status)}</span>
        </div>
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.excerpt)}</p>
        <p><a href="${esc(item.externalUrl)}" target="_blank" rel="noopener noreferrer">مشاهده خبر اصلی</a></p>
        ${item.imageUrl ? `<img src="${esc(item.imageUrl)}" alt="" style="max-width:180px;border-radius:10px">` : ""}
        <label>عنوان فارسی</label>
        <input id="newsTitle-${esc(item.id)}" value="${esc(item.translatedTitle || "")}" maxlength="250" placeholder="عنوان فارسی خبر" ${["NEEDS_TRANSLATION","TRANSLATED","PENDING_APPROVAL"].includes(item.status) ? "" : "readonly"}>
        <label>خلاصه فارسی</label>
        <textarea id="newsSummary-${esc(item.id)}" rows="3" maxlength="1200" placeholder="خلاصه روان و دقیق فارسی" ${["NEEDS_TRANSLATION","TRANSLATED","PENDING_APPROVAL"].includes(item.status) ? "" : "readonly"}>${esc(item.translatedSummary || "")}</textarea>
        <label>متن فارسی خبر</label>
        <textarea id="newsBody-${esc(item.id)}" rows="6" maxlength="12000" placeholder="متن فارسی بازنویسی‌شده و قابل انتشار" ${["NEEDS_TRANSLATION","TRANSLATED","PENDING_APPROVAL"].includes(item.status) ? "" : "readonly"}>${esc(item.translatedBody || "")}</textarea>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
          ${["NEEDS_TRANSLATION","TRANSLATED","PENDING_APPROVAL"].includes(item.status) ? `
            <button class="btn" data-news-save="${esc(item.id)}">ذخیره ترجمه فارسی</button>
            <button class="btn alt" data-news-reject="${esc(item.id)}">رد خبر</button>` : ""}
          ${item.status === "PENDING_APPROVAL" ? `
            <button class="btn" data-news-publish="${esc(item.id)}">تأیید و انتشار عمومی</button>` : ""}
          ${item.status === "PUBLISHED" ? `
            <button class="btn alt" data-news-archive="${esc(item.id)}">بایگانی خبر</button>` : ""}
        </div>
      </article>`).join("") || "<p>هنوز خبری دریافت نشده است.</p>";
    itemsBox.insertAdjacentHTML("beforeend", clubAdminPaginationMarkup(data.pagination));
  }

  document.getElementById("clubNewsAutomationToggle").onclick = async () => {
    try {
      const current = await api("/admin/club/automation");
      await api("/admin/club/automation", {
        method: "PATCH",
        body: JSON.stringify({
          newsEnabled: current.settings.newsEnabled === false
        })
      });
      await load();
    } catch (e) {
      alert(e.message);
    }
  };

  document.getElementById("clubNewsTranslateBatch").onclick = async event => {
    const button = event.currentTarget;
    if (!pendingTranslationCount) return;
    if (!confirm("این عملیات حداکثر ۵۰ خبر را در دسته‌های ۵تایی ترجمه می‌کند. هزینه مصرف مدل از اعتبار پیش‌پرداختی AI Gateway کسر می‌شود. خبرها منتشر نمی‌شوند و برای تأیید مدیریت باقی می‌مانند. ادامه می‌دهی؟")) return;
    const initialCount = pendingTranslationCount;
    let translatedTotal = 0;
    let completedBatches = 0;
    button.disabled = true;
    try {
      while (pendingTranslationCount > 0 && completedBatches < 10) {
        button.textContent = "در حال ترجمه... " + translatedTotal + " از " + initialCount;
        const result = await api("/admin/club/news/translate-batch", {
          method: "POST",
          body: JSON.stringify({ limit: 5 })
        });
        completedBatches++;
        translatedTotal += Number(result.translated || 0);
        pendingTranslationCount = Number(result.remaining || 0);
        if (!result.translated && result.requested) break;
      }
      page = 1;
      await load();
      alert(translatedTotal
        ? translatedTotal + " خبر ترجمه و برای تأیید آماده شد. " + pendingTranslationCount + " خبر در صف باقی مانده است."
        : "ترجمه‌ای انجام نشد؛ وضعیت درگاه هوش مصنوعی یا قالب خروجی را بررسی کن.");
    } catch (error) {
      await load().catch(() => {});
      alert(error.message);
    } finally {
      button.disabled = pendingTranslationCount === 0;
      button.textContent = pendingTranslationCount === 0 ? "صف ترجمه خالی است" : "ترجمه ۵۰ خبر بعدی (" + pendingTranslationCount + " در صف)";
    }
  };

  itemsBox.addEventListener("click", event => {
    const button=event.target.closest("[data-club-page]");
    if(!button||button.disabled)return;
    page=Math.max(1,page+(button.dataset.clubPage==="next"?1:-1));
    load().catch(e=>alert(e.message));
  });
  document.getElementById("clubNewsFilters").addEventListener("submit", event => {
    event.preventDefault();
    page = 1;
    load().catch(error => alert(error.message));
  });
  document.getElementById("clubNewsClearFilters").onclick = () => {
    document.getElementById("clubNewsStatusFilter").value = "";
    document.getElementById("clubNewsSearch").value = "";
    page = 1;
    load().catch(error => alert(error.message));
  };
  document.getElementById("clubNewsRefresh").onclick = () => load().catch(e => alert(e.message));

  sourcesBox.onclick = async event => {
    const button = event.target.closest("[data-source-toggle]");
    if (!button) return;
    try {
      await api(`/admin/club/news/sources/${button.dataset.sourceToggle}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: button.dataset.enabled !== "true" })
      });
      await load();
    } catch (e) {
      alert(e.message);
    }
  };

  itemsBox.onclick = async event => {
    const button = event.target.closest("button");
    if (!button) return;
    const id = button.dataset.newsSave || button.dataset.newsPublish || button.dataset.newsReject || button.dataset.newsArchive;
    if (!id) return;

    try {
      if (button.dataset.newsSave) {
        const translatedTitle = document.getElementById(`newsTitle-${id}`).value.trim();
        const translatedSummary = document.getElementById(`newsSummary-${id}`).value.trim();
        const translatedBody = document.getElementById(`newsBody-${id}`).value.trim();

        await api(`/admin/club/news/items/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ translatedTitle, translatedSummary, translatedBody })
        });
        alert("ترجمه فارسی ذخیره شد و برای تأیید آماده است.");
      } else if (button.dataset.newsPublish) {
        if (!confirm("آیا ترجمه فارسی بررسی شده و برای انتشار عمومی تأیید می‌شود؟")) return;
        await api(`/admin/club/news/items/${id}/publish`, { method: "POST" });
        alert("خبر فارسی منتشر شد.");
      } else if (button.dataset.newsReject) {
        if (!confirm("این خبر رد شود؟")) return;
        await api(`/admin/club/news/items/${id}/reject`, { method: "PATCH" });
        alert("خبر رد شد.");
      } else if (button.dataset.newsArchive) {
        if (!confirm("خبر از بخش منتشرشده خارج و به بایگانی منتقل شود؟")) return;
        await api("/admin/club/news/items/" + id + "/archive", { method: "POST" });
        alert("خبر و مطلب باشگاه بایگانی شدند.");
      }
      await load();
    } catch (e) {
      alert(e.message);
    }
  };

  try {
    await load();
  } catch (e) {
    itemsBox.innerHTML = `<p>دریافت اطلاعات ناموفق بود: ${esc(e.message)}</p>`;
  }
}


async function clubReferralsPage() {
  const root = document.getElementById("main");
  root.innerHTML = `
    <section class="panel">
      <h2>پیگیری معرفی دوستان</h2>
      <p class="muted">وضعیت دعوت‌ها، خرید واجد شرایط و اعتبار واقعی ثبت‌شده برای معرف را یکجا بررسی کن. رد کردن فقط برای دعوت‌های در انتظار مجاز است؛ اعتبارهای محاسبه‌شده با اصلاح حسابداری مدیریت می‌شوند.</p>
      <form id="clubReferralFilters" class="form-grid">
        <label>جست‌وجو در نام، موبایل یا کد دعوت
          <input id="clubReferralSearch" maxlength="120" placeholder="نام، شماره موبایل یا کد ۸ رقمی">
        </label>
        <label>وضعیت دعوت
          <select id="clubReferralStatus">
            <option value="ALL">همه وضعیت‌ها</option>
            <option value="PENDING">در انتظار خرید واجد شرایط</option>
            <option value="QUALIFIED">واجد شرایط</option>
            <option value="REWARDED">دارای پاداش</option>
            <option value="REJECTED">ردشده</option>
          </select>
        </label>
        <button class="btn" type="submit">اعمال فیلتر</button>
      </form>
      <div id="clubReferralCounts" class="muted">در حال دریافت...</div>
      <div id="clubReferralList"></div>
    </section>`;
  let page = 1;
  const pageSize = 50;
  const list = document.getElementById("clubReferralList");
  const countsBox = document.getElementById("clubReferralCounts");
  const statusNames = {
    PENDING: "در انتظار خرید واجد شرایط",
    QUALIFIED: "واجد شرایط",
    REWARDED: "پاداش ثبت‌شده",
    REJECTED: "ردشده"
  };
  const amount = value => {
    try { return BigInt(value || 0).toLocaleString("fa-IR") + " تومان"; }
    catch { return "۰ تومان"; }
  };
  const date = value => value ? new Date(value).toLocaleString("fa-IR") : "—";
  async function load() {
    countsBox.textContent = "در حال دریافت دعوت‌ها...";
    const params = new URLSearchParams({
      referralsPage: String(page),
      referralsPageSize: String(pageSize),
      status: document.getElementById("clubReferralStatus").value
    });
    const search = document.getElementById("clubReferralSearch").value.trim();
    if (search) params.set("search", search);
    const data = await api("/admin/club/referrals?" + params.toString());
    const counts = data.counts || {};
    countsBox.textContent =
      "کل دعوت‌ها: " + quantity(counts.total) +
      " · در انتظار: " + quantity(counts.PENDING) +
      " · واجد شرایط: " + quantity(counts.QUALIFIED) +
      " · پاداش‌گرفته: " + quantity(counts.REWARDED) +
      " · ردشده: " + quantity(counts.REJECTED);
    list.innerHTML = (data.items || []).map(item => {
      const credit = item.creditSummary || {};
      return `<article class="panel" style="margin-top:12px">
        <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <strong>${esc(item.inviter?.fullName || "معرف")} ← ${esc(item.invitee?.fullName || "عضو دعوت‌شده")}</strong>
          <span class="badge">${esc(statusNames[item.status] || item.status)}</span>
        </div>
        <p>موبایل معرف: ${esc(item.inviter?.mobile || "—")} · موبایل عضو: ${esc(item.invitee?.mobile || "—")}</p>
        <p>کد دعوت: <b>${esc(item.referralCode)}</b> · ثبت: ${esc(date(item.createdAt))}</p>
        <p>خرید واجد شرایط: ${esc(date(item.qualifiedAt))} · پایان اعتبار: ${esc(date(item.expiresAt))} · نرخ ثبت‌شده: ${item.rewardRateBps == null ? "—" : (Number(item.rewardRateBps) / 100).toLocaleString("fa-IR") + "%"}</p>
        <div class="row" style="gap:12px;flex-wrap:wrap">
          <span>سود مبنا: <b>${amount(credit.profitBase)}</b></span>
          <span>اعتبار خالص: <b>${amount(credit.net)}</b></span>
          <span>کسب‌شده: ${amount(credit.earned)}</span>
          <span>اصلاح‌شده: ${amount(credit.reversed)}</span>
          <span>سفارش‌های واجد شرایط: ${quantity(credit.orders)}</span>
        </div>
        ${item.status === "PENDING" ? `<button class="btn alt" type="button" data-referral-reject="${esc(item.id)}">رد دعوت در انتظار</button>` : ""}
      </article>`;
    }).join("") || "<p>دعوتی با این فیلتر پیدا نشد.</p>";
    const meta = data.pagination || {page, total:0, totalPages:0, hasPrevious:false, hasNext:false};
    list.insertAdjacentHTML("beforeend", `
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px">
        <span class="muted">صفحه ${quantity(meta.page)} از ${quantity(meta.totalPages)} · ${quantity(meta.total)} دعوت</span>
        <div class="row" style="gap:8px">
          <button class="btn alt" type="button" data-referral-page="prev" ${!meta.hasPrevious ? "disabled" : ""}>قبلی</button>
          <button class="btn alt" type="button" data-referral-page="next" ${!meta.hasNext ? "disabled" : ""}>بعدی</button>
        </div>
      </div>`);
  }
  document.getElementById("clubReferralFilters").onsubmit = event => {
    event.preventDefault();
    page = 1;
    load().catch(error => { list.textContent = error.message; });
  };
  document.getElementById("clubReferralStatus").onchange = () => {
    page = 1;
    load().catch(error => { list.textContent = error.message; });
  };
  list.addEventListener("click", async event => {
    const pager = event.target.closest("[data-referral-page]");
    if (pager && !pager.disabled) {
      page = Math.max(1, page + (pager.dataset.referralPage === "next" ? 1 : -1));
      load().catch(error => { list.textContent = error.message; });
      return;
    }
    const reject = event.target.closest("[data-referral-reject]");
    if (!reject) return;
    if (!confirm("این دعوتِ هنوز واجد شرایط نشده رد شود؟ این کار پس از ثبت خرید واجد شرایط قابل برگشت از همین صفحه نیست.")) return;
    reject.disabled = true;
    try {
      const result = await api("/admin/club/referrals/" + encodeURIComponent(reject.dataset.referralReject) + "/reject", {method:"PATCH"});
      countsBox.textContent = result.message || "دعوت رد شد.";
      await load();
    } catch (error) {
      countsBox.textContent = error.message;
      reject.disabled = false;
    }
  });
  await load();
}

async function clubReferralSettingsPage() {
  const root = document.getElementById("main");
  root.innerHTML = `<section class="panel">
    <h2>اعتبار حاصل از معرفی دوستان</h2>
    <p class="muted">اعتبار معرف بر اساس سود واقعی سفارش‌های تکمیل‌شده محاسبه می‌شود. مرجوعی‌ها نیز در محاسبه اصلاح می‌شوند.</p>
    <div id="referralSettingsStatus" class="muted">در حال دریافت تنظیمات...</div>
    <form id="referralSettingsForm" class="form-grid">
      <label>وضعیت طرح
        <select id="referralEnabled"><option value="true">فعال</option><option value="false">غیرفعال</option></select>
      </label>
      <label>درصد از سود واقعی
        <input id="referralRate" type="number" min="0" max="100" step="0.1" required>
      </label>
      <label>مدت اعتبار دعوت (ماه)
        <input id="referralMonths" type="number" min="1" max="60" step="1" required>
      </label>
      <button class="btn" type="submit">ذخیره تنظیمات</button>
    </form>
    <p class="muted">مقدار آغازین: ۵٪ سود واقعی تا ۱۲ ماه از اولین خرید تکمیل‌شده. نرخ هر سفارش قبلی ثابت می‌ماند و تغییر تنظیمات روی محاسبات بعدی اثر می‌گذارد.</p>
  </section>`;

  const status = document.getElementById("referralSettingsStatus");
  try {
    const data = await api("/admin/club/referral-settings");
    document.getElementById("referralEnabled").value = String(data.enabled);
    document.getElementById("referralRate").value = (Number(data.rateBps) / 100).toString();
    document.getElementById("referralMonths").value = data.validityMonths;
    status.textContent = "تنظیمات فعلی دریافت شد.";
  } catch (error) {
    status.textContent = error.message || "دریافت تنظیمات ناموفق بود.";
  }

  document.getElementById("referralSettingsForm").onsubmit = async event => {
    event.preventDefault();
    const rate = Number(document.getElementById("referralRate").value);
    const months = Number(document.getElementById("referralMonths").value);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100 ||
        !Number.isInteger(months) || months < 1 || months > 60) {
      alert("نرخ یا مدت طرح معتبر نیست.");
      return;
    }
    try {
      const result = await api("/admin/club/referral-settings", {
        method: "PATCH",
        body: JSON.stringify({
          enabled: document.getElementById("referralEnabled").value === "true",
          rateBps: Math.round(rate * 100),
          validityMonths: months
        })
      });
      status.textContent = result.message || "تنظیمات ذخیره شد.";
    } catch (error) { alert(error.message); }
  };
}

(() => {
  "use strict";
  const root=document.getElementById("radinLiveMonitor");
  const track=document.getElementById("radinMonitorTrack");
  const dots=document.getElementById("radinMonitorDots");
  const status=document.getElementById("radinMonitorStatus");
  const prev=document.getElementById("radinMonitorPrev");
  const next=document.getElementById("radinMonitorNext");
  const api=String(window.RADIN_CONFIG?.API_BASE_URL||"").replace(/\/+$/,"");
  if(!root||!track||!dots||!api)return;
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeUrl=v=>{try{const u=new URL(String(v||""),location.origin);return ["https:","http:"].includes(u.protocol)?u.href:"";}catch{return "";}};
  const money=v=>{const n=Number(v||0);return n>0?window.RadinLocale.formatMoney(n):"";};
  const list=(d,...keys)=>Array.isArray(d)?d:keys.map(k=>d?.[k]).find(Array.isArray)||[];
  const label={news:"خبر تازه",ads:"تبلیغ ویژه",discounts:"پیشنهاد تخفیف",products:"محصول رادین",baskets:"سبد ترکیبی",club:"تازه‌های باشگاه"};
  let slides=[],index=0,timer=null,refreshTimer=null,paused=false,loading=false,settings={enabled:true,intervalSeconds:10,quotas:{news:12,ads:8,discounts:8,products:12,baskets:8,club:8}};
  const historyKey="radin-live-pulse-history-v1";
  const readHistory=()=>{try{const x=JSON.parse(localStorage.getItem(historyKey)||"[]");return Array.isArray(x)?x.filter(v=>Date.now()-Number(v.at)<86400000):[];}catch{return [];}};
  const writeHistory=x=>{try{localStorage.setItem(historyKey,JSON.stringify(x.slice(-500)));}catch{}};
  async function get(path){try{const r=await fetch(api+path,{cache:"no-store",headers:{Accept:"application/json"}});return r.ok?await r.json():null;}catch{return null;}}
  const shuffle=a=>{const x=a.slice();for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
  function fallbackImage(kind,alt){
    const title=String(alt||"");
    if(kind==="news")return "/assets/club/hero-gadgets.svg";
    if(kind==="club"&&/باتری|شارژ|مصرف|ظرفیت/.test(title))return "/assets/club/guide-battery.svg";
    if(kind==="club"&&/کابل|سیم|انتقال داده/.test(title))return "/assets/club/guide-cable.svg";
    if(kind==="club"&&/صدا|هندزفری|هدفون|میکروفون/.test(title))return "/assets/club/guide-audio.svg";
    return "/assets/club/hero-gadgets.svg";
  }
  function image(v,alt,kind){
    const fallback=fallbackImage(kind,alt),src=safeUrl(v)||fallback;
    return '<img src="'+esc(src)+'" data-fallback="'+esc(fallback)+'" alt="'+esc(alt)+'" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=this.dataset.fallback">';
  }
  function productItem(p){const v=(p.variants||[]).find(x=>Number(x.stockQuantity)>0);if(!p.id||!v)return null;return {id:"product:"+p.id,kind:"products",title:p.name,image:p.imageUrl||(p.images||[])[0],summary:[p.brand,p.category?.name].filter(Boolean).join(" · ")||"موجود در فروشگاه رادین",price:v.retailPrice||v.displayPrice,action:"مشاهده محصول",html:'<button type="button" class="radin-pulse-cta" data-pulse-product="'+esc(p.id)+'">مشاهده و انتخاب محصول</button>'};}
  function basketItem(b){if(!b.id||Number(b.availableQuantity)<=0||Number(b.finalPrice)<=0)return null;const discounted=Number(b.discountAmount)>0;return {id:"basket:"+b.id,kind:discounted?"discounts":"baskets",title:b.title,image:b.imageUrl,summary:b.description||"سبد آماده با چند کالای کاربردی",price:b.finalPrice,oldPrice:b.subtotal,action:"جزئیات سبد",html:'<button type="button" class="radin-pulse-cta" data-pulse-basket="'+esc(b.id)+'">جزئیات و سفارش سبد</button>',basket:b};}
  function contentItem(c){if(!c.id||!c.title)return null;const type=String(c.type||"").toUpperCase();const kind=type==="NEWS"||type==="AUTO_NEWS"?"news":type==="ADVERTISEMENT"||type==="GADGET"||type==="AUTO_GADGET"?"ads":type==="OFFER"?"discounts":"club";const source=safeUrl(c.sourceUrl);return {id:"content:"+c.id,kind,title:c.title,image:c.imageUrl,summary:c.summary||c.body||"برای مطالعه جزئیات باز کن",action:"مطالعه جزئیات",html:'<button type="button" class="radin-pulse-cta" data-pulse-content="'+esc(c.id)+'">مطالعه کامل</button>',content:c,source};}
  function makePlan(data){
    const products=list(data.products).map(productItem).filter(Boolean);
    const baskets=list(data.baskets).map(basketItem).filter(Boolean);
    const content=list(data.content,"items","content").map(contentItem).filter(Boolean);
    const groups={news:[],ads:[],discounts:[],products,baskets:[],club:[]};
    for(const item of baskets){groups[item.kind].push(item);}
    for(const item of content){groups[item.kind].push(item);}
    const old=readHistory(),used=new Set(old.map(x=>x.id));
    const remaining={};
    for(const key of Object.keys(groups)){
      const quota=Math.max(0,Number(settings.quotas?.[key]??0));
      const already=old.filter(x=>x.kind===key).length;
      remaining[key]=Math.max(0,quota-already);
      groups[key]=shuffle(groups[key].filter(x=>!used.has(x.id))).slice(0,remaining[key]);
    }
    const plan=[],keys=shuffle(Object.keys(groups).filter(k=>groups[k].length));
    let last="";
    while(keys.some(k=>groups[k].length)){
      const candidates=keys.filter(k=>groups[k].length&&k!==last);
      const key=(candidates.length?candidates:keys.filter(k=>groups[k].length))[0];
      if(!key)break;
      plan.push(groups[key].shift());last=key;
    }
    if(!plan.length){
      const fallback=shuffle(Object.values(data).flatMap(x=>Array.isArray(x)?x:[]).map(x=>null).filter(Boolean));
      void fallback;
    }
    return plan;
  }
  function show(i){if(!slides.length)return;index=(i+slides.length)%slides.length;track.style.transform="translateX(-"+index*100+"%)";[...track.children].forEach((el,n)=>{el.setAttribute("aria-hidden",String(n!==index));el.inert=n!==index;});[...dots.children].forEach((el,n)=>{el.classList.toggle("is-active",n===index);if(n===index)el.setAttribute("aria-current","true");else el.removeAttribute("aria-current");});status.textContent=window.RadinLocale.formatNumber(index+1)+" از "+window.RadinLocale.formatNumber(slides.length)+" · "+label[slides[index].kind];const item=slides[index];const seen=readHistory();if(!seen.some(x=>x.id===item.id)){seen.push({id:item.id,kind:item.kind,at:Date.now()});writeHistory(seen);}}
  function stop(){clearInterval(timer);timer=null;}
  function start(){stop();if(paused||slides.length<2||document.hidden||!settings.enabled)return;timer=setInterval(()=>show(index+1),Math.max(10,Number(settings.intervalSeconds)||10)*1000);}
  function render(plan){
    slides=plan;
    if(!settings.enabled||!slides.length){root.classList.add("hidden");status.textContent=settings.enabled?"محتوای تازهٔ واجد شرایط در دسترس نیست":"پخش خودکار غیرفعال است";stop();return;}
    track.innerHTML=slides.map((x,i)=>'<div class="radin-monitor-slide" aria-hidden="'+(i!==0)+'"><article class="radin-pulse-card" tabindex="0" role="link" aria-label="بازکردن '+esc(x.title)+'" data-kind="'+esc(x.kind)+'"><div class="radin-pulse-art">'+image(x.image,x.title,x.kind)+'<span class="radin-pulse-art-label">'+label[x.kind]+'</span></div><div class="radin-pulse-copy"><span class="radin-pulse-kicker">RADIN · LIVE</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.summary)+'</p><div class="radin-pulse-prices">'+(x.oldPrice?'<del>'+money(x.oldPrice)+'</del>':"")+(x.price?'<strong>'+money(x.price)+'</strong>':"")+'</div>'+x.html+'</div></article></div>').join("");
    dots.innerHTML=slides.map((x,i)=>'<button type="button" data-pulse-dot="'+i+'" aria-label="نمایش '+esc(x.title)+'" '+(i===0?'aria-current="true"':'')+'></button>').join("");
    index=0;root.classList.remove("hidden");show(0);start();
  }
  function openBasket(id){const b=slides.find(x=>x.id==="basket:"+id)?.basket;if(!b)return;document.getElementById("radinPulseDetail")?.remove();const box=document.createElement("div");box.id="radinPulseDetail";box.className="radin-pulse-dialog";box.innerHTML='<button class="radin-pulse-dialog-backdrop" data-pulse-close aria-label="بستن"></button><section role="dialog" aria-modal="true" aria-label="'+esc(b.title)+'"><button type="button" data-pulse-close class="radin-pulse-dialog-close">بستن ×</button><h2>'+esc(b.title)+'</h2><p>'+esc(b.description||"")+'</p><ul>'+list(b.items).map(i=>'<li>'+esc(i.productName)+' · '+esc(i.variantTitle)+' × '+esc(i.quantity)+'</li>').join("")+'</ul><strong>'+money(b.finalPrice)+'</strong><button type="button" class="radin-pulse-cta" data-pulse-add="'+esc(id)+'">افزودن همین سبد به خرید</button></section>';document.body.appendChild(box);}
  function openContent(item){if(!item)return;if(typeof window.RadinOpenClubContent==="function"){window.RadinOpenClubContent(item);return;}const d=document.createElement("div");d.className="radin-pulse-dialog";d.innerHTML='<button class="radin-pulse-dialog-backdrop" data-pulse-close></button><section role="dialog" aria-modal="true"><button data-pulse-close>بستن ×</button><h2>'+esc(item.title)+'</h2><p>'+esc(item.body||item.summary)+'</p>'+(safeUrl(item.sourceUrl)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(safeUrl(item.sourceUrl))+'">مشاهده منبع اصلی</a>':"")+'</section>';document.body.appendChild(d);}
  function openItem(item){if(!item)return;if(item.kind==="products"){const input=document.getElementById("search");if(!input)return;input.value=item.title;input.dispatchEvent(new Event("input",{bubbles:true}));setTimeout(()=>document.querySelector(".radin-products-showcase")?.scrollIntoView({behavior:"smooth",block:"start"}),120);return;}if(item.kind==="baskets"||item.kind==="discounts"&&item.basket){openBasket(item.id.slice(7));return;}if(item.content){openContent(item.content);}}
  track.addEventListener("click",e=>{const b=e.target.closest("[data-pulse-basket]");if(b){openBasket(b.dataset.pulseBasket);return;}const c=e.target.closest("[data-pulse-content]");if(c){openContent(slides.find(x=>x.id==="content:"+c.dataset.pulseContent)?.content);return;}const p=e.target.closest("[data-pulse-product]");if(p){openItem(slides.find(x=>x.id==="product:"+p.dataset.pulseProduct));return;}const card=e.target.closest(".radin-pulse-card");if(card&&!e.target.closest("button,a"))openItem(slides[index]);});
  track.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches(".radin-pulse-card")){e.preventDefault();openItem(slides[index]);}});
  document.addEventListener("click",e=>{const close=e.target.closest("[data-pulse-close]");if(close){close.closest(".radin-pulse-dialog")?.remove();return;}const add=e.target.closest("[data-pulse-add]");if(add){const target=document.querySelector('[data-add-combo="'+CSS.escape(add.dataset.pulseAdd)+'"]');if(target){target.click();add.closest(".radin-pulse-dialog")?.remove();}}});
  dots.addEventListener("click",e=>{const b=e.target.closest("[data-pulse-dot]");if(b){show(Number(b.dataset.pulseDot));start();}});
  prev?.addEventListener("click",()=>{show(index-1);start();});next?.addEventListener("click",()=>{show(index+1);start();});
  root.addEventListener("mouseenter",()=>{paused=true;stop();});root.addEventListener("mouseleave",()=>{paused=false;start();});root.addEventListener("focusin",()=>{paused=true;stop();});root.addEventListener("focusout",()=>{if(!root.contains(document.activeElement)){paused=false;start();}});
  document.addEventListener("visibilitychange",()=>document.hidden?stop():start());
  async function refresh(){if(loading)return;loading=true;try{const [p,b,c,s]=await Promise.all([get("/public/products"),get("/public/combo-baskets"),get("/customer/club/content"),get("/public/live-pulse/settings")]);if(s){settings={enabled:s.enabled!==false,intervalSeconds:s.intervalSeconds||10,quotas:s.quotas||settings.quotas};}render(makePlan({products:list(p),baskets:list(b),content:list(c,"items","content")}));}finally{loading=false;}}
  refresh();refreshTimer=setInterval(()=>{if(!document.hidden)refresh();},180000);window.addEventListener("pagehide",()=>{stop();clearInterval(refreshTimer);},{once:true});
})();

const API = "https://radin-store.onrender.com";
let token = "";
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
 <div class="login-panel">
 <div class="login-brand">RADIN</div>
 <div class="login-slogan">انتخاب هوشمندانه، خرید مطمئن</div>
 <h2>ورود مدیر رادین</h2>
 <label class="field">شماره موبایل<input id="mobile" type="tel" autocomplete="username"></label>
 <label class="field">رمز عبور<input id="password" type="password" autocomplete="current-password"></label>
 <button class="btn" id="loginBtn">ورود به پنل</button>
 <div id="message" class="message"></div>
 </div>
 </section>`;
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
  await dashboard();
 }catch(e){
  msg.textContent=e.message||"ارتباط با سرور برقرار نشد.";
 }finally{btn.disabled=false}
}

async function api(path,options={}){
 const r=await fetch(API+path,{
  ...options,
  headers:{
   "Content-Type":"application/json",
   Authorization:"Bearer "+token,
   ...options.headers
  }
 });
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(d.message||"خطا در دریافت اطلاعات");
 return d;
}

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));
const money=n=>new Intl.NumberFormat("fa-IR").format(Number(n||0))+" تومان";
const quantity=n=>new Intl.NumberFormat("fa-IR").format(Number(n||0));

function adminIcon(name){
 const paths={
  products:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M3 11h18M8 7V4h8v3"/>',
  variants:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  stock:'<path d="M3 21V8l9-5 9 5v13z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  alert:'<path d="M12 3 2.8 20h18.4L12 3z"/><path d="M12 9v5m0 3h.01"/>',
  orders:'<path d="M3 3h2l2.2 12.5a2 2 0 0 0 2 1.5h8.6a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>',
  preparing:'<path d="m3 7 9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>'
 };
 return '<svg class="admin-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||'')+'</svg>';
}


async function dashboard(){
 app.innerHTML=`
 <header class="header">
  <div><h1>پنل مدیریت رادین</h1><div class="muted">انتخاب هوشمندانه، خرید مطمئن</div></div>
  <button class="btn alt" id="logout">خروج از حساب</button>
 </header>
 <nav>
  <button class="btn active" id="homeTab">نمای کلی</button>
  <button class="btn alt" id="productsTab">محصولات</button>
  <button class="btn alt" id="categoriesTab">دسته‌بندی‌ها</button>
  <button class="btn alt" id="ordersTab">سفارش‌ها</button>
 </nav>
 <main id="main">
  <section class="panel"><h2>خوش آمدید</h2><p class="muted">در حال آماده‌سازی گزارش مدیریت فروشگاه...</p></section>
 </main>`;
 document.getElementById("logout").onclick=()=>{token="";loginPage()};
 document.getElementById("homeTab").onclick=dashboard;
 document.getElementById("productsTab").onclick=productPage;
 document.getElementById("categoriesTab").onclick=categoriesPage;
 document.getElementById("ordersTab").onclick=ordersPage;
 const main=document.getElementById("main");
 try{
  const results=await Promise.allSettled([api("/admin/products"),api("/admin/orders")]);
  const productData=results[0].status==="fulfilled"?results[0].value:null;
  const orderData=results[1].status==="fulfilled"?results[1].value:null;
  const products=Array.isArray(productData)?productData:(productData?.products||[]);
  const orders=Array.isArray(orderData)?orderData:(orderData?.orders||[]);
  const variants=products.flatMap(p=>(p.variants||[]).filter(v=>p.isActive!==false&&v.isActive!==false));
  const stock=variants.reduce((sum,v)=>sum+Number(v.stockQuantity||0),0);
  const reserved=variants.reduce((sum,v)=>sum+Number(v.reservedQuantity||0),0);
  const available=variants.reduce((sum,v)=>sum+Math.max(0,Number(v.stockQuantity||0)-Number(v.reservedQuantity||0)),0);
  const lowStock=variants.filter(v=>Math.max(0,Number(v.stockQuantity||0)-Number(v.reservedQuantity||0))<=Number(v.minimumStock??3)).length;
  const pending=orders.filter(o=>o.status==="PENDING_REVIEW").length;
  const preparing=orders.filter(o=>o.status==="PREPARING").length;
  const statusLabels={PENDING_REVIEW:"در انتظار بررسی",CONFIRMED:"تأییدشده",PREPARING:"در حال آماده‌سازی",SHIPPED:"ارسال‌شده",DELIVERED:"تحویل‌شده",CANCELLED:"لغوشده",EXPIRED:"منقضی‌شده"};
  const recent=orders.slice(0,5);
  main.innerHTML=`
  <section class="panel">
   <div class="header"><div><h2>نمای کلی فروشگاه</h2><div class="muted">گزارش زنده محصولات، انبار و سفارش‌ها</div></div><button class="btn alt" id="refreshDashboard">به‌روزرسانی</button></div>
   <div class="grid dashboard-stats">
    <article class="item stat-card"><div class="stat-heading">${adminIcon("products")}<span class="muted">محصولات ثبت‌شده</span></div><h2>${productData===null?"—":quantity(products.length)}</h2><div class="muted">تعداد کالاها</div></article>
    <article class="item stat-card"><div class="stat-heading">${adminIcon("variants")}<span class="muted">تنوع‌های کالا</span></div><h2>${productData===null?"—":quantity(variants.length)}</h2><div class="muted">مدل‌ها و انواع ثبت‌شده</div></article>
    <article class="item stat-card"><div class="stat-heading">${adminIcon("stock")}<span class="muted">موجودی قابل فروش</span></div><h2>${productData===null?"—":quantity(available)}</h2><div class="muted">از ${productData===null?"—":quantity(stock)} عدد موجودی کل</div></article>
    <article class="item stat-card"><div class="stat-heading">${adminIcon("alert")}<span class="muted">هشدار کمبود موجودی</span></div><h2>${productData===null?"—":quantity(lowStock)}</h2><div class="muted">تنوع در حداقل موجودی یا کمتر</div></article>
    <article class="item stat-card"><div class="stat-heading">${adminIcon("orders")}<span class="muted">سفارش‌های جدید</span></div><h2>${orderData===null?"—":quantity(pending)}</h2><div class="muted">در انتظار بررسی</div></article>
    <article class="item stat-card"><div class="stat-heading">${adminIcon("preparing")}<span class="muted">در حال آماده‌سازی</span></div><h2>${orderData===null?"—":quantity(preparing)}</h2><div class="muted">سفارش‌های فعال این مرحله</div></article>
   </div>
   ${results.some(r=>r.status==="rejected")?`<p class="message">بخشی از آمار دریافت نشد. اتصال سرور را بررسی و دوباره به‌روزرسانی کنید.</p>`:""}
  </section>
  <section class="panel">
   <h2>عملیات سریع</h2>
   <div class="grid dashboard-actions">
    <button class="btn" id="quickProducts">مدیریت و ثبت محصول</button>
    <button class="btn alt" id="quickCategories">مدیریت دسته‌بندی‌ها</button>
    <button class="btn alt" id="quickOrders">بررسی سفارش‌ها</button>
   </div>
  </section>
  <section class="panel">
   <div class="header"><h2>آخرین سفارش‌ها</h2><button class="btn alt" id="allOrders">مشاهده همه</button></div>
   ${orderData===null?"<p class=\"message\">دریافت سفارش‌ها ناموفق بود.</p>":recent.length?recent.map(o=>`<article class="item dashboard-order"><strong>سفارش ${esc(o.orderNumber||o.id)}</strong><div class="muted">مشتری: ${esc(o.customerName||"ثبت نشده")} | مبلغ: ${money(o.totalAmount)}</div><div class="muted">وضعیت: ${esc(statusLabels[o.status]||o.status||"نامشخص")}</div></article>`).join(""):"<p class=\"muted\">هنوز سفارشی ثبت نشده است.</p>"}
  </section>`;
 }catch(e){
  main.innerHTML=`<section class="panel"><h2>نمای کلی فروشگاه</h2><p class="message">دریافت اطلاعات انجام نشد: ${esc(e.message)}</p><button class="btn" id="retryDashboard">تلاش دوباره</button></section>`;
 }
 const refresh=document.getElementById("refreshDashboard");if(refresh)refresh.onclick=dashboard;
 const retry=document.getElementById("retryDashboard");if(retry)retry.onclick=dashboard;
 const bind=(id,fn)=>{const el=document.getElementById(id);if(el)el.onclick=fn};
 bind("quickProducts",productPage);bind("quickCategories",categoriesPage);bind("quickOrders",ordersPage);bind("allOrders",ordersPage);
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
   .sort((a,b)=>a.name.localeCompare(b.name,"fa"))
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



async function productPage(){
  const main=document.getElementById("main");

  main.innerHTML=`
    <section class="panel products-intro">
      <div class="header">
        <div>
          <h2>مدیریت محصولات</h2>
          <div class="muted">ثبت، جست‌وجو و مدیریت کالاهای فروشگاه رادین</div>
        </div>
        <button class="btn" id="openProductForm" type="button">افزودن محصول جدید</button>
      </div>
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
        <h3>قیمت و موجودی</h3>
        <label class="field">عنوان تنوع *
          <input name="variantTitle" required value="معمولی" maxlength="120">
        </label>
        <div class="grid">
          <label class="field">قیمت فروش تکی (تومان) *
            <input name="retailPrice" type="number" min="0" required>
          </label>
          <label class="field">قیمت همکاری (تومان)
            <input name="wholesalePrice" type="number" min="0" value="0">
          </label>
          <label class="field">قیمت خرید (تومان)
            <input name="purchasePrice" type="number" min="0" value="0">
          </label>
          <label class="field">موجودی اولیه
            <input name="stockQuantity" type="number" min="0" value="0">
          </label>
          <label class="field">هشدار کمبود موجودی
            <input name="minimumStock" type="number" min="0" value="3">
          </label>
        </div>
        <p class="muted">قیمت‌ها را به تومان وارد کنید. در این مرحله برای هر محصول یک تنوع ثبت می‌شود.</p>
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
  document.getElementById("openProductForm").onclick=()=>{
    formPanel.hidden=false;
    formPanel.scrollIntoView({behavior:"smooth",block:"start"});
  };
  document.getElementById("closeProductForm").onclick=()=>{
    formPanel.hidden=true;
  };

  document.getElementById("productForm").onsubmit=saveProduct;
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

async function saveProduct(e){
 e.preventDefault();
 const f=e.currentTarget;
 const v=new FormData(f);
 const btn=document.getElementById("saveProduct");
 const msg=document.getElementById("formMessage");

 const nums=["retailPrice","wholesalePrice","purchasePrice","stockQuantity","minimumStock"]
 .map(k=>Number(v.get(k)||0));

 if(nums.some(n=>!Number.isSafeInteger(n)||n<0)){
  msg.textContent="قیمت و موجودی باید عدد صحیح و غیرمنفی باشند.";
  return;
 }

 const categoryId=document.getElementById("productCategory").value||null;

 const payload={
  name:String(v.get("name")).trim(),
  brand:String(v.get("brand")||"").trim()||null,
  description:String(v.get("description")||"").trim()||null,
  categoryId,
  variants:[{
   title:String(v.get("variantTitle")).trim(),
   retailPrice:nums[0],
   wholesalePrice:nums[1],
   purchasePrice:nums[2],
   stockQuantity:nums[3],
   minimumStock:nums[4]
  }]
 };

 btn.disabled=true;
 btn.textContent="در حال ثبت...";
 msg.textContent="در حال ارسال اطلاعات به سرور...";

 try{
  const d=await api("/admin/products",{
   method:"POST",
   body:JSON.stringify(payload)
  });
  f.reset();
  document.getElementById("productCategory").value="";
  f.elements.wholesalePrice.value=0;
  f.elements.purchasePrice.value=0;
  f.elements.stockQuantity.value=0;
  f.elements.minimumStock.value=3;
  f.elements.variantTitle.value="معمولی";
  msg.textContent="محصول «"+d.name+"» با موفقیت ثبت شد.";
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

  const variantData = {
    title: String(values.get("title")).trim(),
    sku: String(values.get("sku") || "").trim() || null,
    barcode: String(values.get("barcode") || "").trim() || null,
    retailPrice: number("retailPrice"),
    wholesalePrice: number("wholesalePrice"),
    purchasePrice: number("purchasePrice"),
    minimumStock: number("minimumStock")
  };
  if (!variantData.title) throw new Error("عنوان تنوع الزامی است.");

  await api("/admin/products/" + encodeURIComponent(productId), {
    method: "PATCH",
    body: JSON.stringify(productData)
  });
  await api("/admin/variants/" + encodeURIComponent(variantId), {
    method: "PATCH",
    body: JSON.stringify(variantData)
  });
}

async function loadProducts(){
 const host=document.getElementById("productList");
 if(!host)return;
 host.textContent="در حال دریافت محصولات...";
 try{
  const d=await api("/admin/products");
  const a=Array.isArray(d)?d:(d.products||[]);
  if(!a.length){host.textContent="هنوز محصولی ثبت نشده است.";return}
  const searchInput=document.getElementById("productSearch");
    const stockFilter=document.getElementById("productStockFilter");
  let activeFolderId=null;
function folderIcon(name) {
 const n=String(name||"");
 if(/موبایل|گوشی|تلفن/.test(n))return "📱";
 if(/کامپیوتر|لپ.?تاپ|سخت.?افزار/.test(n))return "💻";
 if(/کنسول|بازی|گیم/.test(n))return "🎮";
 if(/دوربین|نظارتی|مداربسته/.test(n))return "📷";
 if(/شبکه|مودم|روتر/.test(n))return "🌐";
 if(/کابل|شارژر|برق/.test(n))return "🔌";
 if(/صدا|هدفون|هندزفری|اسپیکر/.test(n))return "🎧";
 if(/باتری|یو.?پی.?اس/.test(n))return "🔋";
 return "✨";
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
        const totalStock=(p.variants||[]).reduce((sum,v)=>sum+Number(v.stockQuantity||0),0);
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
   folderHost.innerHTML=query?'':'<div class="folder-breadcrumb">'+(activeFolderId?'<button type="button" data-product-folder-back>← بازگشت</button>':'')+'<button type="button" data-product-folder-root>همه پوشه‌ها</button>'+path.map(c=>'<span>‹</span><button type="button" data-open-product-folder="'+esc(c.id)+'">'+esc(c.name)+'</button>').join('')+'</div><div class="product-folder-grid">'+folders.map(c=>'<button type="button" class="product-folder" data-open-product-folder="'+esc(c.id)+'"><span class="folder-icon">'+folderIcon(c.name)+'</span><span class="folder-info"><strong>'+esc(c.name)+'</strong><small>'+categories.filter(x=>x.parentId===c.id&&x.isActive!==false).length+' زیرمجموعه · '+quantity(filtered.filter(p=>belongs(p,c.id)).length)+' محصول</small></span></button>').join('')+'</div>';
   const visibleProducts=query?filtered:activeFolderId?filtered.filter(p=>(p.categoryId||p.category?.id)===activeFolderId):filtered.filter(p=>!(p.categoryId||p.category?.id));

      if(!visibleProducts.length){
        host.innerHTML=query?'<div class="muted">محصولی با این شرایط پیدا نشد.</div>':'<div class="muted">برای مشاهده محصولات، پوشه موردنظر را باز کنید.</div>';
        return;
      }
      host.innerHTML=visibleProducts.map(p=>`
   <article class="item product-card">
            <div class="product-card-head">
  <div class="product-card-thumb">
    ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">` : '<span>بدون تصویر</span>'}
  </div>
  <div class="product-card-info">
    <strong>${esc(p.name)}</strong>
    <div class="muted">${esc(p.brand||"برند ثبت نشده")}</div>
    <div class="product-card-stats">
      ${(p.variants||[]).map(v=>`<span>فروش: ${money(v.retailPrice)}</span><span>موجودی: ${quantity(v.stockQuantity)} عدد</span>`).join("")}
    </div>
  </div>
</div>
<details class="product-details">
  <summary>مدیریت تصاویر، دسته‌بندی و جزئیات</summary>

<section class="product-edit-section">
<h3>ویرایش مشخصات محصول و تنوع‌ها</h3>
<div class="product-edit-forms">
${(p.variants||[]).map(v=>`
<form class="product-edit-form" data-edit-product-form data-product-id="${esc(p.id)}" data-variant-id="${esc(v.id)}">
<strong>مشخصات محصول</strong>
<label class="field">نام محصول<input name="name" required maxlength="180" value="${esc(p.name)}"></label>
<label class="field">برند<input name="brand" maxlength="120" value="${esc(p.brand||"")}"></label>
<label class="field">توضیحات<textarea name="description" maxlength="4000">${esc(p.description||"")}</textarea></label>
<label class="field">دسته‌بندی<select name="categoryId"><option value="">بدون دسته‌بندی</option>${flatCategories().map(({category,depth})=>`<option value="${esc(category.id)}" ${category.id===(p.categoryId||p.category?.id)?"selected":""}>${"　".repeat(depth)}${depth?"↳ ":""}${esc(category.name)}</option>`).join("")}</select></label>
<strong>تنوع: ${esc(v.title)}</strong>
<label class="field">عنوان تنوع<input name="title" required maxlength="120" value="${esc(v.title||"")}"></label>
<label class="field">کد داخلی (SKU)<input name="sku" value="${esc(v.sku||"")}"></label>
<label class="field">بارکد<input name="barcode" value="${esc(v.barcode||"")}"></label>
<label class="field">قیمت خرید (تومان)<input name="purchasePrice" type="number" min="0" step="1" required value="${esc(v.purchasePrice||0)}"></label>
<label class="field">قیمت فروش (تومان)<input name="retailPrice" type="number" min="0" step="1" required value="${esc(v.retailPrice||0)}"></label>
<label class="field">قیمت همکاری (تومان)<input name="wholesalePrice" type="number" min="0" step="1" required value="${esc(v.wholesalePrice||0)}"></label>
<label class="field">حداقل موجودی برای هشدار<input name="minimumStock" type="number" min="0" step="1" required value="${esc(v.minimumStock??3)}"></label>
<button class="btn" type="submit">ذخیره تغییرات این تنوع</button>
<span class="message" data-edit-message></span>
</form>
`).join("")}
</div>
</section>

<div class="image-editor">
          <div class="product-image-list">
            ${p.imageUrl ? `
              <div class="product-image-entry">
                <strong>تصویر اصلی</strong>
                <img data-product-image data-url="${esc(p.imageUrl)}" src="${esc(p.imageUrl)}" alt="${esc(p.name)}" style="width:130px;height:120px;object-fit:contain;background:#fff;border-radius:8px;display:block;margin:8px 0" loading="lazy">
                <button type="button" class="btn" data-delete-image="${esc(p.id)}" data-image-url="${esc(p.imageUrl)}">حذف تصویر اصلی</button>
              </div>
            ` : '<div class="muted">تصویر اصلی ثبت نشده است.</div>'}
            ${(p.images||[]).map((url,index)=>`
              <div class="product-image-entry">
                <strong>تصویر جانبی ${index+1}</strong>
                <img data-product-image data-url="${esc(url)}" src="${esc(url)}" alt="${esc(p.name)}" style="width:110px;height:100px;object-fit:contain;background:#fff;border-radius:8px;display:block;margin:8px 0" loading="lazy">
                <button type="button" class="btn" data-set-main-image="${esc(p.id)}" data-image-url="${esc(url)}">انتخاب به‌عنوان عکس اصلی</button>
                <button type="button" class="btn" data-delete-image="${esc(p.id)}" data-image-url="${esc(url)}">حذف عکس</button>
              </div>
            `).join("")}
          </div>
          <label class="field">انتخاب عکس از گالری گوشی (حداکثر ۵ عکس)
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple data-image-files>
          </label>
          <button type="button" class="btn" data-upload-images="${esc(p.id)}">بارگذاری عکس‌های انتخاب‌شده</button>
          <label class="field">آدرس تصویر محصول
            <input type="url" data-image-url value="${esc(p.imageUrl||"")}" placeholder="https://...">
          </label>
          <button type="button" class="btn" data-save-image="${esc(p.id)}">ذخیره تصویر</button>
          <span class="message" data-image-message></span>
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
 const allImages=Array.from(item.querySelectorAll("[data-product-image]")).map(img=>img.dataset.url).filter(Boolean);
 const images=[...new Set(allImages.filter(url=>url!==selectedUrl))];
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
const deleteButton=event.target.closest("[data-delete-image]");
if(deleteButton){
 const item=deleteButton.closest(".item");
 const message=item.querySelector("[data-image-message]");
 const imageUrl=deleteButton.dataset.imageUrl;
 if(!confirm("این عکس از محصول حذف شود؟ در صورت استفاده محصول دیگری، فایل اصلی آن محفوظ می‌ماند."))return;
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
const uploadButton=event.target.closest("[data-upload-images]");
if(uploadButton){
 const item=uploadButton.closest(".item");
 const picker=item.querySelector("[data-image-files]");
 const message=item.querySelector("[data-image-message]");
 const oldImages=Array.from(item.querySelectorAll("[data-product-image]")).map(img=>img.dataset.url);
 const files=Array.from(picker.files||[]);
 if(!files.length){message.textContent="ابتدا عکس انتخاب کن.";return;}
 if(oldImages.length+files.length>5){message.textContent="حداکثر ۵ عکس برای هر محصول مجاز است.";return;}
 uploadButton.disabled=true;
 message.textContent="در حال بارگذاری عکس‌ها...";
 try{
  const form=new FormData();
  files.forEach(file=>form.append("images",file));
  const response=await fetch(API+"/admin/uploads/product-images",{
   method:"POST",
   headers:{Authorization:"Bearer "+token},
   body:form
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(result.message||"بارگذاری عکس انجام نشد.");
  const uploadedImages=(result.images||[]).map(image=>image.url).filter(Boolean);
  const images=[...new Set(oldImages.concat(uploadedImages))];
  const imageUrl=oldImages[0]||uploadedImages[0]||null;
  const sideImages=images.filter(url=>url!==imageUrl);
  await api("/admin/products/"+encodeURIComponent(uploadButton.dataset.uploadImages),{
   method:"PATCH",
   body:JSON.stringify({imageUrl,images:sideImages})
  });
  message.textContent="عکس‌ها با موفقیت بارگذاری و ذخیره شدند.";
  await loadProducts();
 }catch(error){
  message.textContent="خطا: "+error.message;
 }finally{uploadButton.disabled=false;}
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
    .sort((a,b)=>a.name.localeCompare(b.name,"fa"))
    .map(c=>{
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

async function ordersPage(){
 const main=document.getElementById("main");
 main.innerHTML=`
  <section class="panel">
   <div class="header">
    <h2>سفارش‌ها</h2>
    <button class="btn alt" id="refreshOrders">به‌روزرسانی</button>
   </div>
   <div id="ordersList" class="muted">در حال دریافت سفارش‌ها...</div>
  </section>`;
 document.getElementById("refreshOrders").onclick=ordersPage;
 const host=document.getElementById("ordersList");
 const statusLabels={PENDING_REVIEW:"در انتظار بررسی",CONFIRMED:"تأییدشده",PREPARING:"در حال آماده‌سازی",SHIPPED:"ارسال‌شده",DELIVERED:"تحویل‌شده",CANCELLED:"لغوشده",EXPIRED:"منقضی‌شده"};
 const paymentLabels={UNPAID:"پرداخت‌نشده",PAID:"پرداخت‌شده",REFUNDED:"بازپرداخت‌شده"};
 try{
  const d=await api("/admin/orders");
  const a=Array.isArray(d)?d:(d.orders||[]);
  if(!a.length){host.textContent="هنوز سفارشی ثبت نشده است.";return;}
  host.innerHTML=a.map(o=>{
   const items=Array.isArray(o.items)?o.items:[];
   const date=o.createdAt?new Date(o.createdAt).toLocaleString("fa-IR"):"ثبت نشده";
   const canCancel=o.paymentStatus==="UNPAID"&&["PENDING_REVIEW","CONFIRMED","PREPARING"].includes(o.status);
   return `
   <article class="item">
    <details>
     <summary style="cursor:pointer;padding:8px;color:#b85b00">
      <strong>سفارش ${esc(o.orderNumber||o.id)}</strong>
      <div class="muted">مشتری: ${esc(o.customerName||"")} | مبلغ: ${money(o.totalAmount)}</div>
     </summary>
     <div class="muted" style="line-height:2.2;padding:10px">
      <hr><strong>اطلاعات سفارش</strong><br>
      شماره: ${esc(o.orderNumber||o.id)}<br>
      تاریخ: ${esc(date)}<br>
      وضعیت: ${esc(statusLabels[o.status]||o.status||"نامشخص")}<br>
      پرداخت: ${esc(paymentLabels[o.paymentStatus]||o.paymentStatus||"نامشخص")}<br>
      مبلغ کل: ${money(o.totalAmount)}
      <hr><strong>اطلاعات مشتری</strong><br>
      نام: ${esc(o.customerName||"")}<br>
      موبایل: ${esc(o.mobile||"")}<br>
      شهر: ${esc(o.city||"")}<br>
      نشانی: ${esc(o.address||"")}<br>
      کد پستی: ${esc(o.postalCode||"ثبت نشده")}<br>
      توضیحات: ${esc(o.notes||"بدون توضیحات")}
      <hr><strong>اقلام سفارش (${quantity(items.length)} مورد)</strong>
      ${items.length?items.map((it,i)=>`
       <div class="item" style="background:#fffaf3">
        <strong>${quantity(i+1)}. ${esc(it.productTitle||"کالا")}</strong><br>
        تنوع: ${esc(it.variantTitle||"—")}<br>
        تعداد: ${quantity(it.quantity)} عدد<br>
        قیمت واحد: ${money(it.unitPrice)}<br>
        جمع: ${money(it.lineTotal)}
       </div>`).join(""):"اقلامی ثبت نشده است."}
     </div>
    </details>
    ${canCancel?`<button class="btn alt" type="button" data-cancel-order="${esc(o.id)}">لغو سفارش</button>`:""}
   </article>`;
  }).join("");
  host.addEventListener("click",async event=>{
   const btn=event.target.closest("[data-cancel-order]");
   if(!btn||btn.disabled)return;
   if(!window.confirm("آیا از لغو این سفارش مطمئن هستید؟ موجودی کالا به انبار برمی‌گردد."))return;
   btn.disabled=true;btn.textContent="در حال لغو...";
   try{
    await api("/admin/orders/"+encodeURIComponent(btn.dataset.cancelOrder)+"/status",{method:"PATCH",body:JSON.stringify({status:"CANCELLED"})});
    await ordersPage();
   }catch(e){alert("لغو سفارش انجام نشد: "+e.message);btn.disabled=false;btn.textContent="لغو سفارش";}
  });
 }catch(e){host.textContent="دریافت سفارش‌ها انجام نشد: "+e.message;}
}
loginPage();

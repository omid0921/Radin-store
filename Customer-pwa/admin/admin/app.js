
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
        <button class="btn alt" id="wholesaleTab">همکاری‌ها</button>
<button class="btn alt" id="pricingTab">تنظیمات قیمت</button>
  <button class="btn alt radin-cheques-dashboard-button" id="chequesTab"><span>دفتر چک</span><span id="chequesDashboardBadge" class="radin-cheques-dashboard-badge">…</span></button>
<button class="btn alt" id="cashAccountsTab">صندوق و بانک</button>
<button class="btn alt" id="financeTab">درآمد و هزینه</button><button class="btn alt" id="suppliersTab">تأمین‌کنندگان</button><button class="btn alt" id="radinCodesTab">مرکز کدهای رادین</button><button class="btn alt" id="radinLabelTab">طراحی و چاپ لیبل</button><button class="btn alt" id="radinScannerTab">اسکنر و QR برند</button><button class="btn alt" id="customersTab" onclick="customersPage()">مدیریت مشتریان</button>
 </nav>
 <main id="main">
  <section class="panel"><h2>خوش آمدید</h2><p class="muted">در حال آماده‌سازی گزارش مدیریت فروشگاه...</p></section>
 </main>`;
 document.getElementById("logout").onclick=()=>{token="";loginPage()};
 document.getElementById("homeTab").onclick=dashboard;
 document.getElementById("productsTab").onclick=productPage;
 document.getElementById("categoriesTab").onclick=categoriesPage;
 document.getElementById("ordersTab").onclick=ordersPage;
        document.getElementById("wholesaleTab").onclick=()=>wholesaleApplicationsPage();
document.getElementById("pricingTab").onclick=pricingSettingsPage;
 document.getElementById("chequesTab").onclick=async()=>{
    await chequesPage();
    await refreshChequeDashboardBadge();
  };
document.getElementById("cashAccountsTab").onclick=cashAccountsPage;
document.getElementById("financeTab").onclick=financePage;
document.getElementById("suppliersTab").onclick=suppliersManagementPage;
document.getElementById("radinCodesTab").onclick=radinCodesPage;
document.getElementById("radinLabelTab").onclick=radinLabelDesignerPage;
document.getElementById("radinScannerTab").onclick=radinScannerPage;
  refreshChequeDashboardBadge();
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
          <label class="field">قیمت پایه همکاری نقدی (تومان)
            <input name="wholesalePrice" type="number" min="0" value="0">
          </label>
<section class="radin-new-price-guide">
  <div class="radin-new-price-guide-head">
    <strong>ساختار قیمت‌گذاری محصول</strong>
    <span>۱۷ قیمت فروش</span>
  </div>
  <div class="radin-new-price-guide-grid">
    <div><strong>۱ قیمت</strong><span>خرده‌فروشی</span></div>
    <div><strong>۴ قیمت</strong><span>عمده نقدی؛ پایه و سه پله تعداد</span></div>
    <div><strong>۴ قیمت</strong><span>عمده چکی یک‌ماهه</span></div>
    <div><strong>۴ قیمت</strong><span>عمده چکی دوماهه</span></div>
    <div><strong>۴ قیمت</strong><span>عمده چکی سه‌ماهه</span></div>
  </div>
  <p>قیمت خرید جدا از ۱۷ قیمت فروش است. فقط قیمت خرده‌فروشی و قیمت پایه عمده نقدی را وارد کنید. ۱۵ قیمت دیگر پس از ثبت محصول، با تنظیمات قیمت‌گذاری سرور محاسبه می‌شوند و در فرم ویرایش نمایش داده خواهند شد.</p>
</section>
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

  const warrantySelect = document.getElementById("newProductWarranty");
  const warrantyDetails = document.getElementById("newProductWarrantyDetails");
  warrantySelect.addEventListener("change", () => {
    warrantyDetails.hidden = warrantySelect.value !== "true";
  });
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

 const warrantyEnabled = v.get("warrantyEnabled") === "true";
 const warrantyMonths = warrantyEnabled ? Number(v.get("warrantyMonths")) : null;
 if (warrantyEnabled && (!Number.isInteger(warrantyMonths) || warrantyMonths < 1 || warrantyMonths > 120)) {
   msg.textContent = "مدت ضمانت باید بین ۱ تا ۱۲۰ ماه باشد.";
   return;
 }
 const warrantyTerms = warrantyEnabled ? String(v.get("warrantyTerms") || "").trim() || null : null;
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
   minimumStock:nums[4],
   warrantyEnabled,
   warrantyMonths,
   warrantyTerms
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
  f.elements.warrantyEnabled.value="false";
  f.elements.warrantyMonths.value="12";
  f.elements.warrantyTerms.value="";
  warrantyDetails.hidden = true;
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
  <p class="radin-settings-hint">این قیمت‌ها برای نمایش هستند و مستقیماً از اطلاعات محاسبه‌شده سرور دریافت می‌شوند. برای تغییر قیمت‌ها، فقط فیلدهای ورودی بالا را ویرایش کنید.</p>
</section>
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
 const methodLabels={STANDARD:"عادی",CHEQUE:"چکی"};
  const pricingLabels={RETAIL:"خرده‌فروشی",RETAIL_CREDIT:"اعتباری خرده‌فروشی",WHOLESALE_CASH:"عمده نقدی",WHOLESALE_CHEQUE:"عمده چکی"};
  const creditLabels={NOT_REQUIRED:"نیازی به بررسی ندارد",PENDING_REVIEW:"در انتظار بررسی اعتبار",APPROVED:"اعتبار تأییدشده",REJECTED:"اعتبار ردشده"};
 try{
  const d=await api("/admin/orders");
  const a=Array.isArray(d)?d:(d.orders||[]);
  if(!a.length){host.textContent="هنوز سفارشی ثبت نشده است.";return;}
  host.innerHTML=a.map(o=>{
   const items=Array.isArray(o.items)?o.items:[];
   const date=o.createdAt?new Date(o.createdAt).toLocaleString("fa-IR"):"ثبت نشده";
   const canCancel=o.paymentStatus==="UNPAID"&&["PENDING_REVIEW","CONFIRMED","PREPARING"].includes(o.status);
   const retailCreditPending=o.pricingType==="RETAIL_CREDIT"&&o.creditStatus==="PENDING_REVIEW";
      const creditReviewCard=retailCreditPending?`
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
        </section>`:"";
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
            ${payment.status === "PENDING" && retailCreditPending ? `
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
          <strong>ثبت و مدیریت پیش‌پرداخت</strong>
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
      روش پرداخت: ${esc(methodLabels[o.paymentMethod]||"نامشخص")}<br>
      نوع قیمت‌گذاری: ${esc(pricingLabels[o.pricingType]||"نامشخص")}<br>
      وضعیت اعتبار: ${esc(creditLabels[o.creditStatus]||"نامشخص")}<br>
      ${o.pricingType==="RETAIL_CREDIT"?`پیش‌پرداخت ۳۳٪: ${money(o.downPaymentAmount||"0")} تومان<br>مبلغ چک: ${money(o.chequeAmount||"0")} تومان<br>سررسید چک: ${o.chequeDueDate?esc(new Date(o.chequeDueDate).toLocaleDateString("fa-IR")):"هنوز تعیین نشده"}<br>یادداشت بررسی: ${esc(o.creditReviewNote||"ثبت نشده")}<br>`:""}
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
    <button class="btn" type="button" data-order-print="${esc(o.id)}">چاپ فاکتور فروش</button>
    ${creditReviewCard}${paymentCard}${canCancel?`<button class="btn alt" type="button" data-cancel-order="${esc(o.id)}">لغو سفارش</button>`:""}
   </article>`;
  }).join("");
  function printOrderInvoice(order) {
   const w = window.open("", "_blank");
   if (!w) {
     alert("مرورگر اجازه بازشدن پنجره چاپ را نداد.");
     return;
   }

   const dateText = value => value
     ? new Date(value).toLocaleDateString("fa-IR")
     : "ثبت نشده";

   const rows = (order.items || []).map((it, i) => {
     const warranty = it.warrantyEnabled
       ? `دارای ضمانت - ${quantity(it.warrantyMonths || 0)} ماه<br>
          شروع: ${it.warrantyStartAt ? dateText(it.warrantyStartAt) : "پس از تحویل فعال می‌شود"}<br>
          پایان: ${it.warrantyEndAt ? dateText(it.warrantyEndAt) : "پس از فعال‌سازی مشخص می‌شود"}<br>
          شرایط: ${esc(it.warrantyTerms || "طبق شرایط ضمانت رادین")}`
       : "فاقد ضمانت";

     return `<tr>
       <td>${quantity(i + 1)}</td>
       <td>${esc(it.productTitle || "کالا")}<br>${esc(it.variantTitle || "—")}</td>
       <td>${quantity(it.quantity)}</td>
       <td>${money(it.unitPrice)}</td>
       <td>${money(it.lineTotal)}</td>
       <td>${warranty}</td>
     </tr>`;
   }).join("");

   w.document.write(`<!doctype html>
   <html lang="fa" dir="rtl">
   <head>
   <meta charset="utf-8">
   <title>فاکتور فروش رادین</title>
   <style>
   body{font-family:Tahoma,Arial;padding:24px;color:#222;line-height:2}
   h2{text-align:center}
   .sub{text-align:center;color:#777}
   .info{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:18px 0}
   table{width:100%;border-collapse:collapse;margin-top:18px}
   th,td{border:1px solid #bbb;padding:8px;text-align:right;vertical-align:top}
   th{background:#f5eee4}
   .total{font-size:18px;font-weight:bold;margin-top:20px}
   .note{margin-top:24px;border-top:1px solid #ddd;padding-top:12px}
   @media print{body{padding:8px}}
   </style>
   </head>
   <body>
   <h2>فروشگاه رادین</h2>
   <div class="sub">انتخاب هوشمندانه، خرید مطمئن</div>
   <h3 style="text-align:center">فاکتور فروش / سفارش</h3>
   <div class="info">
   <div>شماره سفارش: ${esc(order.orderNumber || order.id)}</div>
   <div>تاریخ ثبت: ${dateText(order.createdAt)}</div>
   <div>نام مشتری: ${esc(order.customerName || "—")}</div>
   <div>شماره همراه: ${esc(order.mobile || "—")}</div>
   <div>وضعیت سفارش: ${esc(order.status || "—")}</div>
   <div>وضعیت پرداخت: ${esc(order.paymentStatus || "—")}</div>
   </div>
   <table>
   <thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th>
   <th>قیمت واحد</th><th>جمع</th><th>ضمانت</th></tr></thead>
   <tbody>${rows || '<tr><td colspan="6">اقلامی ثبت نشده است.</td></tr>'}</tbody>
   </table>
   <div class="total">مبلغ کل سفارش: ${money(order.totalAmount)} تومان</div>
   <div class="note">
   <strong>توضیحات:</strong> ${esc(order.notes || "—")}<br>
   تاریخ شروع ضمانت، در صورت داشتن ضمانت، مطابق زمان تحویل سفارش محاسبه می‌شود.
   </div>
   <script>window.onload=()=>window.print();<\/script>
   </body></html>`);
   w.document.close();
  }

  host.addEventListener("click",async event=>{
   const printBtn = event.target.closest("[data-order-print]");
   if (printBtn) {
     const order = a.find(item => item.id === printBtn.dataset.orderPrint);
     if (order) printOrderInvoice(order);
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
 }catch(e){host.textContent="دریافت سفارش‌ها انجام نشد: "+e.message;}
}

async function wholesaleApplicationsPage(selectedStatus=""){
  const main=document.getElementById("main");
  if(!main)return;

  const labels={
    PENDING:"در انتظار بررسی",
    APPROVED:"تأییدشده",
    REJECTED:"ردشده"
  };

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
        <button class="btn alt" id="refreshWholesale">به‌روزرسانی</button>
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
  document.getElementById("refreshWholesale").onclick=()=>wholesaleApplicationsPage(filter.value);
  filter.onchange=()=>wholesaleApplicationsPage(filter.value);

  try{
    const query=selectedStatus?"?status="+encodeURIComponent(selectedStatus):"";
    const data=await api("/admin/wholesale-applications"+query);
    const rows=Array.isArray(data)?data:[];

    if(!rows.length){
      host.innerHTML='<p class="muted">درخواستی با این وضعیت ثبت نشده است.</p>';
      return;
    }

    host.innerHTML=`
      <div class="wholesale-admin-count">تعداد درخواست‌ها: ${quantity(rows.length)}</div>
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
            <label class="field">
              نتیجه اعتبارسنجی
              <select data-credit-status>
                <option value="">بدون تغییر</option>
                <option value="VERIFIED" ${checkStatus==="VERIFIED"?"selected":""}>موفق و تأییدشده</option>
                <option value="FAILED" ${checkStatus==="FAILED"?"selected":""}>ناموفق</option>
              </select>
            </label>
            <label class="field">
              توضیحات اعتبارسنجی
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
      }).join("")}`;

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

      if(creditSelect && nextStatus==="APPROVED" && creditStatus!=="VERIFIED"){
        alert("برای تأیید همکاری اعتباری، ابتدا نتیجه موفق اعتبارسنجی را ثبت کنید.");
        creditSelect.focus();
        return;
      }

      if(creditSelect && creditStatus==="FAILED" && nextStatus==="APPROVED"){
        alert("درخواست دارای اعتبارسنجی ناموفق قابل تأیید نیست.");
        return;
      }

      if(!window.confirm("درخواست همکاری را "+action+" می‌کنید؟"))return;

      const note=window.prompt("یادداشت مدیر (اختیاری):","");
      if(note===null)return;

      button.disabled=true;
      button.textContent="در حال ثبت...";

      try{
        const payload={
          status:nextStatus,
          adminNote:note.trim()||null
        };

        if(creditSelect && creditStatus){
          payload.creditCheckStatus=creditStatus;
        }

        if(creditSelect){
          payload.creditCheckNote=creditNote;
        }

        await api("/admin/wholesale-applications/"+encodeURIComponent(button.dataset.reviewId),{
          method:"PATCH",
          body:JSON.stringify(payload)
        });

        alert("بررسی درخواست با موفقیت ثبت شد.");
        await wholesaleApplicationsPage(selectedStatus);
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
          <div><h3>تخفیف پله‌ای عمده نقدی</h3><p class="muted">برای خریدهای حجمی؛ هر پله مستقل تنظیم می‌شود</p></div>
        </div>
        <div class="grid">
          <label class="field">تعداد ۱ تا ۹ عدد (درصد)
            <input name="tier1" type="number" min="0" max="100" step="0.01" value="0" required>
          </label>
          <label class="field">تعداد ۱۰ تا ۹۹ عدد (درصد)
            <input name="tier2" type="number" min="0" max="100" step="0.01" value="0" required>
          </label>
          <label class="field">تعداد ۱۰۰ عدد به بالا (درصد)
            <input name="tier3" type="number" min="0" max="100" step="0.01" value="0" required>
          </label>
        </div>
        <div class="radin-settings-hint">درصدهای فعلی صفر هستند و تا زمان تعیین شما تغییر نمی‌کنند.</div>
      </section>

      <section class="panel radin-settings-card">
        <div class="radin-settings-heading">
          <span class="radin-settings-number">03</span>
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
          <span class="radin-settings-number">04</span>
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
      message.textContent="تنظیمات با موفقیت دریافت شد.";
    }catch(error){
      message.textContent="دریافت تنظیمات انجام نشد: "+error.message;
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
        wholesaleDiscountValue:amountValue("wholesaleValue")
      };
      const result=await api("/admin/pricing-settings",{
        method:"PATCH",
        body:JSON.stringify(payload)
      });
      message.textContent=result.message||"تنظیمات ذخیره شد.";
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

    <section class="panel radin-cheque-summary-panel">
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
  <section class="panel radin-expense-report" id="radinChequeExpenseReport">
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
                نمایش و مدیریت هزینه‌های جانبی
              </button>
              <div class="radin-cheque-expense-panel" data-expense-panel="${esc(c.id)}" hidden>
                <div data-expense-list="${esc(c.id)}">
                  <p class="muted">برای مشاهده هزینه‌ها دکمه بالا را بزنید.</p>
                </div>
                <form class="radin-cheque-expense-form" data-cheque-expense-form="${esc(c.id)}">
                  <h4>ثبت هزینه جدید</h4>
                  <label>عنوان هزینه
                    <input name="title" required maxlength="160" placeholder="مثلاً کارمزد برگشت چک">
                  </label>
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

        const actions = item.status === "PENDING"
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

  async function loadCustomers() {
    message.textContent = "در حال دریافت فهرست مشتریان...";
    list.innerHTML = "";

    try {
      const q = search.value.trim();
      const data = await api("/admin/customers?q=" + encodeURIComponent(q));
      const customers = data.customers || [];

      message.textContent = customers.length
        ? `${customers.length.toLocaleString("fa-IR")} مشتری نمایش داده شده؛ سقف هر درخواست ۱۰۰ نفر است.`
        : "مشتری‌ای با این مشخصات پیدا نشد.";

      list.innerHTML = customers.map(c => `
        <article class="radin-customer-row">
          <div>
            <strong>${esc(c.name || "بدون نام")}</strong>
            <small>${esc(c.mobile || "بدون شماره موبایل")}</small>
          </div>
          <button class="btn alt" data-customer-id="${esc(c.id)}">
            پرونده مالی
          </button>
        </article>
      `).join("");

    } catch (error) {
      message.textContent = error.message || "دریافت مشتریان ناموفق بود.";
    }
  }

  async function loadStatement(customerId) {
    statement.innerHTML = '<p class="muted">در حال دریافت صورتحساب...</p>';

    try {
      const data = await api(
        "/admin/customers/" + encodeURIComponent(customerId) + "/statement"
      );

      const customer = data.customer || {};
      const totals = data.totals || {};
      const events = data.events || [];
      const orders = data.orders || [];
      const openCheques = data.openCheques || [];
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
    .addEventListener("click", loadCustomers);

  search.addEventListener("keydown", event => {
    if (event.key === "Enter") loadCustomers();
  });

  list.addEventListener("click", event => {
    const button = event.target.closest("[data-customer-id]");
    if (button) loadStatement(button.dataset.customerId);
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
      <section class="radin-cash-panel">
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

      <section class="radin-cash-panel">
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
          <strong class="radin-cash-balance">${money(a.balance)}</strong>
          <small>دریافت: ${money(a.incoming)} · پرداخت: ${money(a.outgoing)}</small>
          <div class="radin-cash-actions">
            <button class="btn alt cash-open" data-id="${safe(a.id)}" data-name="${safe(a.name)}">گردش حساب</button>
            <button class="btn alt cash-toggle" data-id="${safe(a.id)}" data-active="${a.isActive ? "1":"0"}">${a.isActive ? "غیرفعال‌سازی":"فعال‌سازی"}</button>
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
    const query = status ? "?status=" + encodeURIComponent(status) : "";
    const result = await api(
      "/admin/cash-accounts/" + encodeURIComponent(selectedAccountId) + "/entries" + query
    );
    const entries = result.entries || [];

    list.innerHTML = entries.length ? `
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
                  ? `<button class="btn alt cash-transfer-void" data-group-id="${safe(item.transferGroupId)}">ابطال انتقال</button>`
                  : "شناسه انتقال ناقص"
                : `<button class="btn alt cash-void" data-id="${safe(item.id)}">ابطال سند</button>`
              : "—"}</td>
          </tr>`).join("")}</tbody>
      </table>` : '<p class="radin-cash-empty">سندی برای این حساب ثبت نشده است.</p>';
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

  document.getElementById("cashEntryForm").onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api("/admin/cash-ledger", {
        method:"POST", body:JSON.stringify(formData(form))
      });
      form.reset();
      message("cashEntryMessage", "گردش مالی ثبت شد.");
      await loadAccounts();
      await loadEntries();
    } catch (error) {
      message("cashEntryMessage", error.message || "ثبت گردش انجام نشد.", true);
    }
  };

  document.getElementById("cashTransferForm").onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = formData(form);
    if (data.fromAccountId === data.toAccountId) {
      message("cashTransferMessage", "حساب مبدأ و مقصد باید متفاوت باشند.", true);
      return;
    }
    try {
      await api("/admin/cash-ledger/transfers", {
        method:"POST", body:JSON.stringify(data)
      });
      form.reset();
      message("cashTransferMessage", "انتقال وجه ثبت شد.");
      await loadAccounts();
      await loadEntries();
    } catch (error) {
      message("cashTransferMessage", error.message || "انتقال انجام نشد.", true);
    }
  };

  document.getElementById("cashAccountsList").addEventListener("click", async event => {
    const open = event.target.closest(".cash-open");
    const toggle = event.target.closest(".cash-toggle");

    if (open) {
      selectedAccountId = open.dataset.id;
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

  document.getElementById("cashEntryStatusFilter").onchange = () =>
    loadEntries().catch(error => alert(error.message));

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
          <label>مبلغ به ریال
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
        <form id="financeCategoryForm" class="radin-finance-form">
          <label>نوع دسته
            <select name="kind">
              <option value="EXPENSE">هزینه</option>
              <option value="INCOME">درآمد</option>
            </select>
          </label>
          <label>نام دسته
            <input name="name" maxlength="100" required placeholder="مثلاً اجاره">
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
      <h3>تراکنش‌های اخیر</h3>
      <div id="financeRecent" class="radin-finance-table-wrap">در حال بارگذاری...</div>
    </section>
  </section>`;

  const $ = id => document.getElementById(id);
  let categories = [];
  let accounts = [];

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

  function renderCategories() {
    $("financeCategoryList").innerHTML = ["INCOME","EXPENSE"].map(kind => {
      const list = categories.filter(c => c.kind === kind);
      return `<div class="radin-finance-category-group">
        <h4>${kind === "INCOME" ? "دسته‌های درآمد" : "دسته‌های هزینه"}</h4>
        ${list.map(c => `<div class="radin-finance-category-row">
          <span>${esc(c.name)}${c.isActive ? "" : " (غیرفعال)"}</span>
          <button class="btn alt" data-cat="${esc(c.id)}" data-active="${c.isActive}">
            ${c.isActive ? "غیرفعال‌کردن" : "فعال‌کردن"}
          </button>
        </div>`).join("") || '<p class="muted">دسته‌ای ثبت نشده است.</p>'}
      </div>`;
    }).join("");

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
        <thead><tr><th>تاریخ</th><th>نوع</th><th>دسته</th><th>حساب</th><th>شرح</th><th>مبلغ ریال</th></tr></thead>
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
    const [c,a] = await Promise.all([
      api("/admin/finance/categories?all=true"),
      api("/admin/cash-accounts")
    ]);
    categories = c.categories || [];
    accounts = a.accounts || [];

    renderCategories();
    renderCategoryOptions();

    $("financeAccount").innerHTML =
      '<option value="">انتخاب حساب</option>' +
      accounts.filter(a => a.isActive).map(a =>
        `<option value="${esc(a.id)}">${esc(a.name)} - ${a.type === "BANK" ? "بانک" : "صندوق"}</option>`
      ).join("");

    await loadRecent();
  }

  $("financeKind").onchange = renderCategoryOptions;
  $("financeRefresh").onclick = () => loadData().catch(e => alert(e.message));

  $("financeCategoryForm").onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    try {
      await api("/admin/finance/categories", {
        method:"POST",
        body:JSON.stringify({
          name:f.get("name"), kind:f.get("kind"),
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

  $("financeEntryForm").onsubmit = async ev => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const data = Object.fromEntries(f.entries());
    data.amount = String(data.amount || "").replace(/[٬,\s]/g,"");
    if (!data.occurredAt) delete data.occurredAt;

    try {
      await api("/admin/finance/transactions", {
        method:"POST", body:JSON.stringify(data)
      });
      ev.currentTarget.reset();
      showMessage("financeEntryMessage","تراکنش با موفقیت ثبت شد.");
      renderCategoryOptions();
      await loadData();
    } catch(e) {
      showMessage("financeEntryMessage",e.message || "ثبت تراکنش انجام نشد.",true);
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
    <div class="finance-report-table-wrap">
      <table class="finance-report-table">
        <thead>
          <tr>
            <th>تاریخ</th><th>شرح</th><th>دسته</th>
            <th>صندوق / بانک</th><th>جهت</th><th>نوع سند</th><th>مبلغ (ریال)</th>
          </tr>
        </thead>
        <tbody id="financeReportRows">
          <tr><td colspan="6">در حال بارگذاری...</td></tr>
        </tbody>
      </table>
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

  const render = () => {
    if (!reportData) return;
    const direction = panel.querySelector("#financeDirection").value;
    const category = panel.querySelector("#financeCategory").value;

    visibleEntries = reportData.entries.filter(row =>
      (!direction || row.direction === direction) &&
      (!category || (row.categoryId || "uncategorized") === category)
    );

    const nonOperatingTypes = new Set([
      "OPENING_BALANCE",
      "TRANSFER",
      "CHEQUE_CLEARANCE",
      "CHEQUE_EXPENSE_RECOVERY"
    ]);

    const operationalEntries = visibleEntries.filter(
      x => !nonOperatingTypes.has(x.entryType)
    );

    const nonOperatingEntries = visibleEntries.filter(
      x => nonOperatingTypes.has(x.entryType)
    );

    const income = operationalEntries
      .filter(x => x.direction === "IN")
      .reduce((n, x) => n + BigInt(x.amount), 0n);

    const expense = operationalEntries
      .filter(x => x.direction === "OUT")
      .reduce((n, x) => n + BigInt(x.amount), 0n);

    const refunds = operationalEntries
      .filter(x => x.direction === "OUT" && x.entryType === "REFUND")
      .reduce((n, x) => n + BigInt(x.amount), 0n);

    const operatingExpense = expense - refunds;

    const movementIn = nonOperatingEntries
      .filter(x => x.direction === "IN")
      .reduce((n, x) => n + BigInt(x.amount), 0n);

    const movementOut = nonOperatingEntries
      .filter(x => x.direction === "OUT")
      .reduce((n, x) => n + BigInt(x.amount), 0n);

    panel.querySelector("#financeReportSummary").innerHTML = `
      <div><span>دریافت عملیاتی</span><strong>${money(income)}</strong></div>
      <div><span>هزینه عملیاتی بدون برگشت وجه</span><strong>${money(operatingExpense)}</strong></div>
      <div><span>برگشت وجه مشتریان</span><strong>${money(refunds)}</strong></div>
      <div><span>کل خروجی عملیاتی</span><strong>${money(expense)}</strong></div>
      <div><span>خالص جریان عملیاتی نقدی با احتساب برگشت وجه</span><strong>${money(income - expense)}</strong></div>
      <div><span>تعداد اسناد عملیاتی</span><strong>${operationalEntries.length.toLocaleString("fa-IR")}</strong></div>
      <div><span>گردش غیرعملیاتی ورودی</span><strong>${money(movementIn)}</strong></div>
      <div><span>گردش غیرعملیاتی خروجی</span><strong>${money(movementOut)}</strong></div>
      <div><span>تعداد گردش غیرعملیاتی</span><strong>${nonOperatingEntries.length.toLocaleString("fa-IR")}</strong></div>
    `;

    const body = panel.querySelector("#financeReportRows");
    if (!visibleEntries.length) {
      body.innerHTML = '<tr><td colspan="7">تراکنشی در این بازه پیدا نشد.</td></tr>';
      return;
    }

    body.innerHTML = visibleEntries.map(row => `
      <tr>
        <td>${safe(new Date(row.occurredAt).toLocaleDateString("fa-IR"))}</td>
        <td>${safe(row.description || "—")}</td>
        <td>${safe(row.categoryName || "بدون دسته")}</td>
        <td>${safe(row.accountName || "—")}</td>
        <td>${row.direction === "IN" ? "ورودی" : "خروجی"}</td>
        <td>${safe(entryTypeLabels[row.entryType] || row.entryType || "نامشخص")}</td>
        <td>${money(row.amount)}</td>
      </tr>
    `).join("");
  };

  const loadReport = async () => {
    const from = panel.querySelector("#financeFrom").value;
    const to = panel.querySelector("#financeTo").value;
    if (from && to && from > to) {
      alert("تاریخ شروع نباید بعد از تاریخ پایان باشد.");
      return;
    }

    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    const summary = panel.querySelector("#financeReportSummary");
    summary.textContent = "در حال دریافت گزارش...";
    try {
      const result = await api("/admin/finance/report" +
        (params.toString() ? "?" + params.toString() : ""));
      reportData = result;
      const select = panel.querySelector("#financeCategory");
      const previous = select.value;
      const categories = new Map();
      for (const row of result.entries || []) {
        const key = row.categoryId || "uncategorized";
        categories.set(key, row.categoryName || "بدون دسته");
      }
      select.innerHTML = '<option value="">همه دسته‌ها</option>' +
        Array.from(categories.entries()).map(([id, name]) =>
          `<option value="${safe(id)}">${safe(name)}</option>`
        ).join("");
      if (categories.has(previous)) select.value = previous;
      render();
    } catch (error) {
      summary.textContent = "دریافت گزارش ناموفق بود. اتصال سرور را بررسی کن.";
      console.error("Finance report:", error);
    }
  };

  panel.querySelector("#financeReportRefresh").addEventListener("click", loadReport);
  panel.querySelector("#financeDirection").addEventListener("change", render);
  panel.querySelector("#financeCategory").addEventListener("change", render);

  panel.querySelector("#financeCsvBtn").addEventListener("click", () => {
    if (!visibleEntries.length) {
      alert("تراکنشی برای خروجی گرفتن وجود ندارد.");
      return;
    }
    const cells = [
      ["تاریخ","شرح","دسته","صندوق یا بانک","جهت","نوع سند","مبلغ ریال"],
      ...visibleEntries.map(row => [
        new Date(row.occurredAt).toISOString(),
        row.description || "",
        row.categoryName || "بدون دسته",
        row.accountName || "",
        row.direction === "IN" ? "ورودی" : "خروجی",
        entryTypeLabels[row.entryType] || row.entryType || "نامشخص",
        row.amount
      ])
    ];
    const csv = "\uFEFF" + cells.map(line =>
      line.map(value => '"' + String(value).replace(/"/g, '""') + '"').join(",")
    ).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "radin-finance-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  });

  await loadReport();
}




async function suppliersManagementPage() {
  const root = document.getElementById("main");
  if (!root) return;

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
        <section class="radin-supplier-card">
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

        <section class="radin-supplier-card">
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
<input id="supplierItemUnitCost" inputmode="numeric" placeholder="قیمت خرید هر واحد (ریال)">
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
<div id="supplierInvoiceItemsTotal" class="radin-invoice-total">جمع اقلام: ۰ ریال</div>
            <input name="discountAmount" inputmode="numeric" value="0" placeholder="تخفیف (ریال)">
            <input name="shippingAmount" inputmode="numeric" value="0" placeholder="هزینه حمل (ریال)">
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

  <form id="supplierReturnForm" class="radin-supplier-form">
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
    <div id="supplierReturnTotal">جمع مبلغ برگشت: ۰ ریال</div>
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
              <td>${money(item.unitCost)} ریال</td>
              <td>${money((BigInt(item.quantity) * BigInt(item.unitCost)).toString())} ریال</td><td>${item.warrantyEnabled === null ? "پیش‌فرض کالا" : item.warrantyEnabled ? `${money(item.warrantyMonths || 0)} ماه` : "بدون ضمانت"}</td>
              <td><button type="button" class="btn alt" data-remove-invoice-item="${index}">حذف</button></td>
            </tr>`).join("")}
        </tbody>
      </table></div>`;
  }

  const total = supplierInvoiceItems.reduce(
    (sum, item) => sum + BigInt(item.quantity) * BigInt(item.unitCost), 0n
  );
  invoiceItemsTotal.textContent = "جمع اقلام: " + money(total.toString()) + " ریال";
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

  async function loadSuppliers(search = "") {
    const data = await request(
      "/admin/suppliers" + (search ? "?search=" + encodeURIComponent(search) : "")
    );
    suppliers = Array.isArray(data) ? data : (data.suppliers || data.items || []);

    supplierSelect.innerHTML =
      '<option value="">انتخاب تأمین‌کننده</option>' +
      suppliers.map(s => `<option value="${safe(s.id)}">${safe(s.name)}</option>`).join("");

    supplierList.innerHTML = suppliers.length ? `
      <div class="radin-supplier-table-wrap"><table>
        <thead><tr><th>نام</th><th>موبایل</th><th>تعداد فاکتور</th><th>عملیات</th></tr></thead>
        <tbody>${suppliers.map(s => `
          <tr>
            <td>${safe(s.name)}</td>
            <td>${safe(s.mobile || "—")}</td>
            <td>${money(s._count?.invoices || 0)}</td>
            <td><button class="btn alt" data-supplier-statement="${safe(s.id)}">صورت‌حساب</button></td>
          </tr>`).join("")}
        </tbody>
      </table></div>` : "<p>هنوز تأمین‌کننده‌ای ثبت نشده است.</p>";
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

  async function loadInvoices() {
    const data = await request("/admin/supplier-invoices");
    const invoices = Array.isArray(data) ? data : (data.invoices || data.items || []);

    invoiceList.innerHTML = invoices.length ? `
      <div class="radin-supplier-table-wrap"><table>
        <thead><tr><th>شماره</th><th>تأمین‌کننده</th><th>مبلغ کل</th><th>وضعیت</th><th>عملیات</th></tr></thead>
        <tbody>${invoices.map(inv => `
          <tr>
            <td>${safe(inv.invoiceNumber || inv.id)}</td>
            <td>${safe(inv.supplier?.name || "—")}</td>
            <td>${money(inv.totalAmount)} ریال</td>
            <td>${inv.status === "POSTED" ? "قطعی‌شده" : inv.status === "VOIDED" ? "باطل‌شده" : "پیش‌نویس"}</td>
            <td>
              <button class="btn alt" data-view-supplier-invoice="${safe(inv.id)}">مشاهده</button> <button class="btn alt" data-edit-supplier-invoice="${safe(inv.id)}">ویرایش</button> ${inv.status === "DRAFT"
                ? `<button class="btn" data-post-invoice="${safe(inv.id)}">قطعی‌کردن و ورود کالا</button>`
                : ""}
            </td>
          </tr>`).join("")}
        </tbody>
      </table></div>` : "<p>هنوز فاکتوری ثبت نشده است.</p>";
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
      await loadSuppliers(root.querySelector("#supplierSearch").value);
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
      return `
        <tr>
          <td>${index + 1}</td>
          <td>${safe(productName)} ${safe(variantName)}</td>
          <td>${money(item.quantity)}</td>
          <td>${money(item.unitCost)} ریال</td>
          <td>${money(item.lineTotal)} ریال</td>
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
        </div>
        <div class="radin-supplier-summary">
          <div><small>جمع اقلام</small><strong>${money(invoice.subtotal)} ریال</strong></div>
          <div><small>تخفیف</small><strong>${money(invoice.discountAmount)} ریال</strong></div>
          <div><small>هزینه حمل</small><strong>${money(invoice.shippingAmount)} ریال</strong></div>
          <div><small>مبلغ نهایی</small><strong>${money(invoice.totalAmount)} ریال</strong></div>
        </div>
        <div class="radin-supplier-table-wrap"><table>
          <thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead>
          <tbody>${itemRows || "<tr><td colspan='5'>بدون کالا</td></tr>"}</tbody>
        </table></div>
        <p>${safe(invoice.note || "")}</p>
        ${invoice.status === "DRAFT"
          ? `<div class="radin-supplier-actions">
              <button class="btn alt" data-edit-supplier-invoice="${safe(invoice.id)}">ویرایش پیش‌نویس</button>
              <button class="btn danger" data-void-supplier-invoice="${safe(invoice.id)}">ابطال پیش‌نویس</button>
            </div>`
          : "<p class='radin-supplier-hint'>این فاکتور قطعی یا باطل شده و قابل ویرایش نیست.</p>"}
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
              th,td{border:1px solid #bbb;padding:9px;text-align:right}
              .summary{margin-top:20px;line-height:2}
              @media print{button{display:none}}
            </style></head><body>
            <h2>رادین | فاکتور خرید</h2>
            <p>شماره فاکتور: ${safe(invoice.invoiceNumber || invoice.id)}</p>
            <p>تأمین‌کننده: ${safe(invoice.supplier?.name || "—")}</p>
            <p>وضعیت: ${statusLabel}</p>
            <table><thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th><th>ضمانت</th></tr></thead>
            <tbody>${itemRows}</tbody></table>
            <div class="summary">
              جمع اقلام: ${money(invoice.subtotal)} ریال<br>
              تخفیف: ${money(invoice.discountAmount)} ریال<br>
              حمل: ${money(invoice.shippingAmount)} ریال<br>
              <strong>مبلغ نهایی: ${money(invoice.totalAmount)} ریال</strong>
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
        <label>تخفیف (ریال)</label>
        <input name="discountAmount" inputmode="numeric" value="${safe(invoice.discountAmount || "0")}">
        <label>هزینه حمل (ریال)</label>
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

supplierList.addEventListener("click", async event => {
    const button = event.target.closest("[data-supplier-statement]");
    if (!button) return;

    try {
      const data = await request(
        `/admin/suppliers/${encodeURIComponent(button.dataset.supplierStatement)}/statement`
      );
      const balance = data.balance || {};
      const invoices = data.invoices || [];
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
          <div><small>جمع فاکتورهای قطعی</small><strong>${money(balance.invoiceTotal)} ریال</strong></div>
          <div><small>پرداخت قطعی</small><strong>${money(balance.paidTotal)} ریال</strong></div>
          <div><small>کسر بابت برگشت خرید</small><strong>${money(balance.returnTotal)} ریال</strong></div>
          <div><small>پرداخت در انتظار</small><strong>${money(balance.pendingTotal)} ریال</strong></div>
          <div><small>مانده بدهی</small><strong>${money(balance.balance)} ریال</strong></div>
        </div>
        <div class="radin-supplier-table-wrap"><table>
          <thead><tr><th>فاکتور</th><th>وضعیت</th><th>مبلغ</th><th>برگشت خرید</th><th>پرداخت‌ها</th></tr></thead>
          <tbody>${invoices.map(inv => `
            <tr>
              <td>${safe(inv.invoiceNumber || inv.id)}</td>
              <td>${inv.status === "POSTED" ? "قطعی" : inv.status === "VOIDED" ? "باطل" : "پیش‌نویس"}</td>
              <td>${money(inv.totalAmount)} ریال</td>
              <td>${(inv.returns || []).map(r =>
                `${safe(r.returnNumber || r.id)} - ${money(r.totalAmount)} ریال${r.reason ? " - " + safe(r.reason) : ""}`
              ).join("<br>") || "—"}</td>
              <td>${(inv.payments || []).map(p =>
                `${money(p.amount)} ریال - ${safe(paymentMethodLabels[p.method] || p.method)} - ${safe(paymentStatusLabels[p.status] || p.status)}`
              ).join("<br>") || "—"}</td>
            </tr>`).join("")}
          </tbody>
        </table></div>
        <form id="supplierPaymentForm" class="radin-supplier-form">
          <h4>ثبت پرداخت تأمین‌کننده</h4>
          <select name="invoiceId" required>
            <option value="">انتخاب فاکتور قطعی</option>
            ${invoices.filter(i => i.status === "POSTED").map(i =>
              `<option value="${safe(i.id)}">${safe(i.invoiceNumber || i.id)} - ${money(i.totalAmount)} ریال</option>`
            ).join("")}
          </select>
          <select name="method" required>
            <option value="CASH">نقدی</option>
            <option value="BANK_TRANSFER">انتقال بانکی</option>
            <option value="CARD_TO_CARD">کارت‌به‌کارت</option>
            <option value="CHEQUE">چک پرداختی</option>
          </select>
          <input name="amount" inputmode="numeric" placeholder="مبلغ پرداخت (ریال)" required>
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

async function loadSupplierPayableCheques() {
  const status = chequeFilter.value;
  const url = "/admin/supplier-payment-cheques" +
    (status ? "?status=" + encodeURIComponent(status) : "");
  chequeList.textContent = "در حال دریافت...";
  const data = await request(url);
  const items = data.items || [];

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
        if (!item.chequeNumber || !item.chequeStatus) {
          actions = `
            <form data-cheque-register="${safe(item.id)}" class="radin-supplier-form">
              <input name="chequeNumber" placeholder="شماره چک *" required maxlength="64">
              <input name="bankName" placeholder="نام بانک *" required maxlength="120">
              <input name="issuerName" placeholder="نام صادرکننده">
              <label>تاریخ سررسید</label>
              <input name="dueDate" type="date" required>
              <button class="btn" type="submit">ثبت مشخصات</button>
            </form>`;
        } else {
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
        }

        const history = (item.history || []).map(h =>
          `<p>${safe(chequeLabels[h.toStatus] || h.toStatus)} — ${safe(chequeDate(h.createdAt))} ${safe(h.note || "")}</p>`
        ).join("");

        return `<tr>
          <td>${safe(item.supplierName || "—")}<br><small>${safe(item.invoiceNumber || item.invoiceId || "")}</small></td>
          <td>${money(item.amount)} ریال</td>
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

chequeFilter.addEventListener("change", () =>
  loadSupplierPayableCheques().catch(e => chequeList.textContent = e.message)
);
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
  const data = await request("/admin/supplier-invoices");
  const rows = Array.isArray(data) ? data : (data.invoices || data.items || []);
  returnInvoiceSelect.innerHTML =
    '<option value="">انتخاب فاکتور خرید قطعی</option>' +
    rows.filter(x => x.status === "POSTED").map(x =>
      `<option value="${safe(x.id)}">${safe(x.invoiceNumber || x.id)} | ${safe(x.supplier?.name || "تأمین‌کننده")}</option>`
    ).join("");
}

async function loadSupplierReturns() {
  const status = returnFilter.value;
  const data = await request("/admin/supplier-returns" +
    (status ? "?status=" + encodeURIComponent(status) : ""));
  const rows = Array.isArray(data) ? data : (data.returns || data.items || []);

  returnListBox.innerHTML = rows.length ? `
    <div class="radin-supplier-table-wrap"><table>
      <thead><tr><th>شماره</th><th>تأمین‌کننده</th><th>فاکتور</th><th>مبلغ</th><th>وضعیت</th><th>عملیات</th></tr></thead>
      <tbody>${rows.map(x => `
        <tr>
          <td>${safe(x.returnNumber || x.id)}</td>
          <td>${safe(x.supplier?.name || "—")}</td>
          <td>${safe(x.invoice?.invoiceNumber || "—")}</td>
          <td>${money(x.totalAmount)} ریال</td>
          <td>${safe(returnStatusText[x.status] || x.status)}</td>
          <td>
            <button class="btn alt" data-return-view="${safe(x.id)}" type="button">جزئیات</button>
            ${x.status === "DRAFT" ? `
              <button class="btn alt" data-return-edit="${safe(x.id)}" type="button">ویرایش</button>
              <button class="btn" data-return-post="${safe(x.id)}" type="button">ثبت نهایی</button>
              <button class="btn alt" data-return-void="${safe(x.id)}" type="button">ابطال</button>
            ` : ""}
          </td>
        </tr>`).join("")}</tbody>
    </table></div>` : "<p>سندی برای نمایش وجود ندارد.</p>";
}

async function renderReturnInvoice(invoiceId, existingItems = []) {
  if (!invoiceId) {
    returnCurrentInvoice = null;
    returnItemsBox.textContent = "ابتدا فاکتور را انتخاب کن.";
    returnTotalBox.textContent = "جمع مبلغ برگشت: ۰ ریال";
    return;
  }

  const invoice = await request(`/admin/supplier-invoices/${encodeURIComponent(invoiceId)}`);
  if (invoice.status !== "POSTED") throw new Error("فقط فاکتور قطعی قابل برگشت است.");
  returnCurrentInvoice = invoice;

  const data = await request("/admin/supplier-returns");
  const docs = Array.isArray(data) ? data : (data.returns || data.items || []);
  const returned = new Map();

  docs.filter(x => x.status === "POSTED").forEach(doc =>
    (doc.items || []).forEach(item =>
      returned.set(item.supplierInvoiceItemId,
        (returned.get(item.supplierInvoiceItemId) || 0) + Number(item.quantity || 0))
    )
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
          <td data-return-cost="${safe(item.unitCost)}">${money(item.unitCost)} ریال</td>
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
  returnTotalBox.textContent = `جمع مبلغ برگشت: ${money(total.toString())} ریال`;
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
  returnTotalBox.textContent = "جمع مبلغ برگشت: ۰ ریال";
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
    <td>${money(item.quantity)}</td><td>${money(item.unitCost)} ریال</td>
    <td>${money(item.lineTotal)} ریال</td></tr>`).join("");

  returnDetailBox.hidden = false;
  returnDetailBox.innerHTML = `
    <h3>برگه برگشت ${safe(doc.returnNumber || doc.id)}</h3>
    <p>تأمین‌کننده: ${safe(doc.supplier?.name || "—")} | فاکتور: ${safe(doc.invoice?.invoiceNumber || "—")}</p>
    <p>تاریخ: ${safe(returnDateText(doc.returnDate))} | وضعیت: ${safe(returnStatusText[doc.status] || doc.status)}</p>
    <p>علت: ${safe(doc.reason || "—")}</p>
    <div class="radin-supplier-table-wrap"><table>
      <thead><tr><th>ردیف</th><th>کالا</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <h3>جمع مبلغ برگشت: ${money(doc.totalAmount)} ریال</h3>
    <p>${safe(doc.note || "")}</p>
    <button class="btn alt" type="button" data-return-print>چاپ برگه</button>`;
}

returnListBox.addEventListener("click", async e => {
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

returnFilter.addEventListener("change", () =>
  loadSupplierReturns().catch(e => returnListBox.textContent = e.message)
);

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
    try { await loadSuppliers(event.target.value.trim()); }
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
async function radinCodesPage() {
  const root = document.getElementById("main");
  if (!root) return;

  root.innerHTML = `
    <section class="radin-suppliers">
      <div class="radin-supplier-head">
        <div>
          <h2>مرکز شناسه و کدهای رادین</h2>
          <p>مدیریت شناسه داخلی، بارکد و QR اختصاصی هر تنوع کالا</p>
        </div>
        <button class="btn alt" id="radinCodesRefresh">به‌روزرسانی</button>
      </div>

      <section class="radin-supplier-card">
        <input id="radinCodesSearch" placeholder="جست‌وجوی نام کالا، تنوع، شناسه یا بارکد">
        <div id="radinCodesList" class="radin-supplier-table">در حال دریافت کالاها...</div>
      </section>

      <section class="radin-supplier-card">
        <h3>راهنمای کدهای رادین</h3>
        <p>شناسه RD برای شناسایی داخلی کالا استفاده می‌شود.</p>
        <p>بارکد کارخانه و SKU اصلی کالا حفظ می‌شوند و با شناسه رادین جایگزین نمی‌شوند.</p>
        <p>QR اختصاصی هر تنوع، صفحه عمومی همان کالا را باز می‌کند.</p>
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

  async function load(searchText = "") {
    const data = await api(
      "/admin/radin-codes" + (searchText ? "?search=" + encodeURIComponent(searchText) : "")
    );
    const items = Array.isArray(data) ? data : (data.items || []);

    list.innerHTML = items.length ? `
      <div class="radin-supplier-table-wrap"><table>
        <thead>
          <tr>
            <th>کالا و تنوع</th>
            <th>شناسه رادین</th>
            <th>بارکد رادین</th>
            <th>بارکد کارخانه</th>
            <th>موجودی</th>
            <th>QR</th>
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
                ${item.qrUrl
                  ? `<a href="${safe(item.qrUrl)}" target="_blank" rel="noopener">مشاهده صفحه QR</a>`
                  : "تولید نشده"}
              </td>
              <td>
                ${item.radinCode && item.radinBarcode && item.qrToken
                  ? `<button class="btn alt" data-copy-code="${safe(item.radinCode)}">کپی شناسه</button>`
                  : `<button class="btn" data-generate-code="${safe(item.variantId)}">تولید کدها</button>`}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table></div>
      <p class="radin-supplier-hint">نمایش حداکثر ۳۰۰ تنوع در هر بار دریافت.</p>
    ` : "<p>تنوع کالایی پیدا نشد.</p>";
  }

  list.addEventListener("click", async event => {
    const generate = event.target.closest("[data-generate-code]");
    const copy = event.target.closest("[data-copy-code]");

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
    if (!confirm("برای این تنوع کالا شناسه، بارکد و QR اختصاصی ساخته شود؟")) return;

    generate.disabled = true;
    try {
      await api(`/admin/variants/${encodeURIComponent(generate.dataset.generateCode)}/radin-codes`, {
        method: "POST",
        body: JSON.stringify({})
      });
      alert("کدهای اختصاصی رادین ساخته شدند.");
      await load(search.value.trim());
    } catch (error) {
      alert(error.message || "ساخت کدها انجام نشد.");
      generate.disabled = false;
    }
  });

  search.addEventListener("input", async event => {
    try { await load(event.target.value.trim()); }
    catch (error) { list.textContent = error.message || "دریافت اطلاعات ناموفق بود."; }
  });

  root.querySelector("#radinCodesRefresh").addEventListener("click", async () => {
    try { await load(search.value.trim()); }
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
          <p>ساخت لیبل اختصاصی با بارکد و QR برای کالاهای فروشگاه</p>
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
                <td>${p.radinCode && p.qrToken && p.radinBarcode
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

    status.textContent = "در حال آماده‌سازی بارکد و QR...";

    try {
      await loadLibrary(
        "https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"
      );
      await loadLibrary(
        "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"
      );

      if (typeof JsBarcode !== "function" || typeof QRCode !== "function") {
        throw new Error("کتابخانه بارکد یا QR در دسترس نیست.");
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
          <div class="radin-label-qr-row">
            <div class="radin-qr"></div>
            <div class="radin-label-details">
              ${priceMode === "yes"
                ? `<strong>${Number(p.retailPrice || 0).toLocaleString("fa-IR")} ریال</strong>`
                : ""}
              <small>موجودی: ${Number(p.stockQuantity || 0).toLocaleString("fa-IR")}</small>
            </div>
          </div>
        </article>
      `).join("");

      chosen.forEach((p, index) => {
        const label = sheet.querySelector(`[data-label-index="${index}"]`);
        const barcode = label.querySelector(".radin-barcode");
        const qr = label.querySelector(".radin-qr");

        JsBarcode(barcode, p.radinBarcode, {
          format: "CODE128",
          lineColor: "#111111",
          width: 1.5,
          height: 34,
          displayValue: true,
          fontSize: 10,
          margin: 2
        });

        const qrUrl = p.qrUrl ||
          ("https://radin-store.onrender.com/public/radin/" + p.qrToken);

        new QRCode(qr, {
          text: qrUrl,
          width: 64,
          height: 64,
          colorDark: "#111111",
          colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.M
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
      (!p.radinCode || !p.radinBarcode || !p.qrToken)
    );

    if (!missing.length) {
      return alert("تمام کالاهای انتخاب‌شده کد اختصاصی دارند.");
    }

    if (!confirm("برای " + missing.length +
      " تنوع کالا شناسه، بارکد و QR تولید شود؟")) return;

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
          <input id="radinManualCode" placeholder="شناسه RD، بارکد یا QR">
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

  const brandUrl = "https://radin-store.onrender.com/public/radin-brand";
  let stream = null;
  let detector = null;
  let scanning = false;
  let frame = null;
  let lastValue = "";
  let lastTime = 0;

  async function loadQR() {
    if (typeof QRCode === "function") return;
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("کتابخانه QR بارگذاری نشد."));
      document.head.appendChild(script);
    });
  }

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
          <span>قیمت خرده: ${Number(item.retailPrice || 0).toLocaleString("fa-IR")} ریال</span>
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
      const formats = ["qr_code","code_128","ean_13","ean_8","code_39","itf"]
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
    await loadQR();
    new QRCode(brandQr, {
      text: brandUrl, width:220, height:220,
      correctLevel:QRCode.CorrectLevel.H
    });
  } catch (error) {
    brandQr.textContent = error.message || "ساخت QR ناموفق بود.";
  }

  function qrImage() {
    const canvas = brandQr.querySelector("canvas");
    const img = brandQr.querySelector("img");
    return canvas?.toDataURL("image/png") || img?.src || "";
  }

  $("#radinBrandQrDownload").addEventListener("click", () => {
    const url = qrImage();
    if (!url) return alert("QR آماده نیست.");
    const link = document.createElement("a");
    link.href = url;
    link.download = "radin-brand-qr.png";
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

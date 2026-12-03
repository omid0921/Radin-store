
const API = "https://radin-store.onrender.com";
let token = "";
const app = document.getElementById("app");

const css = document.createElement("style");
css.textContent = `
body{display:block;padding:24px 14px}#app{width:100%;max-width:900px;margin:auto}
.panel{background:#202020;border:1px solid #383838;border-radius:14px;padding:17px;margin:14px 0}
h1,h2{color:#ff851b}h1{font-size:24px}h2{font-size:19px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}
.field{display:flex;flex-direction:column;gap:6px;margin:10px 0;color:#ddd;font-size:13px}
input,select,textarea{width:100%;padding:12px;border-radius:8px;border:1px solid #555;background:#151515;color:white;font:inherit}
textarea{min-height:65px}.btn{border:0;border-radius:8px;padding:12px 16px;background:#ff851b;color:#171717;font-weight:bold;cursor:pointer;margin:4px}
.btn.alt{background:#444;color:white}.btn:disabled{opacity:.6}
.item{background:#191919;border:1px solid #444;border-radius:10px;padding:12px;margin:9px 0}
.muted{color:#aaa;font-size:13px;line-height:2}.message{color:#ffb36b;min-height:24px}
.header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.login{max-width:430px;margin:60px auto}
`;
document.head.appendChild(css);

function loginPage(){
 app.innerHTML=`<section class="panel login"><h2>ورود مدیر رادین</h2>
 <label class="field">شماره موبایل<input id="mobile" type="tel" autocomplete="username"></label>
 <label class="field">رمز عبور<input id="password" type="password" autocomplete="current-password"></label>
 <button class="btn" id="loginBtn">ورود به پنل</button><div id="message" class="message"></div></section>`;
 document.getElementById("loginBtn").onclick=login;
 document.getElementById("password").addEventListener("keydown",e=>{if(e.key==="Enter")login()});
}
async function login(){
 const mobile=document.getElementById("mobile").value.trim(),password=document.getElementById("password").value;
 const msg=document.getElementById("message"),btn=document.getElementById("loginBtn");
 if(!mobile||!password){msg.textContent="شماره موبایل و رمز عبور را وارد کنید.";return}
 btn.disabled=true;msg.textContent="در حال بررسی...";
 try{
  const r=await fetch(API+"/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mobile,password})});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||"ورود ناموفق بود.");
  token=d.token;await dashboard();
 }catch(e){msg.textContent=e.message||"ارتباط با سرور برقرار نشد."}finally{btn.disabled=false}
}
async function api(path,options={}){
 const r=await fetch(API+path,{...options,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,...options.headers}});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||"خطا در دریافت اطلاعات");return d;
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>new Intl.NumberFormat("fa-IR").format(Number(n||0))+" تومان";

async function dashboard(){
 app.innerHTML=`<header class="header"><div><h1>پنل مدیریت رادین</h1><div class="muted">قیمت مناسب، کیفیت مطمئن</div></div><button class="btn alt" id="logout">خروج</button></header>
 <nav><button class="btn" id="productsTab">محصولات</button><button class="btn alt" id="ordersTab">سفارش‌ها</button></nav><main id="main"></main>`;
 document.getElementById("logout").onclick=()=>{token="";loginPage()};
 document.getElementById("productsTab").onclick=productPage;
 document.getElementById("ordersTab").onclick=ordersPage;
 await productPage();
}
async function productPage(){
 const main=document.getElementById("main");
 main.innerHTML=`<section class="panel"><h2>ثبت محصول جدید</h2><form id="productForm">
 <div class="grid">
 <label class="field">نام محصول *<input name="name" required maxlength="180" placeholder="مثلاً هندزفری سیم‌دار"></label>
 <label class="field">برند<input name="brand" maxlength="120" placeholder="مثلاً سامسونگ"></label></div>
 <label class="field">دسته‌بندی<select name="categoryId" id="category"><option value="">بدون دسته‌بندی</option></select></label>
 <button type="button" class="btn alt" id="newCategory">افزودن دسته‌بندی</button>
 <label class="field">توضیحات<textarea name="description" maxlength="4000"></textarea></label>
 <h2>قیمت و موجودی</h2>
 <label class="field">عنوان تنوع *<input name="variantTitle" required value="معمولی" maxlength="120"></label>
 <div class="grid">
 <label class="field">قیمت فروش تکی (تومان) *<input name="retailPrice" type="number" min="0" step="1" required></label>
 <label class="field">قیمت همکاری (تومان)<input name="wholesalePrice" type="number" min="0" value="0"></label>
 <label class="field">قیمت خرید (تومان)<input name="purchasePrice" type="number" min="0" value="0"></label>
 <label class="field">موجودی اولیه<input name="stockQuantity" type="number" min="0" value="0"></label>
 <label class="field">هشدار کمبود موجودی<input name="minimumStock" type="number" min="0" value="3"></label></div>
 <p class="muted">قیمت‌ها را به تومان وارد کنید. در این مرحله برای هر محصول یک تنوع ثبت می‌شود.</p>
 <button class="btn" id="saveProduct" type="submit">ثبت محصول</button><div id="formMessage" class="message"></div>
 </form></section><section class="panel"><div class="header"><h2>فهرست محصولات</h2><button class="btn alt" id="refresh">به‌روزرسانی</button></div><div id="productList" class="muted">در حال دریافت...</div></section>`;
 document.getElementById("productForm").onsubmit=saveProduct;
 document.getElementById("newCategory").onclick=addCategory;
 document.getElementById("refresh").onclick=loadProducts;
 await loadCategories();await loadProducts();
}
async function loadCategories(){
 const select=document.getElementById("category");
 try{const a=await api("/public/categories");select.innerHTML='<option value="">بدون دسته‌بندی</option>'+a.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("")}
 catch(e){document.getElementById("formMessage").textContent="دسته‌بندی‌ها بارگذاری نشد: "+e.message}
}
async function addCategory(){
 const name=prompt("نام دسته‌بندی جدید را وارد کنید:");if(!name||!name.trim())return;
 try{await api("/admin/categories",{method:"POST",body:JSON.stringify({name:name.trim()})});await loadCategories();const s=document.getElementById("category");const o=[...s.options].find(x=>x.textContent===name.trim());if(o)s.value=o.value;document.getElementById("formMessage").textContent="دسته‌بندی اضافه شد."}
 catch(e){document.getElementById("formMessage").textContent=e.message}
}
async function saveProduct(e){
 e.preventDefault();const f=e.currentTarget,v=new FormData(f),btn=document.getElementById("saveProduct");
 const nums=["retailPrice","wholesalePrice","purchasePrice","stockQuantity","minimumStock"].map(k=>Number(v.get(k)||0));
 if(nums.some(n=>!Number.isSafeInteger(n)||n<0)){document.getElementById("formMessage").textContent="قیمت و موجودی باید عدد صحیح و غیرمنفی باشند.";return}
 const payload={name:String(v.get("name")).trim(),brand:String(v.get("brand")||"").trim()||null,description:String(v.get("description")||"").trim()||null,categoryId:String(v.get("categoryId")||"")||null,variants:[{title:String(v.get("variantTitle")).trim(),retailPrice:nums[0],wholesalePrice:nums[1],purchasePrice:nums[2],stockQuantity:nums[3],minimumStock:nums[4]}]};
 btn.disabled=true;btn.textContent="در حال ثبت...";
 const msg=document.getElementById("formMessage");msg.textContent="در حال ارسال اطلاعات به سرور...";
 try{const d=await api("/admin/products",{method:"POST",body:JSON.stringify(payload)});f.reset();f.elements.wholesalePrice.value=0;f.elements.purchasePrice.value=0;f.elements.stockQuantity.value=0;f.elements.minimumStock.value=3;f.elements.variantTitle.value="معمولی";msg.textContent="محصول «"+d.name+"» با موفقیت ثبت شد.";await loadProducts()}
 catch(err){msg.textContent="ثبت محصول انجام نشد: "+err.message}
 finally{btn.disabled=false;btn.textContent="ثبت محصول"}
}
async function loadProducts(){
 const host=document.getElementById("productList");if(!host)return;host.textContent="در حال دریافت محصولات...";
 try{const d=await api("/admin/products"),a=Array.isArray(d)?d:(d.products||[]);
 if(!a.length){host.textContent="هنوز محصولی ثبت نشده است.";return}
 host.innerHTML=a.map(p=>`<article class="item"><strong>${esc(p.name)}</strong><div class="muted">دسته: ${esc(p.category?.name||"بدون دسته‌بندی")}<br>${(p.variants||[]).map(v=>`تنوع: ${esc(v.title)} | فروش: ${money(v.retailPrice)} | همکاری: ${money(v.wholesalePrice)} | موجودی: ${money(v.stockQuantity)} عدد`).join("<br>")}</div></article>`).join("")
 }catch(e){host.textContent="دریافت محصولات انجام نشد: "+e.message}
}
async function ordersPage(){
 const main=document.getElementById("main");main.innerHTML=`<section class="panel"><div class="header"><h2>سفارش‌ها</h2><button class="btn alt" id="refreshOrders">به‌روزرسانی</button></div><div id="ordersList" class="muted">در حال دریافت سفارش‌ها...</div></section>`;
 document.getElementById("refreshOrders").onclick=ordersPage;const host=document.getElementById("ordersList");
 try{const d=await api("/admin/orders"),a=Array.isArray(d)?d:(d.orders||[]);if(!a.length){host.textContent="هنوز سفارشی ثبت نشده است.";return}
 host.innerHTML=a.map(o=>`<article class="item"><strong>سفارش ${esc(o.orderNumber||o.id)}</strong><div class="muted">مشتری: ${esc(o.customerName)}<br>موبایل: ${esc(o.mobile)}<br>مبلغ: ${money(o.totalAmount)}<br>وضعیت: ${esc(o.status)}</div></article>`).join("")
 }catch(e){host.textContent="دریافت سفارش‌ها انجام نشد: "+e.message}
}
loginPage();

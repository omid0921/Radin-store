
const API = "https://radin-store.onrender.com";
let token = "";
let categories = [];
const app = document.getElementById("app");

const css = document.createElement("style");
css.textContent = `
body{display:block;padding:24px 14px}
#app{width:100%;max-width:950px;margin:auto}
.panel{background:#ffffff;border:1px solid #eadfce;border-radius:14px;padding:17px;margin:14px 0}
h1,h2{color:#ff851b}h1{font-size:24px}h2{font-size:19px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}
.field{display:flex;flex-direction:column;gap:6px;margin:10px 0;color:#555;font-size:13px}
input,select,textarea{width:100%;padding:12px;border-radius:8px;border:1px solid #d8cfc2;background:#ffffff;color:#242424;font:inherit}
textarea{min-height:65px}
.btn{border:0;border-radius:8px;padding:12px 16px;background:#ff851b;color:#171717;font-weight:bold;cursor:pointer;margin:4px}
.btn.alt{background:#292929;color:white}
.btn:disabled{opacity:.6}
.item{background:#fffaf3;border:1px solid #eadfce;border-radius:10px;padding:12px;margin:9px 0}
.muted{color:#777;font-size:13px;line-height:2}
.message{color:#b85b00;min-height:24px}
.header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.login{max-width:430px;margin:60px auto}
.sub{margin-right:20px;border-right:2px solid #ff851b;padding-right:12px}
`;
document.head.appendChild(css);

function loginPage(){
 app.innerHTML=`<section class="panel login">
 <h2>ورود مدیر رادین</h2>
 <label class="field">شماره موبایل<input id="mobile" type="tel" autocomplete="username"></label>
 <label class="field">رمز عبور<input id="password" type="password" autocomplete="current-password"></label>
 <button class="btn" id="loginBtn">ورود به پنل</button>
 <div id="message" class="message"></div></section>`;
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

async function dashboard(){
 app.innerHTML=`
 <header class="header">
  <div><h1>پنل مدیریت رادین</h1><div class="muted">انتخاب هوشمندانه، خریدی لذت‌بخش</div></div>
  <button class="btn alt" id="logout">خروج</button>
 </header>
 <nav>
  <button class="btn" id="productsTab">محصولات</button>
  <button class="btn alt" id="categoriesTab">مدیریت دسته‌بندی‌ها</button>
  <button class="btn alt" id="ordersTab">سفارش‌ها</button>
 </nav>
 <main id="main"></main>`;
 document.getElementById("logout").onclick=()=>{token="";loginPage()};
 document.getElementById("productsTab").onclick=productPage;
 document.getElementById("categoriesTab").onclick=categoriesPage;
 document.getElementById("ordersTab").onclick=ordersPage;
 await productPage();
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
 <section class="panel">
  <h2>ثبت محصول جدید</h2>
  <form id="productForm">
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
   <h2>قیمت و موجودی</h2>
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
   <h2>فهرست محصولات</h2>
   <button class="btn alt" id="refresh">به‌روزرسانی</button>
  </div>
  <div id="productList" class="muted">در حال دریافت...</div>
 </section>`;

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

async function loadProducts(){
 const host=document.getElementById("productList");
 if(!host)return;
 host.textContent="در حال دریافت محصولات...";
 try{
  const d=await api("/admin/products");
  const a=Array.isArray(d)?d:(d.products||[]);
  if(!a.length){host.textContent="هنوز محصولی ثبت نشده است.";return}
  host.innerHTML=a.map(p=>`
   <article class="item">
            <strong>${esc(p.name)}</strong>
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
   </article>`).join("");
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

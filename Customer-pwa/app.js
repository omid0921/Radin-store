const $ = s => document.querySelector(s);
const money = value => new Intl.NumberFormat('fa-IR').format(Number(value || 0)) + ' تومان';
const state = { products: [], categories: [], cart: JSON.parse(localStorage.getItem('radin-cart') || '[]'), categoryViewId: null, checkoutAddresses: [] };
const apiBase = (window.RADIN_CONFIG?.API_BASE_URL || '').replace(/\/$/, '');
function setMessage(text, show=true){ $('#message').textContent=text; $('#message').classList.toggle('hidden',!show); }
function updateCartBadge(){ $('#cartCount').textContent=moneyCount(state.cart.reduce((n,x)=>n+x.qty,0)); }
function moneyCount(n){return new Intl.NumberFormat('fa-IR').format(n)}
function saveCart(){localStorage.setItem('radin-cart',JSON.stringify(state.cart));updateCartBadge();renderCart();}
async function loadData(){
 if(!apiBase){
  $('#apiStatus').textContent='سرور هنوز تنظیم نشده';
  $('#apiStatus').className='status bad';
  setMessage('ویترین آماده است؛ برای نمایش محصولات واقعی، نشانی API در فایل config.js تنظیم و سرور فروشگاه منتشر شود.');
  return;
 }
 try{
  const token = window.RadinCustomerAuth?.getToken();
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  const [categoryResponse, productResponse] = await Promise.all([
   fetch(apiBase+'/public/categories'),
   token ? fetch(apiBase+'/customer/products',{headers}) : fetch(apiBase+'/public/products')
  ]);

  if(!categoryResponse.ok) throw new Error('دریافت دسته‌بندی‌ها ناموفق بود');

  state.categories = await categoryResponse.json();

  if(token && productResponse.ok){
   const data = await productResponse.json();
   state.products = data.products;
   state.pricingType = data.pricingType || 'RETAIL';
  } else {
   const publicResponse = token
    ? await fetch(apiBase+'/public/products')
    : productResponse;
   if(!publicResponse.ok) throw new Error('دریافت محصولات ناموفق بود');
   state.products = await publicResponse.json();
   state.pricingType = 'RETAIL';
  }

  $('#apiStatus').textContent='اتصال به فروشگاه برقرار است';
  $('#apiStatus').className='status ok';
  $('#categoryFilter').innerHTML='<option value="">همه دسته‌ها</option>'+
   state.categories.map(x=>`<option value="${escapeHtml(x.id)}">${escapeHtml(x.name)}</option>`).join('');

  renderCategories();
  setMessage(state.products.length?'':'هنوز محصول فعالی در فروشگاه ثبت نشده است.',!state.products.length);
  renderProducts();
  renderCart();
 }catch(e){
  $('#apiStatus').textContent='اتصال برقرار نشد';
  $('#apiStatus').className='status bad';
  setMessage('ارتباط با سرور برقرار نشد. نشانی API، فعال بودن سرور و تنظیم CORS را بررسی کنید.');
 }
}
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function getCategory(id){return state.categories.find(x=>x.id===id);}
function getChildren(id){return state.categories.filter(x=>(x.parentId||null)===(id||null));}
function getCategoryBranchIds(id){
 const ids=new Set();
 if(!id)return ids;
 function visit(parent){
  state.categories.filter(x=>x.parentId===parent).forEach(x=>{
   if(!ids.has(x.id)){ids.add(x.id);visit(x.id);}
  });
 }
 ids.add(id);visit(id);return ids;
}
function categoryIcon(name=''){
 if(/موبایل|گوشی|تلفن/.test(name))return '📱';
 if(/کامپیوتر|رایانه|قطعات|سخت افزار/.test(name))return '💻';
 if(/کنسول|گیم|بازی|پلی.?استیشن|ایکس.?باکس/.test(name))return '🎮';
 if(/شبکه|مودم|روتر/.test(name))return '🌐';
 if(/دوربین|نظارتی|امنیتی/.test(name))return '📷';
 if(/لپ.?تاپ/.test(name))return '🖥️';
 if(/کابل/.test(name))return '🔌';
 if(/شارژر|برق|باتری/.test(name))return '🔋';
 if(/صدا|هدفون|هندزفری|اسپیکر/.test(name))return '🎧';
 return '🛍️';
}
function renderCategories(){
 const host=$('#categoryTiles');
 if(!host)return;
 const current=getCategory(state.categoryViewId);
 const items=getChildren(state.categoryViewId).filter(x=>{
    const branch=getCategoryBranchIds(x.id);
    return state.products.some(p=>
      branch.has(p.category?.id) &&
      Array.isArray(p.variants) &&
      p.variants.some(v=>Number(v.stockQuantity)>0)
    );
  });
 const path=[];let node=current;
 while(node){path.unshift(node);node=getCategory(node.parentId);}
 const crumbs=path.map(x=>'<button type="button" data-category-path="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</button>').join('<span>‹</span>');
 $('#categoryBreadcrumb').innerHTML='<button type="button" data-category-root>همه دسته‌ها</button>'+ (crumbs?'<span>‹</span>'+crumbs:'');
 $('#categoryBack').classList.toggle('hidden',!state.categoryViewId);
 host.innerHTML=items.map(x=>{
  const count=getChildren(x.id).length;
  return '<button type="button" class="category-tile" data-category-open="'+escapeHtml(x.id)+'"><span class="category-icon">'+categoryIcon(x.name)+'</span><span class="category-tile-name">'+escapeHtml(x.name)+'</span><span class="category-tile-meta">'+(count?'مشاهده '+moneyCount(count)+' زیر‌دسته':'مشاهده محصولات')+'</span><span class="category-arrow">←</span></button>';
 }).join('');
 if(!items.length)host.innerHTML='<div class="category-empty">در این بخش زیر‌دسته دیگری ثبت نشده است.</div>';
}
function openCategory(id){
 state.categoryViewId=id||null;
 $('#categoryFilter').value=state.categoryViewId||'';
 renderCategories();renderProducts();
}



function normalizeSearchText(value=''){
  return String(value)
    .toLocaleLowerCase('fa')
    .replace(/[يى]/g,'ی')
    .replace(/ك/g,'ک')
    .replace(/[\u064B-\u065F\u0670]/g,'')
    .replace(/[\u200c\u200f\u200e]/g,' ')
    .replace(/[ـ]/g,'')
    .replace(/بی\s*سیم|وایرلس|wireless/g,'بلوتوثی')
    .replace(/فست\s*شارژ|شارژ\s*سریع/g,'سریع')
    .replace(/[^\p{L}\p{N}\s]/gu,' ')
    .replace(/\s+/g,' ')
    .trim();
}
function searchWordVariants(word){
  const groups = [
    ['شارژر','شارژ','آداپتور','کلگی'],
    ['سریع','فست'],
    ['قوی','پرقدرت'],
    ['هندزفری','ایرفون','هدفون','هدست'],
    ['بلوتوثی','بی سیم','وایرلس','wireless'],
    ['گیمینگ','بازی','گیمر'],
    ['موس','ماوس'],
    ['فلش','حافظه usb'],
    ['پاوربانک','شارژر همراه'],
    ['گوشی','موبایل','تلفن همراه'],
    ['کابل','سیم'],
    ['اسپیکر','بلندگو']
  ];
  const found = new Set([word]);
  for (const group of groups) {
    if (group.some(x => normalizeSearchText(x) === word)) {
      group.forEach(x => found.add(normalizeSearchText(x)));
    }
  }
  return [...found];
}
function scoreProductSearch(product, query){
  if (!query) return 1;
  const fields = [
    {value:product.name, weight:10},
    {value:product.brand, weight:8},
    {value:product.category?.name, weight:6},
    {value:product.description, weight:3},
    {value:(product.variants||[]).map(v=>v.title||'').join(' '), weight:5}
  ];
  const allText = normalizeSearchText(fields.map(x=>x.value||'').join(' '));
  const words = normalizeSearchText(query).split(' ').filter(x=>x.length>1 && !['برای','یه','یک','با','در','از','میخوام','میخواهم'].includes(x));
  if (!words.length) return 0;
  let score = 0;
  let matched = 0;
  for (const word of words) {
    const variants = searchWordVariants(word);
    let best = 0;
    for (const field of fields) {
      const value = normalizeSearchText(field.value||'');
      if (variants.some(v=>v && value.includes(v))) best = Math.max(best, field.weight);
    }
    if (best) {
      matched++;
      score += best;
    }
  }
  if (matched / words.length < 0.6) return 0;
  if (allText.includes(normalizeSearchText(query))) score += 12;
  return score + matched * 2;
}
function renderProducts(){
  const q=normalizeSearchText($('#search').value);
 const cat=state.categoryViewId;
 const branch=getCategoryBranchIds(cat);
  const list=state.products.filter(p=>Array.isArray(p.variants)&&p.variants.some(v=>Number(v.stockQuantity)>0)).filter(p=>!cat||branch.has(p.category?.id)).map(p=>({...p,_searchScore:scoreProductSearch(p,q)})).filter(p=>!q||p._searchScore>0).sort((a,b)=>b._searchScore-a._searchScore);
 $('#products').innerHTML=list.map(p=>{
  const images=[...new Set([p.imageUrl,...(Array.isArray(p.images)?p.images:[])].filter(Boolean))].slice(0,5);
  const imageHtml=images.length?'<button type="button" class="product-gallery-open" data-gallery-product="'+escapeHtml(p.id)+'" aria-label="مشاهده تصاویر '+escapeHtml(p.name)+'"><img class="product-image" src="'+escapeHtml(images[0])+'" alt="'+escapeHtml(p.name)+'" loading="lazy">'+(images.length>1?'<span class="gallery-image-count">'+images.length+' تصویر</span>':'')+'</button>':'';
  return '<article class="product">'+imageHtml+'<div class="muted">'+escapeHtml(p.category?.name||'محصول')+'</div><h3><button type="button" class="product-title-open" data-detail-product="'+escapeHtml(p.id)+'">'+escapeHtml(p.name)+'</button></h3>'+(p.brand?'<div class="brand-name">برند: '+escapeHtml(p.brand)+'</div>':'')+(p.description?'<div class="muted">'+escapeHtml(p.description)+'</div>':'')+p.variants.filter(v=>Number(v.stockQuantity)>0).map(v=>'<div class="variant"><div><div>'+escapeHtml(v.title)+'</div><div class="price">'+money(v.displayPrice ?? v.retailPrice)+'</div><div class="stock">'+(v.stockQuantity>0?'موجود':'ناموجود')+'</div></div><button class="add" data-add="'+escapeHtml(v.id)+'" '+(v.stockQuantity<1?'disabled':'')+'>افزودن</button></div>').join('')+'</article>';
 }).join('');
 if(!list.length)setMessage('محصولی با این جست‌وجو پیدا نشد.');else setMessage('',false);
}function getCartStock(id){const v=state.products.flatMap(p=>p.variants).find(v=>v.id===id);return v?Number(v.stockQuantity):0;}
function getCartPrice(id){
 const v=state.products.flatMap(p=>p.variants||[]).find(v=>v.id===id);
 return Number(v?.displayPrice ?? v?.retailPrice ?? 0);
}
function addToCart(id){const p=state.products.flatMap(x=>x.variants.map(v=>({...v,productName:x.name}))).find(v=>v.id===id);if(!p)return;const stock=Number(p.stockQuantity)||0;if(stock<1)return;const row=state.cart.find(x=>x.id===id);if(row){if(row.qty>=stock)return;row.qty++;}else state.cart.push({id:p.id,title:p.productName+' - '+p.title,price:Number(p.displayPrice ?? p.retailPrice),qty:1});saveCart();}

function updateShippingBenefit(){
 const host=$('#shippingBenefit');
 if(!host) return;

 const subtotal=state.cart.reduce((sum,item)=>sum+getCartPrice(item.id)*item.qty,0);
 const threshold=state.pricingType==='WHOLESALE'?30000000:5000000;
 const thresholdText=state.pricingType==='WHOLESALE'?'۳۰ میلیون تومان':'۵ میلیون تومان';

 if(subtotal>=threshold){
  host.innerHTML='<strong>❤️ هدیه ارسال رایگان رادین فعال شد!</strong><div>هزینه ارسال این سفارش مهمان رادین است.</div>';
 }else{
  const remaining=threshold-subtotal;
  host.innerHTML='<strong>🎁 هدیه ارسال رایگان رادین</strong><div>با خرید '+thresholdText+'، هزینه ارسال مهمان رادین می‌شود.</div><div>فقط '+money(remaining)+' تا فعال‌شدن هدیه باقی مانده است.</div><small>برای خریدهای کمتر، هزینه ارسال به‌صورت پس‌کرایه و هنگام تحویل پرداخت می‌شود.</small>';
 }
}

function renderCart(){
  const host=$('#cartItems');
  if(!state.cart.length){
    host.innerHTML='<p class="muted">سبد خرید خالی است.</p>';
    $('#cartTotal').textContent=money(0);
    return;
  }
  host.innerHTML=state.cart.map(x=>{
    const product=state.products.find(p=>Array.isArray(p.variants)&&p.variants.some(v=>v.id===x.id));
    const image=[product?.imageUrl,...(Array.isArray(product?.images)?product.images:[])].find(url=>typeof url==='string'&&url.trim());
    const imageHtml=image
      ? '<img class="cart-product-image" src="'+escapeHtml(image)+'" alt="'+escapeHtml(x.title)+'" loading="lazy">'
      : '<div class="cart-product-placeholder">رادین</div>';
    const variant=product?.variants?.find(v=>v.id===x.id);
    const warrantyHtml=variant?.warrantyEnabled
      ? '<div class="muted">ضمانت: '+escapeHtml(variant.warrantyMonths ? variant.warrantyMonths+' ماه' : 'مدت نامشخص')+(variant.warrantyTerms ? ' — '+escapeHtml(variant.warrantyTerms) : '')+'</div>'
      : '<div class="muted">فاقد ضمانت</div>';
    const price=getCartPrice(x.id); return '<div class="cart-row"><div class="cart-product-info">'+imageHtml+'<div class="cart-product-text"><strong>'+escapeHtml(x.title)+'</strong><div class="price">'+money(price)+'</div>'+warrantyHtml+'<div class="muted">جمع این کالا: '+money(price*x.qty)+'</div></div></div><div class="qty"><button type="button" data-dec="'+escapeHtml(x.id)+'" aria-label="کاهش تعداد">−</button><span>'+moneyCount(x.qty)+'</span><button type="button" data-inc="'+escapeHtml(x.id)+'" aria-label="افزایش تعداد" '+(x.qty>=getCartStock(x.id)?'disabled':'')+'>+</button><button type="button" data-remove="'+escapeHtml(x.id)+'" aria-label="حذف کالا">حذف</button></div></div>';
  }).join('');
  $('#cartTotal').textContent=money(state.cart.reduce((n,x)=>n+getCartPrice(x.id)*x.qty,0));
}function openCart(open){$('#cartPanel').classList.toggle('hidden',!open);$('#overlay').classList.toggle('hidden',!open);}
function renderCheckoutAddressDetails(){
  const select=$('#checkoutAddress');
  const detail=$('#checkoutAddressDetails');
  const address=state.checkoutAddresses.find(item=>item.id===select.value);
  detail.textContent=address
    ? `${address.recipientName} - ${address.recipientMobile} | ${address.province}، ${address.city} | ${address.address}${address.plaque?'، پلاک '+address.plaque:''}${address.unit?'، واحد '+address.unit:''}${address.postalCode?' | کد پستی: '+address.postalCode:''}`
    : 'یک نشانی معتبر انتخاب کن یا نشانی جدیدی اضافه کن.';
}
async function loadCheckoutAddresses(){
  const select=$('#checkoutAddress');
  const detail=$('#checkoutAddressDetails');
  const token=window.RadinCustomerAuth?.getToken();
  state.checkoutAddresses=[];
  if(!token){
    select.innerHTML='<option value="">ابتدا وارد حساب کاربری شو</option>';
    select.disabled=true;
    detail.textContent='برای انتخاب نشانی ابتدا وارد حساب کاربری شو.';
    return;
  }
  select.disabled=true;
  select.innerHTML='<option value="">در حال دریافت نشانی‌ها…</option>';
  try{
    const response=await fetch(apiBase+'/customer/addresses',{headers:{Authorization:`Bearer ${token}`}});
    const result=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(result.message||'دریافت نشانی‌ها انجام نشد.');
    state.checkoutAddresses=Array.isArray(result.addresses)?result.addresses:[];
    if(!state.checkoutAddresses.length){
      select.innerHTML='<option value="">هنوز نشانی ثبت نکرده‌ای</option>';
      detail.textContent='از دکمه مدیریت و افزودن نشانی‌ها، ابتدا یک نشانی ثبت کن.';
      return;
    }
    select.innerHTML='<option value="">انتخاب نشانی…</option>'+state.checkoutAddresses.map(item=>`<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)} - ${escapeHtml(item.province)}، ${escapeHtml(item.city)}${item.isDefault?' (پیش‌فرض)':''}</option>`).join('');
    const preferred=state.checkoutAddresses.find(item=>item.isDefault)||state.checkoutAddresses[0];
    select.value=preferred.id;
    select.disabled=false;
    renderCheckoutAddressDetails();
  }catch(error){
    select.innerHTML='<option value="">خطا در دریافت نشانی‌ها</option>';
    detail.textContent=error.message||'دریافت نشانی‌ها انجام نشد.';
  }
}
$('#checkoutAddress').addEventListener('change',renderCheckoutAddressDetails);
$('#manageCheckoutAddresses').addEventListener('click',async()=>{
  const auth=window.RadinCustomerAuth;
  if (!auth?.getToken()) {
    checkoutOpenAddressesAfterAuth = true;
    await auth?.openAccount();
    return;
  }
  await auth.openAccount();
  $('#accountAddresses')?.click();
});

document.addEventListener('click',e=>{const add=e.target.closest('[data-add]');if(add)addToCart(add.dataset.add);const inc=e.target.closest('[data-inc]');if(inc){const x=state.cart.find(i=>i.id===inc.dataset.inc);if(x&&x.qty<getCartStock(x.id))x.qty++;saveCart();}const dec=e.target.closest('[data-dec]');if(dec){const x=state.cart.find(i=>i.id===dec.dataset.dec);if(x)x.qty--;state.cart=state.cart.filter(i=>i.qty>0);saveCart();}const remove=e.target.closest('[data-remove]');if(remove){state.cart=state.cart.filter(i=>i.id!==remove.dataset.remove);saveCart();}});
$('#search').addEventListener('input',renderProducts);

const voiceSearchButton=$('#voiceSearch');
if(voiceSearchButton){
 voiceSearchButton.addEventListener('click',()=>{
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){
   setMessage('مرورگر شما جست‌وجوی صوتی را پشتیبانی نمی‌کند.');
   return;
  }
  const recognition=new SpeechRecognition();
  recognition.lang='fa-IR';
  recognition.interimResults=false;
  recognition.maxAlternatives=1;
  voiceSearchButton.textContent='در حال شنیدن...';
  recognition.onresult=event=>{
   $('#search').value=event.results[0][0].transcript;
   renderProducts();
  };
  recognition.onerror=()=>{
   setMessage('تشخیص صدا انجام نشد؛ اجازه دسترسی میکروفون را بررسی کنید.');
  };
  recognition.onend=()=>{
   voiceSearchButton.textContent='🎙️';
  };
  try{recognition.start();}
  catch(error){voiceSearchButton.textContent='🎙️';}
 });
}

$('#categoryFilter').addEventListener('change',e=>openCategory(e.target.value));
$('#categoryTiles').addEventListener('click',e=>{const t=e.target.closest('[data-category-open]');if(t)openCategory(t.dataset.categoryOpen);});
$('#categoryBreadcrumb').addEventListener('click',e=>{if(e.target.closest('[data-category-root]'))openCategory(null);const p=e.target.closest('[data-category-path]');if(p)openCategory(p.dataset.categoryPath);});
$('#categoryBack').addEventListener('click',()=>{const c=getCategory(state.categoryViewId);openCategory(c?.parentId||null);});
$('#cartOpen').onclick=()=>{openCart(true);loadCheckoutAddresses();};$('#cartClose').onclick=$('#overlay').onclick=()=>openCart(false);


let checkoutWaitingForAuth = false;
let checkoutOpenAddressesAfterAuth = false;

window.addEventListener('radin:customer-authenticated', async () => {
 await loadData();
 const resumeCheckout = checkoutWaitingForAuth;
 const openAddresses = checkoutOpenAddressesAfterAuth;
 if (!resumeCheckout && !openAddresses) return;

 checkoutWaitingForAuth = false;
 checkoutOpenAddressesAfterAuth = false;

 if (resumeCheckout) {
   window.RadinCustomerAuth?.closeAccount();
   openCart(true);
   await loadCheckoutAddresses();
   $('#checkoutMessage').textContent = 'ورود موفق بود؛ اکنون می‌توانی سفارش را ثبت کنی.';
 }

 if (openAddresses) {
   $('#accountAddresses')?.click();
 }
});

window.addEventListener('radin:customer-logged-out', () => {
 state.pricingType='RETAIL';
 loadData();
  state.checkoutAddresses = [];
  const select = $('#checkoutAddress');
  select.innerHTML = '<option value="">ابتدا وارد حساب کاربری شو</option>';
  select.value = '';
  select.disabled = true;
  $('#checkoutAddressDetails').textContent = 'برای انتخاب نشانی ابتدا وارد حساب کاربری شو.';
});

window.addEventListener('radin:customer-addresses-updated', () => {
  if (window.RadinCustomerAuth?.getToken()) loadCheckoutAddresses();
});

$('#checkoutForm').addEventListener('submit', async e => {
 e.preventDefault();
 const message=$('#checkoutMessage');
 if(!state.cart.length){message.textContent='سبد خرید خالی است.';return;}
 if(!apiBase){message.textContent='ثبت سفارش هنوز فعال نیست؛ نشانی API فروشگاه تنظیم نشده است.';return;}
 const auth=window.RadinCustomerAuth;
 const token=auth?.getToken();
 if(!token){
  checkoutWaitingForAuth = true;
  message.textContent='برای ثبت سفارش ابتدا وارد حساب کاربری رادین شو.';
  auth?.openAccount();
  return;
 }
 const addressId=$('#checkoutAddress').value;
 const selectedAddress=state.checkoutAddresses.find(item=>item.id===addressId);
 if(!selectedAddress){
  message.textContent='ابتدا یک نشانی معتبر انتخاب کن یا از بخش مدیریت نشانی‌ها، نشانی جدیدی اضافه کن.';
  return;
 }
 const form=new FormData(e.currentTarget);
 const payload={
  addressId,
  notes:String(form.get('notes')||'').trim()||null,
  items:state.cart.map(x=>({variantId:x.id,quantity:x.qty}))
 };
 const button=$('#submitOrder');button.disabled=true;button.textContent='در حال ثبت سفارش…';message.textContent='';
 try{
  const checkoutFingerprint=JSON.stringify({
   addressId,
   notes:payload.notes,
   items:[...payload.items].sort((x,y)=>x.variantId.localeCompare(y.variantId))
  });
  const storageKey='radin-checkout-idempotency';
  let savedAttempt=null;
  try{savedAttempt=JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch{}
  let idempotencyKey=savedAttempt?.fingerprint===checkoutFingerprint?savedAttempt.key:null;
  if(!idempotencyKey){
   idempotencyKey=globalThis.crypto?.randomUUID?.()||('rd-'+Date.now()+'-'+Math.random().toString(36).slice(2));
   sessionStorage.setItem(storageKey,JSON.stringify({fingerprint:checkoutFingerprint,key:idempotencyKey}));
  }
  const response=await fetch(apiBase+'/public/orders',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${token}`,'Idempotency-Key':idempotencyKey},body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok){
  if(response.status===401){
   checkoutWaitingForAuth = true;
   localStorage.removeItem('radin-customer-token');
   window.dispatchEvent(new Event('radin:customer-logged-out'));
   message.textContent='نشست حساب کاربری معتبر نیست؛ دوباره وارد شو.';
   auth?.openAccount();
   return;
  }
  throw new Error(result.message||'ثبت سفارش انجام نشد.');
 }
  state.cart=[];saveCart();sessionStorage.removeItem('radin-checkout-idempotency');e.currentTarget.reset();
  message.textContent=`${result.message||'سفارش ثبت شد.'} شماره سفارش: ${result.orderNumber}. ${result.shippingMessage||''}`;
  message.classList.add('success');
 }catch(error){message.textContent=error.message||'ارتباط با سرور برقرار نشد.';message.classList.remove('success');}
 finally{button.disabled=false;button.textContent='ثبت درخواست سفارش';}
});

let installPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#installBtn').classList.remove('hidden');});$('#installBtn').onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('#installBtn').classList.add('hidden');};
if('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
updateCartBadge();renderCart();loadData();

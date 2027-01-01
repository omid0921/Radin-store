const $ = s => document.querySelector(s);
const money = value => window.RadinLocale.formatMoney(value);
function readStoredCart(){
 try{
  const saved=JSON.parse(localStorage.getItem('radin-cart')||'[]');
  if(!Array.isArray(saved))return [];
  const valid=saved.filter(item=>{
   if(!item||typeof item!=='object'||typeof item.id!=='string'||!item.id)return false;
   const quantity=Number(item.qty);
   if(!Number.isSafeInteger(quantity)||quantity<1)return false;
   if(item.type==='custom'){
    return Array.isArray(item.items)&&item.items.every(row=>row&&typeof row.variantId==='string'&&Number.isSafeInteger(Number(row.quantity))&&Number(row.quantity)>0);
   }
   return true;
  });
  if(valid.length!==saved.length){
   try{localStorage.setItem('radin-cart',JSON.stringify(valid));}catch{}
  }
  return valid;
 }catch{
  try{localStorage.removeItem('radin-cart');}catch{}
  return [];
 }
}
const state = { products: [], categories: [], comboBaskets: [], comboBasketFolders: [], productReactionCounts: {}, productMyVotes: {}, customBasketSettings: { enabled: true }, customBasketSelections: [], cart: readStoredCart(), categoryViewId: null, checkoutAddresses: [], storeCreditBalance: 0n, referralCreditBalance: 0n, wholesalePermissions: { cashWholesale: false, creditWholesale: false }, selectedPaymentMethod: 'STANDARD', chequeMonths: 1 };
const apiBase = (window.RADIN_CONFIG?.API_BASE_URL || '').replace(/\/$/, '');
let customBasketPreviewSequence=0;
let customBasketPreviewTimer=null;
function setMessage(text, show=true){ $('#message').textContent=text; $('#message').classList.toggle('hidden',!show); }
function updateCartBadge(){ $('#cartCount').textContent=moneyCount(state.cart.reduce((n,x)=>n+(x.type==='custom'?(x.items||[]).reduce((a,i)=>a+i.quantity,0):x.qty),0)); }
function moneyCount(n){return window.RadinLocale.formatNumber(n)}
function saveCart(){localStorage.setItem('radin-cart',JSON.stringify(state.cart));updateCartBadge();renderCart();renderStoreCreditPreview();}
async function fetchApiGet(url,options={}){
 let lastError;
 for(let attempt=0;attempt<4;attempt++){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),25000);
  try{
   const response=await fetch(url,{...options,signal:controller.signal,cache:"no-store"});
   if(response.status===502||response.status===503||response.status===504){
    if(attempt<3){lastError=new Error("سرور در حال آماده‌سازی است.");}
    else return response;
   }else return response;
  }catch(error){
   lastError=error;
   if(attempt===3){
    if(error.name==="AbortError")throw new Error("پاسخ سرور هنوز آماده نیست؛ چند لحظه صبر کنید و دوباره تلاش کنید.");
    throw error;
   }
  }finally{clearTimeout(timeout);}
  await new Promise(resolve=>setTimeout(resolve,[2000,4000,8000][attempt]));
 }
 throw lastError||new Error("ارتباط با سرور برقرار نشد.");
}

async function loadData(){
 const cacheKey='radin-public-catalog-v1';

 function showCatalog(categories,products,comboBaskets=[],comboBasketFolders=[]){
  state.categories=categories;
  state.products=products;
  state.comboBaskets=Array.isArray(comboBaskets)?comboBaskets:[];
  state.comboBasketFolders=Array.isArray(comboBasketFolders)?comboBasketFolders:[];
  $('#categoryFilter').innerHTML='<option value="">همه دسته‌ها</option>'+
   categories.map(x=>`<option value="${escapeHtml(x.id)}">${escapeHtml(x.name)}</option>`).join('');
  renderCategories();
  renderProducts();
  renderComboBaskets();
  renderCustomBasketBuilder();
  renderCart();
 }

 function savePublicCatalog(categories,products,comboBaskets=[],comboBasketFolders=[]){
  try{
   localStorage.setItem(cacheKey,JSON.stringify({
    version:3,savedAt:Date.now(),categories,products,comboBaskets,comboBasketFolders
   }));
  }catch(e){console.warn('ذخیره ویترین آفلاین انجام نشد:',e);}
 }

 function restorePublicCatalog(){
  try{
   const saved=JSON.parse(localStorage.getItem(cacheKey)||'null');
   if(![1,2,3].includes(saved?.version)||!Array.isArray(saved.categories)||!Array.isArray(saved.products))return false;
   state.pricingType='RETAIL';
   state.wholesalePermissions={cashWholesale:false,creditWholesale:false};
   state.selectedPaymentMethod='STANDARD';
   state.customBasketSettings={enabled:true};
   showCatalog(saved.categories,saved.products,Array.isArray(saved.comboBaskets)?saved.comboBaskets:[],Array.isArray(saved.comboBasketFolders)?saved.comboBasketFolders:[]);
   const date=saved.savedAt?window.RadinLocale.formatDateTime(saved.savedAt):'نامشخص';
   $('#apiStatus').textContent='نمایش نسخه ذخیره‌شده؛ آفلاین';
   $('#apiStatus').className='status offline';
   setMessage('نسخه ذخیره‌شده عمومی ویترین ('+date+') نمایش داده می‌شود. قیمت‌ها و موجودی ممکن است تغییر کرده باشند؛ قیمت عمده یا شخصی در حالت آفلاین نمایش داده نمی‌شود و ثبت سفارش به اتصال سرور نیاز دارد.');
   return true;
  }catch(e){return false;}
 }

 try{
  if(!apiBase)throw new Error('API_NOT_CONFIGURED');
  const token=window.RadinCustomerAuth?.getToken();
  const headers=token?{Authorization:'Bearer '+token}:{};

  const [categoryResponse,publicResponse,comboResponse,customerResponse,customBasketResponse,comboFolderResponse]=await Promise.all([
   fetchApiGet(apiBase+'/public/categories'),
   fetchApiGet(apiBase+'/public/products'),
   fetchApiGet(apiBase+'/public/combo-baskets').catch(()=>null),
   token?fetchApiGet(apiBase+'/customer/products',{headers}).catch(()=>null):Promise.resolve(null),
   fetchApiGet(apiBase+'/public/custom-basket-settings').catch(()=>null),
   fetchApiGet(apiBase+'/public/combo-basket-folders').catch(()=>null)
  ]);
  state.customBasketSettings=customBasketResponse?.ok?await customBasketResponse.json():{enabled:true};

  if(!categoryResponse?.ok||!publicResponse?.ok)throw new Error('دریافت ویترین عمومی ناموفق بود');
  const categories=await categoryResponse.json();
  const publicProducts=await publicResponse.json();
  const publicComboBaskets=comboResponse?.ok?await comboResponse.json():[];
  const comboBasketFolders=comboFolderResponse?.ok?await comboFolderResponse.json():[];
  let comboBaskets=publicComboBaskets;
  if(token){
   const customerComboResponse=await fetchApiGet(apiBase+'/customer/combo-baskets',{headers}).catch(()=>null);
   if(customerComboResponse?.ok){const customerCombos=await customerComboResponse.json();if(Array.isArray(customerCombos.baskets)){comboBaskets=customerCombos.baskets;}}
  }
  if(!Array.isArray(categories)||!Array.isArray(publicProducts)||!Array.isArray(comboBaskets))throw new Error('ساختار ویترین معتبر نیست');

  savePublicCatalog(categories,publicProducts,publicComboBaskets,comboBasketFolders);

  let products=publicProducts;
  state.pricingType='RETAIL';
  configureWholesalePayment({},'RETAIL');
  if(token&&customerResponse?.ok){
   const data=await customerResponse.json();
   if(Array.isArray(data.products)){
    products=data.products;
    configureWholesalePayment(data.permissions||{},data.pricingType||'RETAIL');
   }
  }

  showCatalog(categories,products,comboBaskets,comboBasketFolders);
  loadProductReactionData();
  $('#apiStatus').textContent='اتصال به فروشگاه برقرار است';
  $('#apiStatus').className='status ok';
  setMessage(products.length?'':'هنوز محصول فعالی در فروشگاه ثبت نشده است.',!products.length);
 }catch(e){
  console.warn('بارگذاری آنلاین ویترین ناموفق بود:',e);
  if(!restorePublicCatalog()){
   $('#apiStatus').textContent='اتصال برقرار نشد';
   $('#apiStatus').className='status bad';
   setMessage('اتصال به سرور برقرار نیست و هنوز نسخه ذخیره‌شده‌ای از ویترین در این دستگاه وجود ندارد.');
  }
 }
}
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function getCategory(id){
 if(id===null||id===undefined||id==='')return null;
 const target=String(id);
 return state.categories.find(x=>String(x.id)===target)||null;
}
function getChildren(id){
 const parent=id===null||id===undefined||id===''?null:String(id);
 return state.categories.filter(x=>{
  const candidate=x.parentId===null||x.parentId===undefined||x.parentId===''?null:String(x.parentId);
  return candidate===parent;
 });
}
function getCategoryBranchIds(id){
 const ids=new Set();
 if(id===null||id===undefined||id==='')return ids;
 function visit(parent){
  state.categories.filter(x=>String(x.parentId??'')===parent).forEach(x=>{
   const child=String(x.id);
   if(!ids.has(child)){ids.add(child);visit(child);}
  });
 }
 const root=String(id);
 ids.add(root);visit(root);return ids;
}
function categoryIcon(name=''){
 const svg=body=>'<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+body+'</svg>';
 if(/موبایل|گوشی|تلفن/.test(name))return svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.4"/><path d="M10 5h4M10.5 18.5h3"/>');
 if(/کامپیوتر|رایانه|قطعات|سخت افزار/.test(name))return svg('<rect x="3" y="3.5" width="18" height="13" rx="1.8"/><path d="M8 21h8M12 16.5V21M8 8h8"/>');
 if(/کنسول|گیم|بازی|پلی.?استیشن|ایکس.?باکس/.test(name))return svg('<path d="M7.2 8h9.6c2.1 0 3.2 1.2 3.7 3.2l1 4.1c.5 2-1.6 3.5-3.1 2.2l-2.6-2.2H8.2l-2.6 2.2c-1.5 1.3-3.6-.2-3.1-2.2l1-4.1C4 9.2 5.1 8 7.2 8Z"/><path d="M8 10.5v4M6 12.5h4M16.5 11.5h.01M18.5 14h.01"/>');
 if(/شبکه|مودم|روتر/.test(name))return svg('<path d="M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M10 16a3 3 0 0 1 4 0"/><circle cx="12" cy="19.5" r="1"/>');
 if(/دوربین|نظارتی|امنیتی/.test(name))return svg('<path d="M3 8h4l1.5-2h7L17 8h4v11H3z"/><circle cx="12" cy="13.5" r="3.5"/>');
 if(/لپ.?تاپ/.test(name))return svg('<rect x="5" y="3" width="14" height="13" rx="1.5"/><path d="M2.5 19h19l-1.5 2h-16z"/>');
 if(/کابل/.test(name))return svg('<path d="M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>');
 if(/شارژر|برق|باتری/.test(name))return svg('<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 2v3M15 2v3M13 8l-3 5h3l-2 4"/>');
 if(/صدا|هدفون|هندزفری|اسپیکر/.test(name))return svg('<path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/><path d="M17 19a5 5 0 0 1-5 3h-1"/>');
 return svg('<path d="M3 8h18l-1.5 13h-15zM2 8l2-5h16l2 5M9 8V6h6v2"/>');
}
function categoryPhoto(name=''){
 const value=String(name).toLocaleLowerCase('fa')
  .replace(/[يى]/g,'ی').replace(/ك/g,'ک')
  .replace(/[\u200c\u200f\u200e]/g,' ')
  .replace(/\s+/g,' ').trim();
 // Curated real photographs for the main catalog families. These rules run first so
 // a failed generic fallback can never make every root category look identical.
 const categoryHeroPhotos=[
  [/^تجهیزات نظارتی و دوربین مداربسته$/,'https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=1000&q=88'],
  [/^قطعات و سخت افزار کامپیوتر$/,'https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=1000&q=88'],
  [/^لوازم جانبی موبایل$/,'https://images.unsplash.com/photo-1605236453806-6ff36851218e?auto=format&fit=crop&w=1000&q=88'],
  [/^لوازم جانبی کامپیوتر$/,'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=1000&q=88'],
  [/^لوازم جانبی کنسول بازی$/,'https://images.unsplash.com/photo-1592840496694-26d035b52b48?auto=format&fit=crop&w=1000&q=88'],
  [/^لپ تاپ و لوازم جانبی$/,'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1000&q=88'],
  [/^کنسول بازی$/,'https://images.unsplash.com/photo-1606144042614-b2417e99c4e3?auto=format&fit=crop&w=1000&q=88'],
  [/^تجهیزات شبکه$/,'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1000&q=88'],
  [/^تجهیزات دزدگیر و اعلام سرقت$/,'https://images.pexels.com/photos/9709852/pexels-photo-9709852.jpeg?auto=compress&cs=tinysrgb&w=900'],
  [/^تجهیزات تولید محتوا و استریم$/,'https://images.pexels.com/photos/17330220/pexels-photo-17330220.jpeg?auto=compress&cs=tinysrgb&w=900'],
  [/^تجهیزات شبکه، نظارتی و تولید محتوا$/,'https://images.pexels.com/photos/5050305/pexels-photo-5050305.jpeg?auto=compress&cs=tinysrgb&w=900']
 ];
 const categoryHeroMatch=categoryHeroPhotos.find(([pattern])=>pattern.test(value));
 if(categoryHeroMatch)return categoryHeroMatch[1];
 // Dedicated product photographs for all 19 CCTV subcategories.
 // Keep these exact-name matches ahead of broader category fallbacks.
 const cctvPhotos=[
  [/^تجهیزات ups و برق اضطراری دوربین مدار\s*بسته$/,'https://cdn.dedeman.ro/media/catalog/product/1/0/1094080_1.jpg'],
  [/^تجهیزات انتقال تصویر دوربین مدار\s*بسته$/,'https://images.nexusapp.co/assets/91/70/92/9799834.jpg'],
  [/^تجهیزات بی سیم انتقال تصویر دوربین مدار\s*بسته$/,'https://ueevii.com/cdn/shop/files/453_94447462-87a3-4969-ad9e-b3139b9c255f.jpg?v=1748311440'],
  [/^تجهیزات کنترل دسترسی و ورود و خروج$/,'https://www.montersi.pl/118206-medium_default/ds-k1t502-terminal-kontroli-dostepu-.jpg'],
  [/^تستر و ابزار تست دوربین مدار\s*بسته$/,'https://imgaz.staticbg.com/thumb/large/oaupload/banggood/images/AC/0A/e67d8d2b-e79b-49a5-8751-9126dbbdaed2.jpg.webp'],
  [/^جعبه تقسیم و باکس اتصالات دوربین مدار\s*بسته$/,'https://oossxx.com/cdn/shop/files/3_7441f905-2e14-4ea8-ac16-717c00d596d2.jpg?v=1723094352'],
  [/^دستگاه ضبط \( ?dvr\)$/,'https://www.sannce.de/cdn/shop/files/DN81BRV2.1.jpg?v=1722493321'],
  [/^دستگاه ضبط \( ?nvr\)$/,'https://assets.umart.com.au/newsite/images/202309/source_img/Network-Video-Recorders-TP-Link-VIGI-NVR1008H-8P-8-Channel-PoE-Network-Video-Recorder-3.webp'],
  [/^دوربین مدار\s*بسته$/,'https://images.unsplash.com/photo-1715869618915-a7bf6608d4c3?auto=format&fit=crop&w=720&q=84'],
  [/^رک و تجهیزات نصب سیستم دوربین مدار\s*بسته$/,'https://down-ph.img.susercontent.com/file/ph-11134207-7r991-lxl5pl4gp1epda'],
  [/^سو(?:ییچ|ئیچ) poe دوربین مدار\s*بسته$/,'https://toko.nale.co.id/wp-content/uploads/2024/09/DS-3E1510P-EI-M.jpg'],
  [/^مانیتور و نمایشگر سیستم دوربین مدار\s*بسته$/,'https://cpcireland.farnell.com/productimages/large/en_GB/SR11448-40.jpg'],
  [/^منبع تغذیه دوربین مدار\s*بسته$/,'https://tritekexpress.com/cdn/shop/products/DB-12VDC-9-10A__55580.1562949974.1280.1280.jpg?v=1705604965'],
  [/^میکروفون و تجهیزات ضبط صدای دوربین مدار\s*بسته$/,'https://image.made-in-china.com/202f0j00dDWUFJYElNqv/Wdm-Specialize-Ultraclear-Original-Sound-Low-Noise-Processing-CCTV-Monitor-Sound-Pickup.webp'],
  [/^هارد مخصوص دوربین مدار\s*بسته$/,'https://cdn11.bigcommerce.com/s-zbabt7ht4y/images/stencil/590x590/products/54425/85544/WD101PURZ__72987.1705581085.jpg?c=2'],
  [/^پایه و براکت نصب دوربین مدار\s*بسته$/,'https://m.media-amazon.com/images/I/21-amotRnbS._AC_US1000_.jpg'],
  [/^کابل و اتصالات$/,'https://www.kenable.co.uk/media/catalog/product/9/7/97680_3471.jpg'],
  [/^کاور و محفظه محافظ دوربین مدار\s*بسته$/,'https://down-id.img.susercontent.com/file/sg-11134201-7repe-m2nes7sbdn9ice'],
  [/^کیبورد و ماوس مخصوص دستگاه dvr و nvr$/,'https://cdn11.bigcommerce.com/s-xzfjt4oy/images/stencil/1280x1280/products/13541/113574/HardwarePartImage__70438.1726156390.jpg?c=2']
 ];
 const matched=cctvPhotos.find(([pattern])=>pattern.test(value));
 if(matched)return matched[1];
 // Dedicated, distinct photos for the 12 existing mobile-accessory subcategories.
 const mobileAccessoryPhotos=[
  [/^اسپیکر$/,'https://i5.walmartimages.com/seo/onn-Small-Rugged-Portable-Bluetooth-Speaker-Cobalt_f55b0ff2-d83c-476d-8453-a74c765e896d.c37e2fcb86648bc4c4e4dedd814e94a4.jpeg'],
  [/^اکسسوری و لوازم تزئینی$/,'https://stat.ameba.jp/user_images/20260408/12/rakutensale-12/ba/b7/p/o0620041315769193498.png'],
  [/^ایرپاد و هندزفری گردنی$/,'https://m.media-amazon.com/images/I/51whrVXqGIL.jpg'],
  [/^سایر لوازم جانبی$/,'https://www.5core.com/cdn/shop/collections/Mobile_Accessories_20_items.jpg?v=1766432346'],
  [/^شارژر و (?:اداپتور|آداپتور)$/,'https://www.avetic.fr/5731-large_default/59122-chargeur-rapide-usb-c-20w-blanc-puce-ic.jpg'],
  [/^فلش و مموری$/,'https://cdn.asi.do/9x1z0zhvytucn3w6u38h4n7fmj81'],
  [/^قاب و گلس$/,'https://image.qwenlm.ai/public_source/30d0b7c6-2f2a-4fff-95df-55ef01b2df97/12aab5e32-1b6d-4cd7-a68c-c9ef5948a8e3.png'],
  [/^هدفون و هدست گیمینگ$/,'https://redragonjordan.com/cdn/shop/files/4_3d1d1040-fd39-45ed-8558-d7aae910f484.png?v=1726934516&width=600'],
  [/^هندزفری سیم دار$/,'https://www.ijoyroom.com/cdn/shop/files/sku1_1f0b2e06-f2c5-44af-a089-3af04d3feb95_1800x1800.jpg?v=1683539813'],
  [/^هولدر$/,'https://down-br.img.susercontent.com/file/sg-11134201-8261e-mli2x0pkjxfpc0'],
  [/^پاور\s*بانک$/,'https://www.giftexpress.ro/md/prod/baterie-externa-10000mah-1-15123-1824057099.jpg'],
  [/^کابل$/,'https://cdn.idealo.com/folder/Product/205222/1/205222179/s1_produktbild_max/xiaomi-bhr4422gl-mi-usb-a-to-usb-c-1m-white.jpg']
 ];
 const mobileAccessoryMatch=mobileAccessoryPhotos.find(([pattern])=>pattern.test(value));
 if(mobileAccessoryMatch)return mobileAccessoryMatch[1];
 // Bright, dedicated photographs for the computer-hardware subcategories.
 // Exact category-name matches prevent every PC subcategory from sharing one generic image.
 const pcHardwarePhotos=[
  [/^حافظه ssd$/,'https://cdn.mwave.com.au/images/400/kingston_nv3_1tb_pcie_40_nvme_m2_2280_ssd_snv3s1000g_ac78131_38016.jpg'],
  [/^خنک کننده پردازنده(?: \(cpu cooler\)| cpu cooler| cpu)?$/,'https://files.pccasegear.com/images/1588893739-BK006-thb.jpg'],
  [/^درایو نوری(?: کامپیوتر| dvd writer)?$/,'https://images.tcdn.com.br/img/img_prod/833676/gravador_dvd_z_907_1_249e57b1f0fb9a875ef5db941c47af1a.jpg'],
  [/^رم کامپیوتر$/,'https://dcdn-us.mitiendanube.com/stores/002/134/471/products/memoria-ram-ddr4-8gb-3200mhz-kingston-sin-disipador-kvr32n22s8l-8-foto-2-951353e0fcf9af236b17043978979132-1024-1024.webp'],
  [/^سایر قطعات سخت افزاری$/,'https://cdn.mujnody.cz/user/ilevne-cz/category/268eActKCT1763810746.png'],
  [/^مادرب(?:رد|ورد)$/,'https://njcomputerstt.com/cdn/shop/collections/360x360-pc-parts.png?v=1776197376'],
  [/^منبع تغذیه(?: کامپیوتر)?$/,'https://market-odessa.com.ua/upload/iblock/517/kein5kg0jtlhoquradw4ocq5dwhrbtff/2611_1.png'],
  [/^هارد hdd$/,'https://ueeshop.ly200-cdn.com/u_file/UPAT/UPAT228/2508/photo/1a3a0d00e8.png'],
  [/^پردازنده cpu$/,'https://images.harlander.com/upload/noname/marken_pc_cpu/1000x1000_1.jpg'],
  [/^کارت شبکه$/,'https://www.cablexa.com/image/cache/catalog/NA/NIC-9202CT-800x800.jpg'],
  [/^کارت صدا$/,'https://cdn.store-factory.com/www.kalea-informatique.com/content/product_11944379hd.jpg?v=1771606071'],
  [/^کارت کپچر(?: کامپیوتر| capture card)?$/,'https://i5.walmartimages.com/asr/ae6af2e5-d5cc-4743-975c-35af8c5d33c0.2d12f1eb07be5dadf1b5aa7ae9a03164.jpeg?odnBg=FFFFFF&odnHeight=768&odnWidth=768'],
  [/^کارت گرافیک$/,'https://njcomputerstt.com/cdn/shop/collections/360x360-pc-parts.png?v=1776197376'],
  [/^کیس کامپیوتر$/,'https://pcbox.vtexassets.com/arquivos/ids/1021983/FD-CA-CORE-1100-BL_IMG_DEF.jpg?v=638485018092500000']
 ];
 const pcHardwareMatch=pcHardwarePhotos.find(([pattern])=>pattern.test(value));
 if(pcHardwareMatch)return pcHardwareMatch[1];
 // Dedicated, distinct photographs for the computer-accessory subcategories.
 const pcAccessoryPhotos=[
  [/^اسپیکر کامپیوتر$/,'https://www.tecnologiamayorista.com/cdn/shop/collections/Parlantes_PC.png?v=1779385209&width=1080'],
  [/^باتری و شارژر باتری$/,'https://www.gmcellgroup.com/uploads/643065112.jpg'],
  [/^تبدیل ها و مبدل ها$/,'https://c1.neweggimages.com/productimage/nb640/V462D2403040V3SPV58.jpg'],
  [/^تجهیزات بلوتوث و وای فای$/,'https://shop.r10s.jp/pcastore/cabinet/usb/10003579_01.jpg'],
  [/^سایر لوازم جانبی کامپیوتر$/,'https://techstreetcol.com/cdn/shop/collections/modern-tech-peripherals-collection-banner-mechanical-keyboard-with-rgb-lighting-wireless-mouse-usb-drives-webcam-laptop-stand-clean-minimalist-desk-setup-professional-photography-whit_1200x1200.png?v=1756602198'],
  [/^فن و خنک کننده$/,'https://i5-mx.walmartimages.com/mg/gm/3pp/asr/e1f8d9ed-df17-4258-b555-13b1be668daa.960716c29ee3f06b93171fe82fac00d7.jpeg?odnBg=ffffff&odnHeight=2000&odnWidth=2000'],
  [/^لوازم جانبی کیس$/,'https://www.overclockers.ua/case/vinga-black-widow/04-vinga-black-widow.jpg'],
  [/^ماوس$/,'https://www.logitech.com/content/dam/logitech/en/products/mice/m280/2024-update/gallery/m280-wireless-mouse-top-view-black-gallery-01.png'],
  [/^هاب usb$/,'https://www.aok-top.com/data/watermark/20220919/63281f583988c.jpg'],
  [/^پاور$/,'https://www.fsplifestyle.com/upload/Hydro_GT_Pro/s05_psu.png'],
  [/^کابل ها$/,'https://omax.ro/cdn/shop/collections/cabluri_video.webp?v=1778506915&width=2048'],
  [/^کارت خوان$/,'https://de.uniaccessories.com/cdn/shop/products/pixel-or-usb-a-to-sdmicrosd-card-reader-or-uhs-i-or-uni-1_57323a76-5bc2-4908-b175-96f9aacd66c6_1024x1024.jpg?v=1664272589'],
  [/^کول پد$/,'https://www.uniqkart.in/cdn/shop/products/610900116A-1.jpg?v=1695701821&width=1445'],
  [/^کیبورد$/,'https://gladstonehifi.com/cdn/shop/files/laser-5-in-1-wireless-keyboard-mouse-headset-webcam-combo-2567-1100x1100.jpg?v=1707181735']
 ];
 const pcAccessoryMatch=pcAccessoryPhotos.find(([pattern])=>pattern.test(value));
 if(pcAccessoryMatch)return pcAccessoryMatch[1];
 // Dedicated, distinct photographs for laptop and laptop-accessory subcategories.
 const laptopAccessoryPhotos=[
  [/^آداپتور و تبدیل های لپ تاپ$/,'https://3mk.global/pub/media/description/upload/img-products/ergonode/hardy%C2%AE-laptop-power-adapter-65w-3-2-m-black-ecom.jpg'],
  [/^باتری لپ تاپ$/,'https://cdn.subtel.it/913056-cellonic-al10a31-batteria-packard-bell-dot-se-it-1.jpg?class=pdpmain'],
  [/^داک و هاب لپ تاپ$/,'https://ikrorwxhnoknjn5p-static.micyjz.com/cloud/lpBplKkrjlSRilrkirnrjl/1.jpg'],
  [/^رم لپ تاپ \(laptop ram\)$/,'https://uquid.net/01/kf/H460b4cf46bae45e8ae19ee20b0a063696/DDR4-4GB-8GB-16GB-32GB-RAM-2133MHZ-2400MHZ-2666MHz-for-NOTEBOOK-PC4-17000S-PC4-25600S-SO.jpg'],
  [/^سایر لوازم جانبی لپ تاپ$/,'https://techstreetcol.com/cdn/shop/collections/modern-tech-peripherals-collection-banner-mechanical-keyboard-with-rgb-lighting-wireless-mouse-usb-drives-webcam-laptop-stand-clean-minimalist-desk-setup-professional-photography-whit_1200x1200.png?v=1756602198'],
  [/^شارژر لپ تاپ$/,'https://aluratek.com/cdn/shop/files/aluratek-universal-65W-power-adapter-Main-min.jpg?v=1755292341&width=1200'],
  [/^صفحه نمایش و lcd لپ تاپ$/,'https://down-my.img.susercontent.com/file/646409ead3953670bd0c7cfda7e7e689'],
  [/^فن و سیستم خنک کننده لپ تاپ$/,'https://laptophaidang.com/pic/news/images/thay-quat-tan-nhiet-laptop%281%29.jpg'],
  [/^قطعات و لوازم تعمیراتی لپ تاپ$/,'https://kesscomputers.com/cdn/shop/files/HTB1ll8BnRUSMeJjy1zkq6yWmpXab_450x.jpg?v=1622590579'],
  [/^لپ تاپ$/,'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=85'],
  [/^محافظ صفحه و بدنه لپ تاپ$/,'https://img.alicdn.com/bao/uploaded/i2/2212295955652/O1CN01AjU8ql1rcfLW03y4t_%21%210-item_pic.jpg'],
  [/^هارد و حافظه ssd لپ تاپ$/,'https://img.overclockers.co.uk/images/STO-CRU-03048/012a88a2d1d3d852db42b668d95b3dd7.jpg'],
  [/^پایه و استند لپ تاپ$/,'https://desky.com/cdn/shop/products/Desky-Height-Adjustable-Laptop-Riser-for-desk_be1ba1f6-7e61-46d9-9719-0e9ac51170e9_750x.jpg?v=1750824692'],
  [/^کول پد لپ تاپ$/,'https://sl-dev-s3.s3.amazonaws.com/product/seb8e1c706026416f985c4204e39f0194d-1762859155823.webp'],
  [/^کیبورد و تاچ پد لپ تاپ$/,'https://guide-images.cdn.ifixit.com/igi/IJaCF4gpqaVSQLKH.medium'],
  [/^کیف و کوله لپ تاپ$/,'https://media.brandinnovation.co.za/stores/feed-library/Amrod/BG-SC-360-B-GY-0/bg-sc-360-b-gy-03-no-logo_1024x1024.jpg?height=1026%3Fwidth%3D1000&height=800&width=1026']
 ];
 const laptopAccessoryMatch=laptopAccessoryPhotos.find(([pattern])=>pattern.test(value));
 if(laptopAccessoryMatch)return laptopAccessoryMatch[1];
 // Dedicated photographs for console and gaming accessories.
 const consoleAccessoryPhotos=[
  [/^باتری و باتری شارژی دسته بازی$/,'https://atzeste.com/cdn/shop/files/9_f81b35f1-bec6-4330-8d5c-a959bb5f618a.jpg?v=1756971906&width=1946'],
  [/^برچسب و اسکین کنسول$/,'https://i5.walmartimages.com/asr/ad48f57b-366f-47e2-8846-57de69e582a1.8c1add74ab817e85a351fea81d6ac9da.jpeg?odnBg=FFFFFF&odnHeight=612&odnWidth=612'],
  [/^دسته بازی$/,'https://store.sony.com.sg/cdn/shop/products/Dualsense5ControllerMain_7ae1a872-b217-4cda-911e-634a7a439ad4_grande.png?v=1754994577'],
  [/^سایر لوازم جانبی کنسول$/,'https://resources.claroshop.com/medios-plazavip/mkt/641b36e91bbd4_asesoriosjpg.jpg'],
  [/^محافظ روکش دسته بازی$/,'https://i5.walmartimages.com/seo/PlayVital-Pure-Series-Dockable-Model-Anti-Slip-Silicone-Cover-Skin-ps5-Controller-Soft-Rubber-Grip-Case-ps5-Wireless-Controller-Fits-Charging-Station_d375535c-ca72-4a8b-866a-2541be0178f6.a2cd410a8533e3c9e10f72e6e4501247.jpeg?odnBg=FFFFFF&odnHeight=573&odnWidth=573'],
  [/^محافظ صفحه کنسول$/,'https://www.pbtech.com/pacific/imgprod/G/A/GAMLEN120663__1.jpg'],
  [/^هدست گیمینگ$/,'https://redragonjordan.com/cdn/shop/files/4_3d1d1040-fd39-45ed-8558-d7aae910f484.png?v=1726934516&width=600'],
  [/^پایه شارژر دسته$/,'https://i5.walmartimages.com/asr/382789e2-bf88-4e19-93b0-a40f89dd6903.81102b6ea9e67d61b8aa4149bf9aab3b.jpeg'],
  [/^پایه نگهدارنده کنسول$/,'https://cdn.shoepping.at/medias/sys_master/cloud-images-1710-21068400/h56/haa/15387872886814/600Wx600H-246423-3/sony-vertical-stand-fuer-playstation-5-vertikaler-standfuss-1702487778359-345.jpeg'],
  [/^کابل و شارژر کنسول$/,'https://a.allegroimg.com/original/11ab81/6023bfdf4263be4fa090a104bfe2/ZASILACZ-LADOWARKA-KABEL-USB-C-do-Konsoli-Nintedo-Switch-2-6A'],
  [/^کیف و کاور کنسول$/,'https://www.proshop.dk/Images/915x900/3114024_65ca904bb495.jpg']
 ];
 const consoleAccessoryMatch=consoleAccessoryPhotos.find(([pattern])=>pattern.test(value));
 if(consoleAccessoryMatch)return consoleAccessoryMatch[1];
 // Dedicated photographs for the five main console categories.
 const gameConsolePhotos=[
  [/^ایکس باکس$/,'https://i0.wp.com/gameshorizon.com/wp-content/uploads/2023/08/Xbox-through-the-ages-scaled.jpeg'],
  [/^سایر کنسول ها$/,'https://new-gameplus.com/cdn/shop/collections/5d5ab0e5-886f-4bd1-8d7a-954fc717e4f1.png?v=1779333355'],
  [/^نینتندو \(nintendo\)$/,'https://static3.nordic.pictures/4918713-thickbox_default/nintendo-switch-red-blue-splatoon-2.jpg'],
  [/^پلی استیشن \(playstation\)$/,'https://images.tcdn.com.br/img/img_prod/798481/console_sony_playstation_5_standard_409_4_17f1c9f366830ea0e9ca3ea1d08da9ca.jpg'],
  [/^کنسول(?: های)? بازی کلاسیک و چند ?کاره$/,'https://media.s-bol.com/m9J2mJowrkDn/wpRz3yr/1200x1153.jpg']
 ];
 const gameConsoleMatch=gameConsolePhotos.find(([pattern])=>pattern.test(value));
 if(gameConsoleMatch)return gameConsoleMatch[1];
 // Dedicated photographs for networking equipment and its seven subcategories.
 const networkAccessoryPhotos=[
  [/^اکسس پوینت$/,'https://www.kabeltechnika.pl/datcb/big/14131_3.jpg'],
  [/^تجهیزات فیبر نوری$/,'https://image.made-in-china.com/2f0j00sgtolruJhHcb/Fibre-FTTH-Terminal-Box-Fiber-Optic-Joint-Splice-Closure-Joint-Box-16core-IP68-Outdoor-Optical-Distribution-CTO-Nap-Box.jpg'],
  [/^تجهیزات پسیو شبکه$/,'https://media.startech.com/cms/products/gallery_large/c6panelutp241u.bom.jpg'],
  [/^تقویت کننده وای فای$/,'https://lecgriffith.com.au/cdn/shop/products/TPEXRE305.jpg?v=1584952741'],
  [/^روتر$/,'https://microelettronicasnc.it/cdn/shop/files/d551bf2f8c5b7d955b343eede61d1dae.jpg?v=1747233329&width=1946'],
  [/^سوئیچ شبکه \(network switch\)$/,'https://intellinetnetwork.eu/cdn/shop/files/24-port-gigabit-ethernet-switch-561273-1_eb11c32a-46a8-458a-a7d0-ad20893dae0d.jpg?v=1773188181&width=1206'],
  [/^کابل و سوکت شبکه$/,'https://assets.umart.com.au/newsite/images/202101/source_img/57830_G_1609932875445.webp']
 ];
 const networkAccessoryMatch=networkAccessoryPhotos.find(([pattern])=>pattern.test(value));
 if(networkAccessoryMatch)return networkAccessoryMatch[1];
 // Dedicated photographs for the fifteen security-alarm subcategories.
 const securityAlarmPhotos=[
  [/^آژیر و بلندگوی دزدگیر اماکن$/,'https://www.easyalarm.it/cdn/shop/files/StreetSirenAjaxSystemperEasyAlarmbianca.png?v=1739229975'],
  [/^باتری و منبع تغذیه دزدگیر اماکن$/,'https://www.nzteco.co.nz/wp-content/uploads/2024/09/PS90B_PSU_Open_2-1.jpg'],
  [/^تجهیزات اعلام حریق و هشدار صوتی و نوری$/,'https://www.hochikieurope.com/casestudies/HFP%20ESP%20Group.png'],
  [/^تجهیزات بی سیم و توسعه دهنده دزدگیر$/,'https://youget.pt/112326-large_default/signal-expander-ajax-rex-black-aj-rex-b.jpg'],
  [/^تجهیزات حفاظتی و جانبی دزدگیر اماکن$/,'https://www.emimikos.gr/images/D/ABI-WR433_L2.jpg'],
  [/^تجهیزات کنترل و مدیریت هوشمند دزدگیر$/,'https://www.expert4house.com/11297-large_default/tuya-smart-wifi-relay-module-4ch.jpg'],
  [/^تلفن کننده و ماژول سیم کارتی دزدگیر$/,'https://www.arelzaman.com/image/cache/catalog/AKSESUARLAR/gd-17-550x550.jpg'],
  [/^ریموت کنترل دزدگیر اماکن$/,'https://media3.pro34.fr/44920-ebay_large_default/telecommande-pb-403r-alarme-focus-meian-868-mhz-systeme-securite-connecte-6-fonctions-controle-piloter-canaux-domotique-detresse.jpg'],
  [/^سنسور دود و اعلام حریق$/,'https://img.archiexpo.fr/images_ae/photo-g/18-1521371.jpg'],
  [/^سنسور مگنتی درب و پنجره دزدگیر$/,'https://www.linkshop.gr/images/detailed/45/d254f100-16fc-4d36-bd61-2cb7d46b5a41.Gif'],
  [/^سنسور نشت گاز$/,'https://image.made-in-china.com/2f0j00msDhbVMzpAqN/24V-220V-LPG-Gas-Leakage-Detector-for-Kitchen.jpg'],
  [/^شستی اعلام خطر و دکمه اضطراری دزدگیر$/,'https://platincdn.com/2439/pictures/thumb/500X-500X-UXGSP81354_yhguvmgyym4320231623_dahua_ard811.png'],
  [/^پنل مرکزی دزدگیر اماکن$/,'https://www.electrical2go.co.uk/media/catalog/product/p/r/premier_elite_64-w_live.jpg'],
  [/^چشمی حرکتی دزدگیر \(pir\)$/,'https://image.made-in-china.com/202f0j00wothUVczIGRY/Home-Security-Indoor-Motion-Sensors-Detector-Alarm-Human-PIR.webp'],
  [/^کاور و جعبه محافظ پنل دزدگیر$/,'https://lib.pulsar.pl/img/produkty/AWO171EMT_1.png']
 ];
 const securityAlarmMatch=securityAlarmPhotos.find(([pattern])=>pattern.test(value));
 if(securityAlarmMatch)return securityAlarmMatch[1];
 // Dedicated photographs for nested mobile wired-earphone and cable categories.
 const mobileCableLeafPhotos=[
  [/^هندزفری آیفون$/,'https://thumb.pccomponentes.com/w-530-530/articles/1077/10773972/2899-cool-auriculares-stereo-con-micro-para-iphone-blancos-comprar.jpg'],
  [/^هندزفری تایپ سی$/,'https://www.puro.it/cdn/shop/files/PUIPHF34USBCWHI_PAN_1.jpg?v=1728033584&width=1600'],
  [/^کابل آیفون$/,'https://www.staples.ca/cdn/shop/products/1f9187e32cd6fe7484ed55a2a0015cfd046c3278_square985711_1_1000x.jpg?v=1770364084'],
  [/^کابل اندروید$/,'https://shop.lripl.com/cdn/shop/files/2_40d65002-5035-47b8-9550-2bc7616ae4a0.jpg?v=1719659486&width=1000'],
  [/^کابل تایپ سی$/,'https://www.cdiscount.com/pdt2/7/5/5/1/700x700/boo3665329043755/rw/cable-usb-type-c-pour-xiaomi-12-12-pro-11-11i.jpg'],
  [/^کابل تایپ سی به آیفون$/,'https://bizweb.dktcdn.net/100/066/174/products/cap-sac-nhanh-iphone-type-c-sang-lightning-1-jpeg.jpg?v=1603869604317'],
  [/^کابل دوسر تایپ سی$/,'https://www.belkin.com/dw/image/v2/BGBH_PRD/on/demandware.static/-/Sites-master-product-catalog-blk/default/dwe387186a/images/hi-res/a/10b0177c689709d8_CAB004bt2MBK_BoostCharge_Braided_USB-C_to_USB-C_EVN1.jpg?sfrm=png']
 ];
 const mobileCableLeafMatch=mobileCableLeafPhotos.find(([pattern])=>pattern.test(value));
 if(mobileCableLeafMatch)return mobileCableLeafMatch[1];
 // Dedicated photographs for the eight nested computer battery categories.
 const pcBatteryLeafPhotos=[
  [/^باتری ups$/,'https://media.adeo.com/mkp/c88ffeecef90c6c5caa5714ea98ab176/media.jpeg?fit=bounds&format=jpg&height=3000&quality=80&width=3000'],
  [/^باتری سکه ای$/,'https://http2.mlstatic.com/D_NQ_NP_625799-MLA31356153153_072019-O.webp'],
  [/^باتری شارژی$/,'https://www.soundtek.com.ar/static/img_productos/4204_2.webp'],
  [/^باتری قلمی$/,'https://sayisik.com.tr/cdn/shop/files/WhatsAppGorsel2025-11-22saat13.10.57_e70d07cf.jpg?v=1763813734&width=1066'],
  [/^باتری ماوس و کیبورد$/,'https://www.akyga.com/default/images/news/akyga-battery/FOTO1%20Akyga%20Battery%20batteries%20powering%20a%20wireless%20mouse.jpg'],
  [/^باتری نیم قلمی$/,'https://cdn.abicart.com/shop/images/221104969-origpic-4697a2/ws75/126175/art75/h4969/HBBLR03GMAAA-im1.png'],
  [/^باتری کتابی$/,'https://www.guitarwarehouse.co.uk/cdn/shop/files/s-l1600_700x700.jpg?v=1682436291'],
  [/^شارژر باتری$/,'https://scale.coolshop-cdn.com/product-media.coolshop-cdn.com/23U7NX/faf24f9aaf02448387cec0a5848aa89e.png/f/gp-recyko-everyday-battery-charger-b441-usb-dock-d451-incl-4-x-aa-2100-mah-batteries.png']
 ];
 const pcBatteryLeafMatch=pcBatteryLeafPhotos.find(([pattern])=>pattern.test(value));
 if(pcBatteryLeafMatch)return pcBatteryLeafMatch[1];
 // Dedicated photographs for the nine nested computer-cable categories.
 const pcCableLeafPhotos=[
  [/^کابل dvi$/,'https://multimedia.bbycastatic.ca/multimedia/products/500x500/166/16613/16613284.jpeg'],
  [/^کابل displayport$/,'https://media.startech.com/cms/products/gallery_large/dp14mm1m.b.jpg'],
  [/^کابل hdmi$/,'https://cdn.shopify.com/s/files/1/0774/9297/7976/files/HDMI.jpg?v=1740910620'],
  [/^کابل usb$/,'https://www.hb-digital.de/media/image/product/9224/lg/05-m-usb-20-kabel-usb-a-stecker-auf-micro-usb.jpg'],
  [/^کابل (?:vga|وی جی ای)$/,'https://down-ph.img.susercontent.com/file/be3a58fdd7681623e56c8219d4a9e6d2'],
  [/^کابل برق$/,'https://ro.hama.com/bilder/00029/abx/00029934abx.png'],
  [/^کابل شبکه$/,'https://media.startech.com/cms/products/gallery_large/n6lpatch10mbk.main.jpg'],
  [/^کابل صدا$/,'https://static-01.daraz.com.bd/p/132856ebd9c2522730e37c542c957462.jpg'],
  [/^کابل پرینتر$/,'https://i5.walmartimages.com/seo/FASPKOW-6ft-USB-PC-Cable-Cord-For-Autel-MaxiSYS-Diagnostic-Scanner-MS906-MS908-MaxiSYS-Pro-MS908P-MaxiDAS-DS708_3e51bed7-b23e-42c5-b0c0-cf77880b880c.5ca2db70790aef70ac6afcaa63201bee.jpeg']
 ];
 const pcCableLeafMatch=pcCableLeafPhotos.find(([pattern])=>pattern.test(value));
 if(pcCableLeafMatch)return pcCableLeafMatch[1];
 // Dedicated photographs for the four nested Xbox console models.
 const xboxModelLeafPhotos=[
  [/^ایکس باکس 360 \(xbox 360\)$/,'https://phonefact.ca/cdn/shop/files/XBox_360.jpg?v=1730412256'],
  [/^ایکس باکس سری s \(xbox series s\)$/,'https://assets.xboxservices.com/assets/92/29/9229d987-5159-4ff9-aa2d-17ae117234f1.png?n=389964_Hero-Gallery-0_C1_857x676.png'],
  [/^ایکس باکس سری x \(xbox series x\)$/,'https://cdn.grupoelcorteingles.es/SGFM/dctm/MEDIA03/202009/21/00194482000018____5__1200x1200.jpg?height=1200&impolicy=Resize&width=1200'],
  [/^ایکس باکس وان \(xbox one\)$/,'https://resources.claroshop.com/medios-plazavip/s2/10487/1478559/5ef67e015e745-cec46180-8344-451e-ba5c-4a9c95e94b73-1600x1600.jpg?qlty=75&scale=500']
 ];
 const xboxModelLeafMatch=xboxModelLeafPhotos.find(([pattern])=>pattern.test(value));
 if(xboxModelLeafMatch)return xboxModelLeafMatch[1];
 // Dedicated photographs for the four nested Nintendo console categories.
 const nintendoModelLeafPhotos=[
  [/^سایر مدل های نینتندو$/,'https://www.nintendoverkaufen.de/assets/verkoop/img/tiles/consoles-gameboy.png'],
  [/^نینتندو سوییچ \(nintendo switch\)$/,'https://walmartgt.vtexassets.com/arquivos/ids/899274/consola-nintendo-switch-neon-blue-and-red-0045496590093.webp?v=638969238071500000'],
  [/^نینتندو سوییچ oled$/,'https://cdn.tehnoezh.ua/0/0/0/9/4/8/7/8/000094878_545_545.jpeg'],
  [/^نینتندو سوییچ لایت$/,'https://www.gamers-stop.com/cdn/shop/products/PhotoGrid_Plus_1607217444019_1200x.jpg?v=1671056883']
 ];
 const nintendoModelLeafMatch=nintendoModelLeafPhotos.find(([pattern])=>pattern.test(value));
 if(nintendoModelLeafMatch)return nintendoModelLeafMatch[1];
 // Dedicated photographs for the five nested PlayStation console models.
 const playstationModelLeafPhotos=[
  [/^پلی استیشن 1 \(ps1\)$/,'https://d2j6dbq0eux0bg.cloudfront.net/images/17412255/products/786301884/5225481327.jpg'],
  [/^پلی استیشن 2 \(ps2\)$/,'https://epicpanda.dk/images/Playstation%202%20-%20Slim%20-%20Sort%20-%20Konsol%20-%20SNR%20FC7559640%20%28B%20Grade%29%20%28Genbrug%29%20%282%29_270651341-p.jpg'],
  [/^پلی استیشن 3 \(ps3\)$/,'https://uzhhorod.lvivservice.com.ua/image/cache/catalog/tovaty/office/remont/ps/ps3-800x800.jpg'],
  [/^پلی استیشن 4 \(ps4\)$/,'https://media.gamestop.com/i/gamestop/10114375/Sony-PlayStation-4-500GB-Console-Black?fmt=auto&h=768&w=768'],
  [/^پلی استیشن 5 \(ps5\)$/,'https://store.sony.co.nz/on/demandware.static/-/Sites-sony-master-catalog/default/dw1b537bbb/images/PLAYSTATION5W/PLAYSTATION5W.png']
 ];
 const playstationModelLeafMatch=playstationModelLeafPhotos.find(([pattern])=>pattern.test(value));
 if(playstationModelLeafMatch)return playstationModelLeafMatch[1];
 // Dedicated hero photographs for the remaining seven top-level storefront categories.
 const mainCategoryHeroPhotos=[
  [/^تجهیزات نظارتی و دوربین مداربسته$/,'https://www.denrama.net/img/services/instalasi-cctv.png'],
  [/^قطعات و سخت افزار کامپیوتر$/,'https://njcomputerstt.com/cdn/shop/collections/360x360-pc-parts.png?v=1776197376'],
  [/^لوازم جانبی موبایل$/,'https://imiapower.com/wp-content/uploads/What-are-the-most-popular-phone-accessories-in-2025.webp'],
  [/^لوازم جانبی کامپیوتر$/,'https://techstreetcol.com/cdn/shop/collections/modern-tech-peripherals-collection-banner-mechanical-keyboard-with-rgb-lighting-wireless-mouse-usb-drives-webcam-laptop-stand-clean-minimalist-desk-setup-professional-photography-whit_1200x1200.png?v=1756602198'],
  [/^لوازم جانبی کنسول بازی$/,'https://www.shop-justforgames.com/cdn/shop/files/station-de-charge-ps5-et-casque-integre-stealth-stealth-160916.png?v=1745854723'],
  [/^لپ تاپ و لوازم جانبی$/,'https://media.ldlc.com/r1600/ld/products/00/06/38/10/LD0006381042.jpg'],
  [/^کنسول بازی$/,'https://binarytribelectronics.com/cdn/shop/collections/Untitled_design_56.png?v=1709063551']
 ];
 const mainCategoryHeroMatch=mainCategoryHeroPhotos.find(([pattern])=>pattern.test(value));
 if(mainCategoryHeroMatch)return mainCategoryHeroMatch[1];
 // Dedicated hero photograph for the combined networking, surveillance and content-creation category.
 if(/^تجهیزات شبکه، نظارتی و تولید محتوا$/.test(value))return 'https://microelettronicasnc.it/cdn/shop/files/d551bf2f8c5b7d955b343eede61d1dae.jpg?v=1747233329&width=1946';
 // Other storefront categories retain their existing photo rules.
 if(/^تجهیزات تولید محتوا و استریم$/.test(value))return 'https://ai-tool.ai/blog/img/how-to-start-a-youtube-channel.png';
 if(/^تجهیزات دزدگیر و اعلام سرقت$/.test(value))return 'https://seguritechnology.com/img/sistemas%20de%20alarma.webp';
 if(/^تجهیزات شبکه$/.test(value))return 'https://laptopclinic.co.ke/cdn/shop/articles/Omada_Overview.jpg?v=1694010845&width=1024';
 if(/^مودم$/.test(value))return 'https://cdn03.ciceksepeti.com/cicek/kcm47342261-1/XL/airties-5650-v2-300mbps-wi-fi-vdsl2-adsl2-fiber-modem-router-kcm47342261-1-3f0a00919d9e4b8d93bae7c777fa94a4.jpg';
 if(/تجهیزات شبکه|شبکه|مودم|روتر|اینترنت/.test(value))return 'https://cdn.mtscdn.ru/upload/images/letniy-vybor-routerov-10.png/resize/960x960/';
 if(/تجهیزات نظارتی|نظارتی|امنیتی|دوربین|مداربسته/.test(value))return 'https://images.unsplash.com/photo-1715869618915-a7bf6608d4c3?auto=format&fit=crop&w=720&q=84';
 if(/لوازم\s*جانبی\s*(?:کنسول|گیم)|لوازم\s*(?:کنسول|گیم)|جانبی\s*(?:کنسول|گیم)|کنترلر|دسته بازی|هدست گیم|پایه شارژ/.test(value))return 'https://images.unsplash.com/photo-1789530012404-ae9d6285fc3e?auto=format&fit=crop&w=720&q=84';
 // Preserve the eight main category identities with their own dedicated photos.
 if(/لوازم\s*جانبی\s*(?:کامپیوتر|رایانه|پی.?سی)|جانبی\s*(?:کامپیوتر|رایانه|پی.?سی)/.test(value))return 'https://images.unsplash.com/photo-1586745370973-343d1ba81ed2?auto=format&fit=crop&w=720&q=84';
 if(/لوازم\s*جانبی\s*(?:موبایل|گوشی)|لوازم\s*(?:موبایل|گوشی)|جانبی\s*(?:موبایل|گوشی)|کاور|قاب گوشی|محافظ صفحه|گلس/.test(value))return 'https://images.unsplash.com/photo-1752832902114-825ca9c530d7?auto=format&fit=crop&w=720&q=84';
 if(/کنسول|پلی.?استیشن|ایکس.?باکس|نینتندو/.test(value))return 'https://media.currys.biz/i/currysprod/Consoles-playstation-new?%24q-large%24=&fmt=auto';
 if(/لپ.?تاپ|نوت.?بوک/.test(value))return 'https://images.unsplash.com/photo-1566476927456-446189d7b1ca?auto=format&fit=crop&w=720&q=84';
 if(/قطعات|سخت.?افزار|مادربرد|گرافیک|پردازنده|رم کامپیوتر|کیبورد|ماوس|موس/.test(value))return 'https://njcomputerstt.com/cdn/shop/collections/360x360-pc-parts.png?v=1776197376';
 if(/موبایل|گوشی|تلفن/.test(value))return 'https://images.unsplash.com/photo-1511704049327-0c3f6b6f2d2b?auto=format&fit=crop&w=720&q=84';
 if(/صدا|هدفون|هندزفری|اسپیکر|هدست|بلوتوث/.test(value))return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=720&q=84';
 if(/کابل|شارژر|برق|باتری|پاوربانک|آداپتور/.test(value))return 'https://images.unsplash.com/photo-1609592806596-b43bada2f4b4?auto=format&fit=crop&w=720&q=84';
 if(/ساعت|هوشمند|گجت|مچ.?بند/.test(value))return 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=720&q=84';
 if(/حافظه|فلش|مموری|ذخیره/.test(value))return 'https://images.unsplash.com/photo-1531492746076-161ca9bcad58?auto=format&fit=crop&w=720&q=84';
 if(/لوازم.?جانبی|جانبی|پایه|نگهدارنده/.test(value))return 'https://tfvl.co.uk/cdn/shop/files/mobile-phone-accessories-cases-cables-charger-headphones.png?v=1766555296&width=620';
 return 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=720&q=84';
}
function renderCategories(){
 const host=$('#categoryTiles');
 if(!host)return;
 const current=getCategory(state.categoryViewId);
 const items=getChildren(state.categoryViewId);
 const path=[];let node=current;
 while(node){path.unshift(node);node=getCategory(node.parentId);}
 const crumbs=path.map(x=>'<button type="button" data-category-path="'+escapeHtml(x.id)+'">'+escapeHtml(x.name)+'</button>').join('<span>‹</span>');
 $('#categoryBreadcrumb').innerHTML='<button type="button" data-category-root>همه دسته‌ها</button>'+ (crumbs?'<span>‹</span>'+crumbs:'');
 $('#categoryBack').classList.toggle('hidden',!state.categoryViewId);
 $('#categoryHome').classList.toggle('hidden',!state.categoryViewId);
 host.innerHTML=items.map(x=>{
  const branch=getCategoryBranchIds(x.id);
  const count=state.products.filter(p=>branch.has(String(p.category?.id))).length;
  const childCount=getChildren(x.id).length;
  const photo=categoryPhoto(x.name);
  const meta=moneyCount(count)+' کالا'+(childCount?' · '+moneyCount(childCount)+' زیر‌دسته':'');
  return '<button type="button" class="category-tile" data-category-open="'+escapeHtml(x.id)+'"><span class="category-icon"><img src="'+photo+'" alt="'+escapeHtml(x.name)+'" loading="eager" decoding="async" fetchpriority="high" onerror="this.hidden=true;this.parentElement.classList.add(&quot;category-photo-unavailable&quot;)"></span><span class="category-tile-name">'+escapeHtml(x.name)+'</span><span class="category-tile-meta">'+meta+'</span><span class="category-arrow">←</span></button>';
 }).join('');
 // Bind each rendered tile directly as well as keeping native button semantics.
 // This avoids relying on delegated bubbling through nested image/fallback layers.
 host.querySelectorAll('[data-category-open]').forEach(tile=>{
  tile.addEventListener('click',()=>openCategory(tile.getAttribute('data-category-open')));
 });
 host.querySelectorAll('.category-icon img').forEach(img=>{
  img.addEventListener('error',()=>{
   img.hidden=true;
   img.closest('.category-icon')?.classList.add('category-photo-unavailable');
  },{once:true});
 });
 if(!items.length)host.innerHTML='<div class="category-empty">این دسته زیر‌دسته دیگری ندارد؛ محصولات همین بخش را در پایین ببین.</div>';
}
function openCategory(id){
 state.categoryViewId=id||null;
 // A category is a focused catalog page, not another branch appended to the homepage.
 document.body.classList.toggle('radin-category-view-active',Boolean(state.categoryViewId));
 $('#search').value='';
 $('#categoryFilter').value=state.categoryViewId||'';
 renderCategories();renderProducts();
 if(state.categoryViewId){
  requestAnimationFrame(()=>document.querySelector('.category-section')?.scrollIntoView({behavior:'smooth',block:'start'}));
 }
}



function normalizeSearchText(value=''){
 return window.RadinSearch.normalize(value);
}
function scoreProductSearch(product,query){
 return window.RadinSearch.scoreProduct(product,query);
}
function productGalleryImages(product){
 const primary=typeof product?.imageUrl==='string'?product.imageUrl.trim():'';
 const brand=String(product?.brand||'').trim().toLocaleLowerCase('en');
 // AKO13/AE13 has a verified primary photo; its secondary gallery entries are not yet verified.
 const isAkoModel=brand==='ako'||/ako-ae13-white\.png/i.test(primary);
 const candidates=isAkoModel?[primary]:[primary,...(Array.isArray(product?.images)?product.images:[])];
 return [...new Set(candidates.filter(url=>typeof url==='string').map(url=>url.trim()).filter(Boolean))].slice(0,5);
}
function analyticsBrowserIds(){
 const makeId=()=>window.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,ch=>{const r=Math.random()*16|0;return (ch==='x'?r:(r&3|8)).toString(16);});
 let visitorId='',sessionId='';
 try{
  visitorId=localStorage.getItem('radin-analytics-visitor-v1')||'';
  if(!/^[a-f0-9-]{32,40}$/i.test(visitorId)){visitorId=makeId();localStorage.setItem('radin-analytics-visitor-v1',visitorId);}
  sessionId=sessionStorage.getItem('radin-analytics-session-v1')||'';
  if(!/^[a-f0-9-]{32,40}$/i.test(sessionId)){sessionId=makeId();sessionStorage.setItem('radin-analytics-session-v1',sessionId);}
 }catch{return null;}
 return {visitorId,sessionId};
}
function sendRadinAnalytics(eventType='PAGE_VIEW',productId=null){
 if(!apiBase)return;
 const ids=analyticsBrowserIds();if(!ids)return;
 fetch(apiBase+'/public/analytics/event',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({...ids,eventType,productId,path:productId?'/product/'+encodeURIComponent(productId):location.pathname}),
  keepalive:true,credentials:'omit'
 }).catch(()=>{});
}
async function loadProductReactionData(){
 if(!apiBase)return;
 try{
  const token=window.RadinCustomerAuth?.getToken();
  const [countsResponse,mineResponse]=await Promise.all([
   fetchApiGet(apiBase+'/public/product-reactions'),
   token?fetchApiGet(apiBase+'/customer/product-reactions/mine',{headers:{Authorization:'Bearer '+token}}).catch(()=>null):Promise.resolve(null)
  ]);
  if(countsResponse?.ok){const data=await countsResponse.json();state.productReactionCounts=data&&typeof data==='object'?data:{};}
  if(mineResponse?.ok){const rows=await mineResponse.json();state.productMyVotes=Object.fromEntries((Array.isArray(rows)?rows:[]).map(x=>[x.productId,x.value]));}
  renderProducts();
 }catch(error){console.warn('دریافت آمار واکنش محصولات انجام نشد:',error);}
}
document.addEventListener('click',async event=>{
 const reactionButton=event.target.closest('[data-product-reaction][data-product-id]');
 if(reactionButton){
  const productId=reactionButton.dataset.productId;
  const value=reactionButton.dataset.productReaction;
  const token=window.RadinCustomerAuth?.getToken();
  if(!token){setMessage('برای ثبت پسندیدم یا نپسندیدم، ابتدا وارد حساب کاربری شو.');return;}
  reactionButton.disabled=true;
  try{
   const response=await fetch(apiBase+'/customer/products/'+encodeURIComponent(productId)+'/reactions',{
    method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({value})
   });
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.message||'ثبت رأی انجام نشد.');
   state.productReactionCounts[productId]={likes:Number(result.likes||0),dislikes:Number(result.dislikes||0)};
   state.productMyVotes[productId]=result.myVote||value;
   renderProducts();
   setMessage('رأی تو برای این محصول ثبت شد ❤️');
   setTimeout(()=>setMessage('',false),2600);
  }catch(error){setMessage(error.message||'ثبت رأی انجام نشد.');}
  finally{reactionButton.disabled=false;}
  return;
 }
 const productTrigger=event.target.closest('[data-detail-product],[data-gallery-product]');
 if(productTrigger){
  const productId=productTrigger.dataset.detailProduct||productTrigger.dataset.galleryProduct;
  if(productId)sendRadinAnalytics('PRODUCT_VIEW',productId);
 }
});
sendRadinAnalytics('PAGE_VIEW');

function renderProducts(){
 const q=normalizeSearchText($('#search').value);
 const cat=state.categoryViewId;
 const list=state.products
  .filter(p=>Array.isArray(p.variants)&&p.variants.length>0)
  .filter(p=>!cat||String(p.category?.id)===String(cat))
  .map(p=>({...p,_searchScore:scoreProductSearch(p,q)}))
  .filter(p=>!q||p._searchScore>0);

 const renderProductCard=p=>{
  const images=productGalleryImages(p);
  const imageHtml=images.length?'<button type="button" class="product-gallery-open" data-gallery-product="'+escapeHtml(p.id)+'" aria-label="مشاهده تصاویر '+escapeHtml(p.name)+'"><img class="product-image" src="'+escapeHtml(images[0])+'" alt="'+escapeHtml(p.name)+'" loading="lazy">'+(images.length>1?'<span class="gallery-image-count">'+images.length+' تصویر</span>':'')+'</button>':'';
  const variantHtml=p.variants.map(v=>{
   const inStock=Number(v.stockQuantity)>0;
   const addButton='<button class="add" data-add="'+escapeHtml(v.id)+'" '+(inStock?'':'disabled')+'>افزودن</button>';
   const alreadySelected=state.customBasketSelections.some(x=>x.variantId===v.id);
   const customLimitReached=state.customBasketSelections.length>=15&&!alreadySelected;
   const customButton=state.customBasketSettings.enabled
    ?'<button type="button" class="custom-select-button" data-custom-select="'+escapeHtml(v.id)+'" '+(inStock&&!customLimitReached?'':'disabled')+'>'+(alreadySelected?'حذف از انتخاب':customLimitReached?'سقف ۱۵ مدل':'انتخاب سبدی')+'</button>'
    :'';
   return '<div class="variant"><div><div>'+escapeHtml(v.title)+'</div><div class="price">'+money(getVariantDisplayPrice(v,1))+'</div><div class="stock">'+(inStock?'موجودی: '+moneyCount(v.stockQuantity)+' عدد':'ناموجود — موجودی: ۰ عدد')+'</div></div><div class="variant-actions">'+addButton+customButton+'</div></div>';
  }).join('');
  const variantsHtml='<div class="product-variants" aria-label="انتخاب رنگ و تنوع">'+variantHtml+'</div>';
  const reaction=state.productReactionCounts[p.id]||{likes:0,dislikes:0};
  const myVote=state.productMyVotes[p.id]||'';
  const reactionHtml='<div class="product-reactions" aria-label="نظر سریع درباره محصول"><button type="button" class="product-reaction '+(myVote==='LIKE'?'is-selected':'')+'" data-product-reaction="LIKE" data-product-id="'+escapeHtml(p.id)+'" aria-pressed="'+(myVote==='LIKE')+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 10v11H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3z"/><path d="M7 10l4-7a2 2 0 0 1 2 2v5h6a2 2 0 0 1 2 2l-1 7a2 2 0 0 1-2 2H7"/></svg><span>پسندیدم</span><b data-reaction-count="LIKE">'+moneyCount(reaction.likes)+'</b></button><button type="button" class="product-reaction '+(myVote==='DISLIKE'?'is-selected':'')+'" data-product-reaction="DISLIKE" data-product-id="'+escapeHtml(p.id)+'" aria-pressed="'+(myVote==='DISLIKE')+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 14V3H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3z"/><path d="M7 14l4 7a2 2 0 0 0 2-2v-5h6a2 2 0 0 0 2-2l-1-7a2 2 0 0 0-2-2H7"/></svg><span>نپسندیدم</span><b data-reaction-count="DISLIKE">'+moneyCount(reaction.dislikes)+'</b></button></div>';
  return '<article class="product" data-product-id="'+escapeHtml(p.id)+'" data-product-category="'+escapeHtml(p.category?.name||'')+'" data-product-name="'+escapeHtml(p.name||'')+'">'+imageHtml+'<div class="muted">'+escapeHtml(p.category?.name||'محصول')+'</div><h3><button type="button" class="product-title-open" data-detail-product="'+escapeHtml(p.id)+'">'+escapeHtml(p.name)+'</button></h3>'+(p.brand?'<div class="brand-name">برند: '+escapeHtml(p.brand)+'</div>':'')+(p.description?'<div class="muted">'+escapeHtml(p.description)+'</div>':'')+reactionHtml+variantsHtml+'</article>'
 };

 const productsHost=$('#products');
 const productsShowcase=productsHost.closest('.radin-products-showcase');
 const hasQuery=Boolean(normalizeSearchText($('#search').value));
 const showResults=Boolean(cat||hasQuery);
 productsHost.classList.toggle('category-products-grid',Boolean(cat));
 productsShowcase.hidden=!showResults;
 if(showResults){
  // Search results are available from the homepage; category browsing stays scoped.
  list.sort((a,b)=>b._searchScore-a._searchScore);
  productsHost.innerHTML=list.length
   ?list.map(renderProductCard).join('')
   :(cat&&getChildren(cat).length
     ?'<div class="radin-category-empty">برای دیدن کالاها، یکی از زیر‌دسته‌های بالا را انتخاب کن.</div>'
     :'<div class="radin-category-empty">'+(hasQuery?'محصولی با این عبارت پیدا نشد؛ نام یا مدل دیگری را امتحان کن.':'هنوز کالایی در این دسته ثبت نشده است.')+'</div>');
  const categoryName=getCategory(cat)?.name||'';
  const heading=productsShowcase.querySelector('.radin-products-heading h2');
  const subtitle=productsShowcase.querySelector('.radin-products-heading p');
  if(heading)heading.textContent=cat?'محصولات '+categoryName:'نتایج جست‌وجو';
  if(subtitle)subtitle.textContent=cat?'فقط کالاهای همین دسته؛ برای انتخاب دقیق‌تر، رنگ و موجودی هر مدل را ببین.':'نتایج مرتبط با عبارت جست‌وجوی تو در ویترین رادین.';
 }else{
  productsHost.innerHTML='';
 }
 productsHost.querySelectorAll('[data-product-category-open]').forEach(button=>{
  button.addEventListener('click',()=>openCategory(button.getAttribute('data-product-category-open')));
 });
 if(!list.length)setMessage('محصولی با این جست‌وجو پیدا نشد.');else setMessage('',false);
}
function refreshCustomBasketPreview(selected){
 const host=$('[data-custom-basket-preview]');if(!host)return;
 const sequence=++customBasketPreviewSequence;
 if(customBasketPreviewTimer)clearTimeout(customBasketPreviewTimer);
 if(selected.length<5){host.innerHTML='<span>برای محاسبهٔ زنده، دست‌کم ۵ مدل متفاوت انتخاب کن.</span>';return;}
 host.innerHTML='<span>در حال محاسبهٔ قیمت و سهم تخفیف بر اساس بهای واقعی FIFO…</span>';
 customBasketPreviewTimer=setTimeout(async()=>{
  try{
   const response=await fetch(apiBase+'/public/custom-basket-preview',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({items:selected.map(item=>({variantId:item.variantId,quantity:item.quantity}))}),
    cache:'no-store'
   });
   const data=await response.json().catch(()=>({}));
   if(sequence!==customBasketPreviewSequence)return;
   if(!response.ok)throw new Error(data.message||'محاسبهٔ سبد انجام نشد.');
   host.innerHTML='<div class="custom-basket-live-totals"><div><span>جمع قیمت کالاها</span><strong>'+money(data.subtotal)+'</strong></div><div><span>تخفیف سهم مشتری · '+moneyCount(Number(data.profitShareBps||0)/100)+'٪</span><strong>'+money(data.discountAmount)+'</strong></div><div class="is-total"><span>مبلغ برآوردی سبد</span><strong>'+money(data.total)+'</strong></div></div>'+
    (!data.costDataComplete?'<small class="custom-basket-preview-note">برای بعضی کالاها بهای FIFO قابل محاسبه نبود؛ تخفیف آن کالاها صفر در نظر گرفته شده است.</small>':'')+
    '<small class="custom-basket-preview-note">برآورد بر اساس قیمت خرده‌فروشی و بهای ثبت‌شدهٔ FIFO است؛ مبلغ نهایی هنگام ثبت سفارش دوباره از سرور محاسبه می‌شود.</small>';
  }catch(error){
   if(sequence!==customBasketPreviewSequence)return;
   host.innerHTML='<span>محاسبهٔ زنده در دسترس نیست: '+escapeHtml(error.message||'ارتباط با سرور برقرار نشد.')+'</span>';
  }
 },250);
}
function renderCustomBasketBuilder(){
 const section=$('#customBasketSection');const host=$('#customBasketBuilder');if(!section||!host)return;
 const enabled=state.customBasketSettings?.enabled===true;section.classList.toggle('hidden',!enabled);if(!enabled)return;
 const selected=state.customBasketSelections;
 const details=selected.map(item=>{const product=state.products.find(p=>p.variants?.some(v=>v.id===item.variantId));const variant=product?.variants?.find(v=>v.id===item.variantId);return { ...item,title:(product?.name||'کالا')+' - '+(variant?.title||''),stock:Number(variant?.stockQuantity||0),price:Number(variant?.displayPrice??variant?.retailPrice??0)};});
 host.innerHTML='<div class="custom-basket-summary"><strong>'+moneyCount(selected.length)+' مدل انتخاب شده</strong><span>حداقل ۵ و حداکثر ۱۵ مدل متفاوت؛ حداکثر ۱۰ عدد از هر مدل.</span></div>'+
 (details.length?'<div class="custom-basket-selected">'+details.map(item=>'<div class="custom-basket-row"><div><strong>'+escapeHtml(item.title)+'</strong><small>'+money(item.price)+' برای هر عدد</small></div><div class="qty"><button type="button" data-custom-dec="'+escapeHtml(item.variantId)+'" '+(item.quantity<=1?'disabled':'')+'>−</button><span>'+moneyCount(item.quantity)+'</span><button type="button" data-custom-inc="'+escapeHtml(item.variantId)+'" '+(item.quantity>=Math.min(10,item.stock)?'disabled':'')+'>+</button><button type="button" data-custom-remove="'+escapeHtml(item.variantId)+'">حذف</button></div></div>').join('')+'</div>':'<p class="muted">از کارت کالاها، گزینه «انتخاب سبدی» را بزن تا مدل‌ها اینجا اضافه شوند.</p>')+
 '<div class="custom-basket-preview" data-custom-basket-preview><span>محاسبهٔ زندهٔ مبلغ سبد پس از انتخاب حداقل ۵ مدل نمایش داده می‌شود.</span></div>'+
 '<div class="custom-basket-footer"><span>سهم تخفیف بر اساس سود واقعی محاسبه می‌شود و قیمت نهایی در سرور تأیید خواهد شد.</span><button type="button" class="add" data-custom-add-cart '+(selected.length<5?'disabled':'')+'>افزودن سبد انتخابی به سبد خرید</button></div>';
 refreshCustomBasketPreview(selected);
}
const comboBasketPhotoUsage=new Set();
function comboBasketPhotoOptions(name,preferred=''){
 const value=String(name||'');
 const family=/شارژ|کابل|پاور|باتری|آداپتور/.test(value)
  ?['https://images.pexels.com/photos/4072683/pexels-photo-4072683.jpeg?auto=compress&cs=tinysrgb&w=900','https://images.pexels.com/photos/994870/pexels-photo-994870.jpeg?auto=compress&cs=tinysrgb&w=900']
  :/هندزفری|هدفون|اسپیکر|صدا|ایرپاد/.test(value)
   ?['https://images.pexels.com/photos/8420319/pexels-photo-8420319.jpeg?auto=compress&cs=tinysrgb&w=900','https://images.pexels.com/photos/5208781/pexels-photo-5208781.jpeg?auto=compress&cs=tinysrgb&w=900']
   :/کامپیوتر|کیبورد|ماوس|موس|لپ.?تاپ/.test(value)
    ?['https://images.pexels.com/photos/15372902/pexels-photo-15372902.jpeg?auto=compress&cs=tinysrgb&w=900','https://images.pexels.com/photos/30469969/pexels-photo-30469969.jpeg?auto=compress&cs=tinysrgb&w=900']
    :/کنسول|بازی|دسته/.test(value)
     ?['https://images.pexels.com/photos/12718841/pexels-photo-12718841.jpeg?auto=compress&cs=tinysrgb&w=900','https://images.pexels.com/photos/4004228/pexels-photo-4004228.jpeg?auto=compress&cs=tinysrgb&w=900']
     :['https://images.pexels.com/photos/6927559/pexels-photo-6927559.jpeg?auto=compress&cs=tinysrgb&w=900','https://images.pexels.com/photos/4032362/pexels-photo-4032362.jpeg?auto=compress&cs=tinysrgb&w=900'];
 return [...new Set([categoryPhoto(value),preferred,...family,
  'https://images.pexels.com/photos/994870/pexels-photo-994870.jpeg?auto=compress&cs=tinysrgb&w=900',
  'https://images.pexels.com/photos/5208781/pexels-photo-5208781.jpeg?auto=compress&cs=tinysrgb&w=900',
  'https://images.pexels.com/photos/8420319/pexels-photo-8420319.jpeg?auto=compress&cs=tinysrgb&w=900',
  'https://images.pexels.com/photos/15372902/pexels-photo-15372902.jpeg?auto=compress&cs=tinysrgb&w=900',
  'https://images.pexels.com/photos/30469969/pexels-photo-30469969.jpeg?auto=compress&cs=tinysrgb&w=900',
  'https://images.pexels.com/photos/12718841/pexels-photo-12718841.jpeg?auto=compress&cs=tinysrgb&w=900'
 ].filter(url=>typeof url==='string'&&url.trim()))];
}
function resolveComboBasketPhoto(name,preferred=''){
 const candidates=comboBasketPhotoOptions(name,preferred);
 const available=candidates.filter(url=>!comboBasketPhotoUsage.has(url));
 const source=available[0]||candidates[0]||'';
 const fallback=available[1]||'';
 if(source)comboBasketPhotoUsage.add(source);
 if(fallback)comboBasketPhotoUsage.add(fallback);
 return {source,fallback};
}
function renderComboBasketImage(b){
 const components=Array.isArray(b.items)?b.items:[];
 if(components.length){
  const layoutClass=components.length>=5?'is-many':'is-pair';
  const tiles=components.map(item=>{
   const name=String(item.productName||'کالای سبد');
   const variant=String(item.variantTitle||'');
   const alt=name+(variant?'، '+variant:'');
   const photoData=resolveComboBasketPhoto(name,item.imageUrl);
   const photo=photoData.source
    ?'<img src="'+escapeHtml(photoData.source)+'" data-fallback="'+escapeHtml(photoData.fallback)+'" alt="'+escapeHtml(alt)+'" loading="lazy" decoding="async" onerror="if(!this.dataset.fallbackUsed&&this.dataset.fallback){this.dataset.fallbackUsed=\'1\';this.src=this.dataset.fallback}else{this.remove();this.parentNode.textContent=\'تصویر در دسترس نیست\'}">'
    :'<span class="combo-basket-tile-placeholder" aria-hidden="true">تصویر کالا</span>';
   return '<div class="combo-basket-image-tile"><div class="combo-basket-tile-photo">'+photo+'</div><span class="combo-basket-tile-name">'+escapeHtml(name)+'</span><small>× '+moneyCount(item.quantity)+'</small></div>';
  }).join('');
  return '<div class="combo-basket-image-grid '+layoutClass+'" aria-label="تصاویر واقعی و متمایز اقلام سبد '+escapeHtml(b.title)+'">'+tiles+'</div>';
 }
 const photoData=resolveComboBasketPhoto(b.title,b.imageUrl);
 return photoData.source
  ?'<img class="product-image combo-basket-image" src="'+escapeHtml(photoData.source)+'" data-fallback="'+escapeHtml(photoData.fallback)+'" alt="'+escapeHtml(b.title)+'" loading="lazy" decoding="async" onerror="if(!this.dataset.fallbackUsed&&this.dataset.fallback){this.dataset.fallbackUsed=\'1\';this.src=this.dataset.fallback}else{this.remove()}">'
  :'<div class="combo-basket-image-placeholder">تصویر سبد</div>';
}


function comboRootPhoto(folder={}){
 const photos={
  mobile:"https://images.pexels.com/photos/4032362/pexels-photo-4032362.jpeg?auto=compress&cs=tinysrgb&w=1200",
  laptop:"https://images.pexels.com/photos/15372902/pexels-photo-15372902.jpeg?auto=compress&cs=tinysrgb&w=1200",
  console:"https://images.pexels.com/photos/12718841/pexels-photo-12718841.jpeg?auto=compress&cs=tinysrgb&w=1200",
  pc:"https://images.pexels.com/photos/30469969/pexels-photo-30469969.jpeg?auto=compress&cs=tinysrgb&w=1200",
  audio:"https://images.pexels.com/photos/8420319/pexels-photo-8420319.jpeg?auto=compress&cs=tinysrgb&w=1200",
  wholesale:"https://images.pexels.com/photos/4004228/pexels-photo-4004228.jpeg?auto=compress&cs=tinysrgb&w=1200"
 };
 return photos[String(folder.slug||"")]||"";
}

function comboFolderPhoto(folder={}){
 // Thirty distinct, free-to-use Pexels product photographs; one carefully matched image per folder.
 const photos={
  "mobile-cases":"https://images.pexels.com/photos/33061128/pexels-photo-33061128.jpeg?auto=compress&cs=tinysrgb&w=900",
  "mobile-screen":"https://images.pexels.com/photos/7742507/pexels-photo-7742507.jpeg?auto=compress&cs=tinysrgb&w=900",
  "mobile-power":"https://images.pexels.com/photos/5208781/pexels-photo-5208781.jpeg?auto=compress&cs=tinysrgb&w=900",
  "mobile-cables":"https://images.pexels.com/photos/30165504/pexels-photo-30165504.jpeg?auto=compress&cs=tinysrgb&w=900",
  "mobile-holder":"https://images.pexels.com/photos/14899691/pexels-photo-14899691.jpeg?auto=compress&cs=tinysrgb&w=900",
  "laptop-case":"https://images.pexels.com/photos/21391557/pexels-photo-21391557.jpeg?auto=compress&cs=tinysrgb&w=900",
  "laptop-cooling":"https://images.pexels.com/photos/4792717/pexels-photo-4792717.jpeg?auto=compress&cs=tinysrgb&w=900",
  "laptop-mouse":"https://images.pexels.com/photos/20213726/pexels-photo-20213726.jpeg?auto=compress&cs=tinysrgb&w=900",
  "laptop-hub":"https://images.pexels.com/photos/7742583/pexels-photo-7742583.jpeg?auto=compress&cs=tinysrgb&w=900",
  "laptop-charger":"https://images.pexels.com/photos/4590395/pexels-photo-4590395.jpeg?auto=compress&cs=tinysrgb&w=900",
  "console-controller":"https://images.pexels.com/photos/12377483/pexels-photo-12377483.jpeg?auto=compress&cs=tinysrgb&w=900",
  "console-headset":"https://images.pexels.com/photos/32755766/pexels-photo-32755766.jpeg?auto=compress&cs=tinysrgb&w=900",
  "console-charge":"https://images.pexels.com/photos/18910365/pexels-photo-18910365.jpeg?auto=compress&cs=tinysrgb&w=900",
  "console-cable":"https://images.pexels.com/photos/3165335/pexels-photo-3165335.jpeg?auto=compress&cs=tinysrgb&w=900",
  "console-case":"https://images.pexels.com/photos/3945673/pexels-photo-3945673.jpeg?auto=compress&cs=tinysrgb&w=900",
  "pc-mouse":"https://images.pexels.com/photos/30265373/pexels-photo-30265373.jpeg?auto=compress&cs=tinysrgb&w=900",
  "pc-headset":"https://images.pexels.com/photos/27679707/pexels-photo-27679707.jpeg?auto=compress&cs=tinysrgb&w=900",
  "pc-speaker":"https://images.pexels.com/photos/27559560/pexels-photo-27559560.jpeg?auto=compress&cs=tinysrgb&w=900",
  "pc-cable":"https://images.pexels.com/photos/7742589/pexels-photo-7742589.jpeg?auto=compress&cs=tinysrgb&w=900",
  "pc-desk":"https://images.pexels.com/photos/31018745/pexels-photo-31018745.jpeg?auto=compress&cs=tinysrgb&w=900",
  "audio-earbuds":"https://images.pexels.com/photos/33242924/pexels-photo-33242924.jpeg?auto=compress&cs=tinysrgb&w=900",
  "audio-headphones":"https://images.pexels.com/photos/13106282/pexels-photo-13106282.jpeg?auto=compress&cs=tinysrgb&w=900",
  "audio-speaker":"https://images.pexels.com/photos/13658001/pexels-photo-13658001.jpeg?auto=compress&cs=tinysrgb&w=900",
  "audio-watch":"https://images.pexels.com/photos/12007330/pexels-photo-12007330.jpeg?auto=compress&cs=tinysrgb&w=900",
  "audio-accessories":"https://images.pexels.com/photos/19154544/pexels-photo-19154544.jpeg?auto=compress&cs=tinysrgb&w=900",
  "wholesale-value":"https://images.pexels.com/photos/30165506/pexels-photo-30165506.jpeg?auto=compress&cs=tinysrgb&w=900",
  "wholesale-bestseller":"https://images.pexels.com/photos/25809238/pexels-photo-25809238.jpeg?auto=compress&cs=tinysrgb&w=900",
  "wholesale-complement":"https://images.pexels.com/photos/27926532/pexels-photo-27926532.jpeg?auto=compress&cs=tinysrgb&w=900",
  "wholesale-display":"https://images.pexels.com/photos/11297769/pexels-photo-11297769.jpeg?auto=compress&cs=tinysrgb&w=900",
  "wholesale-restock":"https://images.pexels.com/photos/30536511/pexels-photo-30536511.jpeg?auto=compress&cs=tinysrgb&w=900"
 };
 return photos[String(folder.slug||"")]||categoryPhoto(folder.name||"");
}

function renderComboBasketCard(b){
 const image=renderComboBasketImage(b);
 const items=(Array.isArray(b.items)?b.items:[]).map(i=>'<li>'+escapeHtml(i.productName)+' · '+escapeHtml(i.variantTitle)+' <span>× '+moneyCount(i.quantity)+'</span></li>').join('');
 return '<article class="product combo-basket-card">'+image+'<div class="eyebrow">پیشنهاد ویژه رادین</div><h3>'+escapeHtml(b.title)+'</h3>'+(b.description?'<p class="combo-basket-description">'+escapeHtml(b.description)+'</p>':'')+'<ul class="combo-basket-items">'+items+'</ul><div class="combo-basket-price-row"><span>قیمت اجزا</span><del>'+money(b.subtotal)+'</del></div><div class="combo-basket-price-row combo-basket-final"><span>قیمت نهایی سبد</span><strong>'+money(b.finalPrice)+'</strong></div><div class="stock">ظرفیت فعلی: '+moneyCount(b.availableQuantity)+' سبد</div><button type="button" class="add" data-add-combo="'+escapeHtml(b.id)+'">افزودن سبد به خرید</button></article>';
}
function renderComboBaskets(){
 const host=document.getElementById('comboBaskets');if(!host)return;
 comboBasketPhotoUsage.clear();
 const rows=state.comboBaskets.filter(b=>Number(b.availableQuantity)>0&&Number(b.finalPrice)>0);
 const folders=Array.isArray(state.comboBasketFolders)?state.comboBasketFolders:[];
 const collections=[
  {key:"family",name:"همراه خانواده",tag:"EVERYDAY LIVING",desc:"ترکیب‌های دوست‌داشتنی برای خانه، همراهی و استفاده روزمره.",theme:"family",image:"https://images.pexels.com/photos/6927559/pexels-photo-6927559.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["موبایل","اسپیکر","ساعت هوشمند"]},
  {key:"power",name:"شارژ و انرژی",tag:"POWER & GO",desc:"شارژر، کابل و انرژی همراه؛ آماده برای هر روز و هر مسیر.",theme:"power",image:"https://images.pexels.com/photos/4072683/pexels-photo-4072683.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["پاور بانک","شارژر و آداپتور","کابل"]},
  {key:"audio",name:"موسیقی و سرگرمی",tag:"SOUND & PLAY",desc:"از شنیدن موسیقی تا لحظه‌های سرگرمی با انتخاب‌های صوتی.",theme:"audio",image:"https://images.pexels.com/photos/8420319/pexels-photo-8420319.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["اسپیکر","ایرپاد و هندزفری گردنی","هدفون و هدست گیمینگ"]},
  {key:"value",name:"اقتصادی",tag:"SMART VALUE",desc:"لوازم کاربردی و خوش‌قیمت؛ انتخاب هوشمندانه برای نیازهای روزانه.",theme:"value",image:"https://images.pexels.com/photos/994870/pexels-photo-994870.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["کابل","هندزفری سیم دار","هولدر"]},
  {key:"gift",name:"هدیه",tag:"GIFT EDITION",desc:"چند انتخاب دیجیتال خوش‌سلیقه برای هدیه‌هایی به‌یادماندنی.",theme:"gift",image:"https://images.pexels.com/photos/5208781/pexels-photo-5208781.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["ساعت هوشمند","اسپیکر","ایرپاد و هندزفری گردنی"]},
  {key:"wholesale",name:"همکاری عمده",tag:"BUSINESS SELECT",desc:"اقلام پرکاربرد و مکمل برای خریدهای گروهی و همکاری فروشگاهی.",theme:"wholesale",image:"https://images.pexels.com/photos/4004228/pexels-photo-4004228.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["شارژر و آداپتور","کابل","فلش و مموری"]},
  {key:"workspace",name:"کامپیوتر و میزکار",tag:"DESK & WORK",desc:"ابزارهای کاربردی برای میزکاری مرتب‌تر و تجربه بهتر رایانه.",theme:"workspace",image:"https://images.pexels.com/photos/15372902/pexels-photo-15372902.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["کیبورد","ماوس","کول پد"]},
  {key:"gaming",name:"گیمینگ کامپیوتر",tag:"PC GAMING",desc:"تجهیزات بازی برای کنترل دقیق‌تر و فضای گیمینگ جذاب‌تر.",theme:"gaming",image:"https://images.pexels.com/photos/30469969/pexels-photo-30469969.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["هدفون و هدست گیمینگ","ماوس","کیبورد"]},
  {key:"console",name:"لوازم جانبی کنسول",tag:"CONSOLE LIFE",desc:"لوازم مکمل برای بازی راحت‌تر، نگهداری و تجربه بهتر کنسول.",theme:"console",image:"https://images.pexels.com/photos/12718841/pexels-photo-12718841.jpeg?auto=compress&cs=tinysrgb&w=1200",photos:["لوازم جانبی کنسول","هدفون و هدست گیمینگ","دسته بازی"]}
 ];
 const collectionCards=collections.map(group=>{
  const related=rows.filter(b=>b.collectionKey===group.key);
  const photoMarkup='<div class="combo-collection-image-frame">'+
   '<img class="combo-collection-image" src="'+escapeHtml(group.image)+'" alt="عکس واقعی محصولات مجموعه '+escapeHtml(group.name)+'" loading="lazy" decoding="async" onerror="this.hidden=true">'+
   '<div class="combo-collection-image-fallback" aria-hidden="true"><span>RADIN</span><strong>'+group.name+'</strong><small>تصویر محصولات این مجموعه</small></div>'+
  '</div>';
  const collectionAction=related.length
   ? '<a class="combo-collection-open" href="#combo-collection-'+group.key+'">مشاهده سبدهای این مجموعه</a>'
   : '<span class="combo-collection-empty-note">سبدهای منتخب این مجموعه به‌زودی معرفی می‌شوند.</span>';
  return '<article class="combo-collection-card combo-collection-'+group.theme+'">'+
   '<div class="combo-collection-art combo-collection-photo-art" aria-label="تصاویر محصولات واقعی مجموعه '+group.name+'">'+
    photoMarkup+'<span class="combo-collection-photo-shade"></span><small>'+group.tag+'</small>'+
   '</div>'+
   '<div class="combo-collection-copy"><h3>'+group.name+'</h3><p>'+group.desc+'</p><span class="combo-collection-count">'+(related.length?moneyCount(related.length)+' ترکیب آماده':'در حال تکمیل')+'</span>'+collectionAction+'</div>'+
  '</article>';
 }).join('');
 const collectionSections=collections.map(group=>{
  const related=rows.filter(b=>b.collectionKey===group.key);
  if(!related.length)return '';
  return '<section class="combo-collection-basket-section" id="combo-collection-'+group.key+'"><div class="combo-collection-basket-heading"><span>'+group.tag+'</span><h3>'+group.name+'</h3><p>سبدهای آماده و قابل خرید این مجموعه</p></div>'+
   '<div class="combo-root-baskets">'+related.map(renderComboBasketCard).join('')+'</div></section>';
 }).join('');
 const roots=folders.filter(folder=>!folder.parentId);
 const directory=roots.map(root=>{
  const children=folders.filter(folder=>folder.parentId===root.id);
  const rootRows=rows.filter(b=>b.folderId===root.id);
  const childTiles=children.map(child=>{
   const childRows=rows.filter(b=>b.folderId===child.id);
   const photo=comboFolderPhoto(child);
   return '<article class="combo-folder-tile"><div class="combo-folder-photo"><img src="'+escapeHtml(photo)+'" alt="تصویر '+escapeHtml(child.name)+'" loading="lazy" decoding="async" onerror="this.hidden=true;this.parentElement.classList.add(\'combo-folder-photo-failed\')"><span class="combo-folder-photo-fallback" aria-hidden="true">'+escapeHtml(child.icon||'✦')+'</span><span class="combo-folder-photo-label">RADIN SELECT</span></div><div class="combo-folder-tile-head"><div><span class="combo-folder-kicker">زیرمجموعه</span><h4>'+escapeHtml(child.name)+'</h4></div><span class="combo-folder-count">'+moneyCount(childRows.length)+' سبد</span></div>'+
    (childRows.length?'<div class="combo-folder-baskets">'+childRows.map(renderComboBasketCard).join('')+'</div>':'<p class="combo-folder-empty">ترکیب‌های این بخش به‌زودی معرفی می‌شوند.</p>')+'</article>';
  }).join('');
  const rootPhoto=comboRootPhoto(root);
  return '<section class="combo-root-section"><div class="combo-root-heading"><div class="combo-root-photo"><img src="'+escapeHtml(rootPhoto)+'" alt="تصویر محصولات '+escapeHtml(root.name)+'" loading="lazy" decoding="async" onerror="this.hidden=true;this.parentElement.classList.add(\'combo-root-photo-failed\')"><span class="combo-root-photo-fallback" aria-hidden="true">'+escapeHtml(root.icon||'✦')+'</span><span class="combo-root-photo-label">RADIN COLLECTION</span></div><div class="combo-root-heading-copy"><span class="combo-folder-kicker">مجموعه دسته‌بندی</span><h3>'+escapeHtml(root.name)+'</h3><p>زیرمجموعه‌ها را یک‌جا ببین و راحت‌تر انتخاب کن.</p><span class="combo-root-count">'+moneyCount(children.length)+' زیرمجموعه</span></div></div>'+
   (rootRows.length?'<div class="combo-root-baskets">'+rootRows.map(renderComboBasketCard).join('')+'</div>':'')+
   '<div class="combo-folder-grid">'+(childTiles||'<p class="combo-folder-empty">زیرمجموعه‌ای برای این بخش ثبت نشده است.</p>')+'</div></section>';
 }).join('');
 const assigned=new Set(folders.map(folder=>folder.id));
 const unassigned=rows.filter(b=>!b.collectionKey&&(!b.folderId||!assigned.has(b.folderId)));
 host.innerHTML='<div class="combo-world-intro"><span class="eyebrow">RADIN CURATED COLLECTIONS</span><h2>دنیای انتخاب‌های رادین</h2><p>نه مسیر متفاوت برای کشف ترکیب‌های کاربردی؛ از نیازهای روزمره تا میزکار و بازی. هر مجموعه با سلیقه‌ای مستقل، در خانواده‌ای یکپارچه.</p><div class="combo-world-note"><span>✦</span> ترکیب‌های واقعی، انتخاب‌های روشن و خرید مطمئن</div></div>'+
  '<div class="combo-collection-grid">'+collectionCards+'</div>'+collectionSections+
  '<div class="combo-directory-heading"><span class="eyebrow">EXPLORE BY CATEGORY</span><h3>دسته‌بندی سبدها</h3><p>همه بخش‌ها و زیرمجموعه‌ها را بدون مسیرهای تو در تو مرور کن.</p></div>'+
  '<div class="combo-root-list">'+directory+'</div>'+
  (unassigned.length?'<section class="combo-unassigned"><h3>سبدهای دیگر</h3><div class="combo-root-baskets">'+unassigned.map(renderComboBasketCard).join('')+'</div></section>':'');
 host.classList.remove('hidden');
}
function getCartStock(id){
 if(String(id).startsWith('custom:'))return 1;
 if(String(id).startsWith('combo:')){const b=state.comboBaskets.find(x=>x.id===String(id).slice(6));return Number(b?.availableQuantity||0);}
 const v=state.products.flatMap(p=>p.variants).find(v=>v.id===id);return v?Number(v.stockQuantity):0;
}
function getVariantDisplayPrice(variant, quantity = 1){
 const options=variant?.pricingOptions;
 if(!options)return Number(variant?.displayPrice ?? variant?.retailPrice ?? 0);
 const count=Number(quantity)||1;
 const tier=count>=100?'tier3':count>=10?'tier2':'tier1';
 if(state.pricingType==='WHOLESALE_CASH')return Number(options.wholesaleCash?.[tier] ?? variant.displayPrice ?? 0);
 if(state.pricingType==='WHOLESALE_CHEQUE')return Number(options.wholesaleCheque?.[String(state.chequeMonths)]?.[tier] ?? variant.displayPrice ?? 0);
 return Number(options.retail ?? variant.displayPrice ?? variant.retailPrice ?? 0);
}
function getCartPrice(id, quantity = 1){
 if(String(id).startsWith('custom:')){const row=state.cart.find(x=>x.id===id);return (row?.items||[]).reduce((sum,item)=>sum+getCartPrice(item.variantId,item.quantity)*item.quantity,0);}
 if(String(id).startsWith('combo:')){const b=state.comboBaskets.find(x=>x.id===String(id).slice(6));return Number(b?.finalPrice)||0;}
 const v=state.products.flatMap(p=>p.variants||[]).find(v=>v.id===id);
 return getVariantDisplayPrice(v,quantity);
}
function configureWholesalePayment(permissions = {}, defaultPricingType = 'RETAIL'){
 state.wholesalePermissions={cashWholesale:permissions.cashWholesale===true,creditWholesale:permissions.creditWholesale===true};
 const cash=state.wholesalePermissions.cashWholesale;
 const credit=state.wholesalePermissions.creditWholesale;
 const box=$('#wholesalePaymentOptions');
 const methodField=$('#wholesalePaymentMethodField');
 const method=$('#wholesalePaymentMethod');
 const term=$('#chequeTermControl');
 if(!cash&&!credit){state.selectedPaymentMethod='STANDARD';state.pricingType='RETAIL';box?.classList.add('hidden');return;}
 box?.classList.remove('hidden');
 if(cash&&credit){
  methodField?.classList.remove('hidden');
  method.innerHTML='<option value="STANDARD">عمده نقدی</option><option value="CHEQUE">عمده چکی</option>';
  state.selectedPaymentMethod=defaultPricingType==='WHOLESALE_CHEQUE'?'CHEQUE':'STANDARD';
 }else if(credit){
  methodField?.classList.add('hidden');
  method.innerHTML='<option value="CHEQUE">عمده چکی</option>';
  state.selectedPaymentMethod='CHEQUE';
 }else{
  box?.classList.add('hidden');
  state.selectedPaymentMethod='STANDARD';
 }
 method.value=state.selectedPaymentMethod;
 term?.classList.toggle('hidden',state.selectedPaymentMethod!=='CHEQUE');
 state.pricingType=state.selectedPaymentMethod==='CHEQUE'?'WHOLESALE_CHEQUE':'WHOLESALE_CASH';
}
async function reloadCustomerComboBaskets(){
 const token=window.RadinCustomerAuth?.getToken();
 if(!token)return;
 const query=new URLSearchParams({
  paymentMethod:state.selectedPaymentMethod,
  chequeMonths:String(state.chequeMonths)
 });
 const response=await fetchApiGet(apiBase+'/customer/combo-baskets?'+query.toString(),{
  headers:{Authorization:'Bearer '+token}
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.message||'به‌روزرسانی قیمت سبدهای آماده انجام نشد.');
 if(Array.isArray(data.baskets)){
  state.comboBaskets=data.baskets;
  renderComboBaskets();
  renderCart();
 }
}
function addToCart(id){const p=state.products.flatMap(x=>x.variants.map(v=>({...v,productName:x.name}))).find(v=>v.id===id);if(!p)return;const inCustom=state.cart.some(x=>x.type==='custom'&&(x.items||[]).some(i=>i.variantId===id));if(inCustom){setMessage('این کالا قبلاً داخل سبد انتخابی قرار دارد؛ برای جلوگیری از ثبت تکراری، آن را جداگانه اضافه نکن.');return;}const inCombo=state.cart.some(x=>(x.type==='combo'||String(x.id).startsWith('combo:'))&&state.comboBaskets.find(b=>b.id===(x.basketId||String(x.id).slice(6)))?.items.some(i=>i.variantId===id));if(inCombo){setMessage('این کالا در یکی از سبدهای ترکیبی انتخاب شده است؛ برای جلوگیری از محاسبه تکراری، آن را جداگانه اضافه نکن.');return;}const stock=Number(p.stockQuantity)||0;if(stock<1)return;const row=state.cart.find(x=>x.id===id);if(row){if(row.qty>=stock)return;row.qty++;}else state.cart.push({id:p.id,title:p.productName+' - '+p.title,price:Number(p.displayPrice ?? p.retailPrice),qty:1});saveCart();}
function addComboToCart(id){const b=state.comboBaskets.find(x=>x.id===id);if(!b||Number(b.availableQuantity)<1)return;const used=new Set(state.cart.filter(x=>x.type==='custom').flatMap(x=>(x.items||[]).map(i=>i.variantId)));state.cart.filter(x=>x.type!=='combo'&&x.type!=='custom'&&!String(x.id).startsWith('combo:')).forEach(x=>used.add(x.id));for(const row of state.cart.filter(x=>x.type==='combo'||String(x.id).startsWith('combo:'))){const old=state.comboBaskets.find(y=>y.id===(row.basketId||String(row.id).slice(6)));(old?.items||[]).forEach(i=>used.add(i.variantId));}if(b.items.some(i=>used.has(i.variantId))){setMessage('یکی از کالاهای این سبد قبلاً به‌صورت تکی یا در سبد ترکیبی دیگری انتخاب شده است.');return;}const key='combo:'+id;const row=state.cart.find(x=>x.id===key);if(row){if(row.qty>=Number(b.availableQuantity))return;row.qty++;}else state.cart.push({id:key,type:'combo',basketId:id,title:'سبد ترکیبی: '+b.title,qty:1});saveCart();}

function updateShippingBenefit(){
 const host=$('#shippingBenefit');
 if(host) host.textContent='هزینه حمل مستقیماً توسط شرکت حمل‌ونقل دریافت می‌شود و به مبلغ سفارش رادین اضافه نمی‌شود.';
}

function renderCart(){
  const host=$('#cartItems');
  if(!state.cart.length){
    host.innerHTML='<p class="muted">سبد خرید خالی است.</p>';
    $('#cartTotal').textContent=money(0);
    return;
  }
  host.innerHTML=state.cart.map(x=>{
    if(x.type==='custom'){const price=getCartPrice(x.id,x.qty);const names=(x.items||[]).map(i=>{const p=state.products.find(p=>p.variants?.some(v=>v.id===i.variantId));const v=p?.variants?.find(v=>v.id===i.variantId);return escapeHtml((p?.name||'کالا')+' - '+(v?.title||''))+' × '+moneyCount(i.quantity);}).join('، ');return '<div class="cart-row custom-cart-row"><div class="cart-product-info"><div class="cart-product-placeholder">رادین</div><div class="cart-product-text"><strong>سبد انتخابی مشتری</strong><div class="muted">'+names+'</div><div class="price">جمع برآوردی: '+money(price)+'</div><div class="muted">تخفیف از سود واقعی کالا هنگام ثبت سفارش محاسبه می‌شود.</div></div></div><div class="qty"><button type="button" data-remove="'+escapeHtml(x.id)+'">حذف سبد</button></div></div>';}
    if(x.type==='combo'||String(x.id).startsWith('combo:')){const price=getCartPrice(x.id,x.qty);return '<div class="cart-row"><div class="cart-product-info"><div class="cart-product-placeholder">رادین</div><div class="cart-product-text"><strong>'+escapeHtml(x.title)+'</strong><div class="price">'+money(price)+'</div><div class="muted">اجزای سبد در فاکتور جداگانه ثبت می‌شوند.</div><div class="muted">جمع این سبد: '+money(price*x.qty)+'</div></div></div><div class="qty"><button type="button" data-dec="'+escapeHtml(x.id)+'">−</button><span>'+moneyCount(x.qty)+'</span><button type="button" data-inc="'+escapeHtml(x.id)+'" '+(x.qty>=getCartStock(x.id)?'disabled':'')+'>+</button><button type="button" data-remove="'+escapeHtml(x.id)+'">حذف</button></div></div>';}
    const product=state.products.find(p=>Array.isArray(p.variants)&&p.variants.some(v=>v.id===x.id));
    const image=[product?.imageUrl,...(Array.isArray(product?.images)?product.images:[])].find(url=>typeof url==='string'&&url.trim());
    const imageHtml=image
      ? '<img class="cart-product-image" src="'+escapeHtml(image)+'" alt="'+escapeHtml(x.title)+'" loading="lazy">'
      : '<div class="cart-product-placeholder">رادین</div>';
    const variant=product?.variants?.find(v=>v.id===x.id);
    const warrantyHtml=variant?.warrantyEnabled
      ? '<div class="muted">ضمانت: '+escapeHtml(variant.warrantyMonths ? variant.warrantyMonths+' ماه' : 'مدت نامشخص')+(variant.warrantyTerms ? ' — '+escapeHtml(variant.warrantyTerms) : '')+'</div>'
      : '<div class="muted">فاقد ضمانت</div>';
    const price=getCartPrice(x.id,x.qty); return '<div class="cart-row"><div class="cart-product-info">'+imageHtml+'<div class="cart-product-text"><strong>'+escapeHtml(x.title)+'</strong><div class="price">'+money(price)+'</div>'+warrantyHtml+'<div class="muted">جمع این کالا: '+money(price*x.qty)+'</div></div></div><div class="qty"><button type="button" data-dec="'+escapeHtml(x.id)+'" aria-label="کاهش تعداد">−</button><span>'+moneyCount(x.qty)+'</span><button type="button" data-inc="'+escapeHtml(x.id)+'" aria-label="افزایش تعداد" '+(x.qty>=getCartStock(x.id)?'disabled':'')+'>+</button><button type="button" data-remove="'+escapeHtml(x.id)+'" aria-label="حذف کالا">حذف</button></div></div>';
  }).join('');
  $('#cartTotal').textContent=money(state.cart.reduce((n,x)=>n+getCartPrice(x.id,x.qty)*x.qty,0));
}let lastCartTrigger=null;
function openCart(open){
 const panel=$('#cartPanel');
 if(open){
  if(panel.classList.contains('hidden'))lastCartTrigger=document.activeElement;
  panel.classList.remove('hidden');
  $('#overlay').classList.remove('hidden');
  $('#cartClose').focus();
 }else{
  const restoreFocus=panel.contains(document.activeElement);
  panel.classList.add('hidden');
  $('#overlay').classList.add('hidden');
  if(restoreFocus&&lastCartTrigger?.isConnected)lastCartTrigger.focus();
 }
 window.dispatchEvent(new Event(open?'radin:cart-opened':'radin:cart-closed'));
}
window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!$('#cartPanel').classList.contains('hidden'))openCart(false);
});
async function loadCustomerStoreCredit(){
 const token=window.RadinCustomerAuth?.getToken();
 if(!token){state.storeCreditBalance=0n;state.referralCreditBalance=0n;renderStoreCreditPreview();return;}
 const headers={Authorization:`Bearer ${token}`};
 const [storeResult,referralResult]=await Promise.allSettled([
  fetchApiGet(apiBase+'/customer/store-credit',{headers}).then(async r=>{const x=await r.json().catch(()=>({}));if(!r.ok)throw new Error(x.message||'اعتبار خرید دریافت نشد.');return x;}),
  fetchApiGet(apiBase+'/customer/club/referrals/credits/me',{headers}).then(async r=>{const x=await r.json().catch(()=>({}));if(!r.ok)throw new Error(x.message||'اعتبار معرفی دریافت نشد.');return x;})
 ]);
 if(storeResult.status==='fulfilled')state.storeCreditBalance=BigInt(storeResult.value.availableCredit||0);
 if(referralResult.status==='fulfilled')state.referralCreditBalance=BigInt(referralResult.value.available??referralResult.value.balance??0);
 renderStoreCreditPreview();
 if(storeResult.status==='rejected'&&$('#storeCreditPreview'))$('#storeCreditPreview').textContent='دریافت اعتبار خرید در حال حاضر ممکن نیست.';
 if(referralResult.status==='rejected'&&$('#referralCreditPreview'))$('#referralCreditPreview').textContent='دریافت اعتبار معرفی در حال حاضر ممکن نیست.';
}
function renderStoreCreditPreview(){
 const host=$('#storeCreditPreview');
 const referralHost=$('#referralCreditPreview');
 if(!host)return;
 const storeCheckbox=$('#useStoreCredit');
 const referralCheckbox=$('#useReferralCredit');
 const storeAvailable=state.storeCreditBalance>0n?state.storeCreditBalance:0n;
 const referralAvailable=state.referralCreditBalance>0n?state.referralCreditBalance:0n;
 const total=BigInt(Math.max(0,Math.round(state.cart.reduce((sum,item)=>sum+getCartPrice(item.id,item.qty)*item.qty,0))));
 const storeApplied=storeCheckbox?.checked?(storeAvailable<total?storeAvailable:total):0n;
 const afterStore=total-storeApplied;
 const referralApplied=referralCheckbox?.checked?(referralAvailable<afterStore?referralAvailable:afterStore):0n;
 const payable=afterStore-referralApplied;
 const fmt=value=>window.RadinLocale.formatNumber(value);
 if(!window.RadinCustomerAuth?.getToken()){
  host.textContent='برای مشاهده و استفاده از اعتبار، ابتدا وارد حساب کاربری شو.';
  if(referralHost)referralHost.textContent='اعتبار معرفی دوستان پس از ورود به حساب نمایش داده می‌شود.';
  return;
 }
 host.textContent=`اعتبار خرید: ${fmt(storeAvailable)} تومان`+(storeCheckbox?.checked?` | مصرف این سفارش: ${fmt(storeApplied)} تومان`:' | در صورت تمایل انتخاب کن.');
 if(referralHost)referralHost.textContent=`اعتبار معرفی دوستان: ${fmt(referralAvailable)} تومان`+(referralCheckbox?.checked?` | مصرف این سفارش: ${fmt(referralApplied)} تومان`:' | مستقل از اعتبار خرید و امتیاز باشگاه است.');
 const totalHost=$('#checkoutCreditsTotal');
 if(totalHost)totalHost.textContent=`مبلغ نهایی پس از اعتبارها: ${fmt(payable)} تومان`;
}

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
    const response=await fetchApiGet(apiBase+'/customer/addresses',{headers:{Authorization:`Bearer ${token}`}});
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

document.addEventListener('click',e=>{const customSelect=e.target.closest('[data-custom-select]');if(customSelect){const id=customSelect.dataset.customSelect;const exists=state.customBasketSelections.some(x=>x.variantId===id);if(exists)state.customBasketSelections=state.customBasketSelections.filter(x=>x.variantId!==id);else{if(state.customBasketSelections.length>=15){setMessage('سبد انتخابی حداکثر می‌تواند ۱۵ مدل متفاوت داشته باشد.');return;}const used=state.cart.flatMap(x=>x.type==='custom'?(x.items||[]).map(i=>i.variantId):x.type==='combo'?(state.comboBaskets.find(b=>b.id===x.basketId)?.items||[]).map(i=>i.variantId):[x.id]);if(used.includes(id)){setMessage('این کالا در سبد خرید دیگری قرار دارد. ابتدا آن را از سبد قبلی حذف کن.');return;}state.customBasketSelections.push({variantId:id,quantity:1});}renderProducts();renderCustomBasketBuilder();return;}const customInc=e.target.closest('[data-custom-inc]');if(customInc){const item=state.customBasketSelections.find(x=>x.variantId===customInc.dataset.customInc);if(item){const stock=getCartStock(item.variantId);if(item.quantity<Math.min(10,stock))item.quantity++;}renderCustomBasketBuilder();return;}const customDec=e.target.closest('[data-custom-dec]');if(customDec){const item=state.customBasketSelections.find(x=>x.variantId===customDec.dataset.customDec);if(item&&item.quantity>1)item.quantity--;renderCustomBasketBuilder();return;}const customRemove=e.target.closest('[data-custom-remove]');if(customRemove){state.customBasketSelections=state.customBasketSelections.filter(x=>x.variantId!==customRemove.dataset.customRemove);renderCustomBasketBuilder();renderProducts();return;}const customAdd=e.target.closest('[data-custom-add-cart]');if(customAdd){if(state.customBasketSelections.length<5)return;const used=state.cart.flatMap(x=>x.type==='custom'?(x.items||[]).map(i=>i.variantId):x.type==='combo'?(state.comboBaskets.find(b=>b.id===x.basketId)?.items||[]).map(i=>i.variantId):[x.id]);if(state.cart.some(x=>x.type==='custom')||state.customBasketSelections.some(i=>used.includes(i.variantId))){setMessage('سبد انتخابی با اقلام فعلی سبد خرید هم‌پوشانی دارد یا قبلاً ساخته شده است.');return;}const id='custom:'+Date.now().toString(36);state.cart.push({id,type:'custom',title:'سبد انتخابی مشتری',qty:1,items:state.customBasketSelections.map(x=>({...x}))});state.customBasketSelections=[];saveCart();renderCustomBasketBuilder();renderProducts();setMessage('سبد انتخابی به سبد خرید اضافه شد. تخفیف سود واقعی هنگام ثبت سفارش محاسبه می‌شود.');return;}const addCombo=e.target.closest('[data-add-combo]');if(addCombo)addComboToCart(addCombo.dataset.addCombo);const add=e.target.closest('[data-add]');if(add)addToCart(add.dataset.add);const inc=e.target.closest('[data-inc]');if(inc){const x=state.cart.find(i=>i.id===inc.dataset.inc);if(x&&x.type!=='custom'&&x.qty<getCartStock(x.id))x.qty++;saveCart();}const dec=e.target.closest('[data-dec]');if(dec){const x=state.cart.find(i=>i.id===dec.dataset.dec);if(x)x.qty--;state.cart=state.cart.filter(i=>i.qty>0);saveCart();}const remove=e.target.closest('[data-remove]');if(remove){state.cart=state.cart.filter(i=>i.id!==remove.dataset.remove);saveCart();}});
const searchResultsJump=$('#searchResultsJump');
function scrollToSearchResults(){
 const showcase=$('.radin-products-showcase');
 if(!showcase||showcase.hidden)return;
 showcase.scrollIntoView({behavior:'smooth',block:'start'});
}
function updateSearchResultsJump(){
 if(!searchResultsJump)return;
 searchResultsJump.hidden=!Boolean(normalizeSearchText($('#search').value));
}
$('#search').addEventListener('input',()=>{renderProducts();updateSearchResultsJump();});
if(searchResultsJump)searchResultsJump.addEventListener('click',scrollToSearchResults);

const voiceSearchButton=$('#voiceSearch');
if(voiceSearchButton){
 const voiceSearchStatus=$('#voiceSearchStatus');
 const searchInput=$('#search');
 const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 let voiceRecognition=null;
 let voiceFallbackMode=!SpeechRecognition;
 const fallbackMessage='سرویس گفتار مرورگر در دسترس نیست. برای ادامه، میکروفون صفحه‌کلید گوشی را بزن؛ جست‌وجوی نوشتاری هم فعاله.';
 const setVoiceState=(state,message)=>{
  voiceSearchButton.classList.toggle('is-listening',state==='listening');
  voiceSearchButton.classList.toggle('is-fallback',voiceFallbackMode);
  voiceSearchButton.disabled=state==='listening';
  voiceSearchButton.setAttribute('aria-pressed',state==='listening'?'true':'false');
  voiceSearchButton.querySelector('span').textContent=state==='listening'?'در حال شنیدن…':voiceFallbackMode?'میکروفون صفحه‌کلید':'جست‌وجو با صدا';
  voiceSearchButton.setAttribute('aria-label',state==='listening'?'میکروفون فعال است':voiceFallbackMode?'استفاده از میکروفون صفحه‌کلید گوشی':'شروع جست‌وجوی صوتی');
  voiceSearchStatus.textContent=message;
 };
 const focusKeyboardVoice=()=>{
  voiceFallbackMode=true;
  setVoiceState('fallback',fallbackMessage);
  searchInput.focus();
 };
 const applyVoiceTranscript=(transcript,isFinal)=>{
  const clean=transcript.trim();
  if(!clean)return;
  searchInput.value=clean;
  searchInput.dispatchEvent(new Event('input',{bubbles:true}));
  renderProducts();
  updateSearchResultsJump();
  setVoiceState('listening',isFinal?'عبارت کامل شد؛ نتایج پایین صفحه آماده است.':'در حال تشخیص گفتار و جست‌وجوی زنده…');
  if(isFinal)requestAnimationFrame(()=>setTimeout(scrollToSearchResults,120));
 };
 if(!SpeechRecognition){
  voiceSearchButton.addEventListener('click',focusKeyboardVoice);
  voiceSearchButton.title='استفاده از میکروفون صفحه‌کلید گوشی';
  setVoiceState('fallback',fallbackMessage);
 }else{
  voiceSearchButton.addEventListener('click',()=>{
   if(voiceFallbackMode){searchInput.focus();setVoiceState('fallback',fallbackMessage);return;}
   if(voiceRecognition)return;
   const recognition=new SpeechRecognition();
   voiceRecognition=recognition;
   recognition.lang='fa-IR';
   recognition.interimResults=true;
   recognition.maxAlternatives=1;
   recognition.continuous=false;
   recognition.onstart=()=>setVoiceState('listening','میکروفون فقط هنگام این جست‌وجو فعاله؛ نام کالا یا برند رو بگو.');
   recognition.onresult=event=>{
    let transcript='';
    let isFinal=false;
    for(let i=0;i<event.results.length;i++){
     const result=event.results[i];
     const part=result?.[0]?.transcript||'';
     if(part)transcript+=(transcript?' ':'')+part;
     if(result.isFinal)isFinal=true;
    }
    applyVoiceTranscript(transcript,isFinal);
   };
   recognition.onerror=event=>{
    const messages={
     'not-allowed':'اجازهٔ میکروفون داده نشد؛ دسترسی میکروفون مرورگر را بررسی کن.',
     'service-not-allowed':fallbackMessage,
     'no-speech':'صدایی دریافت نشد؛ دوباره امتحان کن.',
     'audio-capture':'میکروفون در دسترس نیست؛ اتصال آن را بررسی کن.',
     'network':fallbackMessage
    };
    if(event.error==='network'||event.error==='service-not-allowed'){
     voiceFallbackMode=true;
     setVoiceState('fallback',messages[event.error]);
    }else{
     setVoiceState('error',messages[event.error]||'تشخیص صدا انجام نشد؛ دوباره تلاش کن یا عبارت را تایپ کن.');
    }
   };
   recognition.onend=()=>{
    voiceRecognition=null;
    voiceSearchButton.disabled=false;
    voiceSearchButton.classList.remove('is-listening');
    voiceSearchButton.setAttribute('aria-pressed','false');
    voiceSearchButton.querySelector('span').textContent=voiceFallbackMode?'میکروفون صفحه‌کلید':'جست‌وجو با صدا';
    voiceSearchButton.setAttribute('aria-label',voiceFallbackMode?'استفاده از میکروفون صفحه‌کلید گوشی':'شروع جست‌وجوی صوتی');
   };
   try{recognition.start();}
   catch(error){voiceRecognition=null;focusKeyboardVoice();}
  });
 }
}

$('#categoryFilter').addEventListener('change',e=>openCategory(e.target.value));
// Category tile clicks are bound directly when renderCategories creates each button.
$('#categoryBreadcrumb').addEventListener('click',e=>{if(e.target.closest('[data-category-root]'))openCategory(null);const p=e.target.closest('[data-category-path]');if(p)openCategory(p.dataset.categoryPath);});
$('#categoryBack').addEventListener('click',()=>{const c=getCategory(state.categoryViewId);openCategory(c?.parentId||null);});
$('#categoryHome').addEventListener('click',()=>{openCategory(null);document.querySelector('.category-section')?.scrollIntoView({behavior:'smooth',block:'start'});});
document.querySelector('.radin-products-back')?.addEventListener('click',event=>{event.preventDefault();openCategory(null);document.querySelector('.category-section')?.scrollIntoView({behavior:'smooth',block:'start'});});
document.querySelector('a.brand[href="#home"]')?.addEventListener('click',()=>{if(state.categoryViewId)openCategory(null);});
$('#cartOpen').onclick=()=>{openCart(true);loadCheckoutAddresses();loadCustomerStoreCredit();};$('#cartClose').onclick=$('#overlay').onclick=()=>openCart(false);


let checkoutWaitingForAuth = false;
let checkoutOpenAddressesAfterAuth = false;

window.addEventListener('radin:customer-authenticated', async () => {
 await loadData();
 await loadCustomerStoreCredit();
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
 state.storeCreditBalance=0n;
 state.referralCreditBalance=0n;
 renderStoreCreditPreview();
 state.pricingType='RETAIL';
 state.wholesalePermissions={cashWholesale:false,creditWholesale:false};
 state.selectedPaymentMethod='STANDARD';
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

$('#wholesalePaymentMethod')?.addEventListener('change',event=>{
 state.selectedPaymentMethod=event.target.value==='CHEQUE'?'CHEQUE':'STANDARD';
 state.pricingType=state.selectedPaymentMethod==='CHEQUE'?'WHOLESALE_CHEQUE':'WHOLESALE_CASH';
 $('#chequeTermControl')?.classList.toggle('hidden',state.selectedPaymentMethod!=='CHEQUE');
 renderProducts();renderCart();updateShippingBenefit();renderStoreCreditPreview();
 reloadCustomerComboBaskets().catch(error=>setMessage(error.message));
});
$('#chequeMonths')?.addEventListener('change',event=>{
 state.chequeMonths=Number(event.target.value)||1;
 renderProducts();renderCart();updateShippingBenefit();renderStoreCreditPreview();
 if(state.selectedPaymentMethod==='CHEQUE')reloadCustomerComboBaskets().catch(error=>setMessage(error.message));
});
$('#useStoreCredit')?.addEventListener('change',renderStoreCreditPreview);
$('#useReferralCredit')?.addEventListener('change',renderStoreCreditPreview);
$('#checkoutForm').addEventListener('submit', async e => {
 e.preventDefault();
 const message=$('#checkoutMessage');
 if(!state.cart.length){message.textContent='سبد خرید خالی است.';return;}
 if(!apiBase){message.textContent='ثبت سفارش هنوز فعال نیست؛ نشانی API فروشگاه تنظیم نشده است.';return;}
 if(typeof navigator!=='undefined'&&!navigator.onLine){message.textContent='اینترنت در دسترس نیست؛ سبد خرید محفوظ است. پس از اتصال دوباره سفارش را ثبت کن.';return;}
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
  shippingMethod:String($('#checkoutShippingMethod')?.value||''),
  paymentMethod:state.selectedPaymentMethod,
  ...(state.selectedPaymentMethod==='CHEQUE'?{chequeMonths:Number($('#chequeMonths')?.value||state.chequeMonths||1)}:{}),
 useStoreCredit:$('#useStoreCredit')?.checked===true,
  useReferralCredit:$('#useReferralCredit')?.checked===true,
  items:state.cart.filter(x=>x.type!=='combo'&&x.type!=='custom'&&!String(x.id).startsWith('combo:')).map(x=>({variantId:x.id,quantity:x.qty})),
  comboBaskets:state.cart.filter(x=>x.type==='combo'||String(x.id).startsWith('combo:')).map(x=>({basketId:x.basketId||String(x.id).slice(6),quantity:x.qty})),
  customBasketItems:state.cart.filter(x=>x.type==='custom').flatMap(x=>(x.items||[]).map(i=>({variantId:i.variantId,quantity:i.quantity})))
 };
 const button=$('#submitOrder');button.disabled=true;button.textContent='در حال ثبت سفارش…';message.textContent='';
 try{
  const checkoutFingerprint=JSON.stringify({
   addressId,
   notes:payload.notes,
   shippingMethod:payload.shippingMethod,
    paymentMethod:payload.paymentMethod,
    chequeMonths:payload.chequeMonths??null,
    useStoreCredit:payload.useStoreCredit,
    useReferralCredit:payload.useReferralCredit,
   items:[...payload.items].sort((x,y)=>x.variantId.localeCompare(y.variantId)),
   comboBaskets:[...payload.comboBaskets].sort((x,y)=>x.basketId.localeCompare(y.basketId)),
   customBasketItems:[...payload.customBasketItems].sort((x,y)=>x.variantId.localeCompare(y.variantId))
  });
  const storageKey='radin-checkout-pending-v1';
  let attempts=[];
  try{
   const saved=JSON.parse(localStorage.getItem(storageKey)||'[]');
   attempts=Array.isArray(saved)?saved:[];
  }catch{
   throw new Error('ذخیره امن درخواست سفارش در این مرورگر در دسترس نیست؛ تنظیمات ذخیره‌سازی را بررسی کن.');
  }
  const otherPending=attempts.find(x=>x?.key&&x.fingerprint!==checkoutFingerprint);
  if(otherPending){
   if(Array.isArray(otherPending.cartSnapshot)){
    state.cart=otherPending.cartSnapshot.map(item=>({...item}));
    saveCart();
    const address=$('#checkoutAddress');
    if(address) address.value=otherPending.addressId||'';
    const notesField=$('#checkoutForm [name="notes"]');
    if(notesField) notesField.value=otherPending.notes||'';
    const shippingSelect=$('#checkoutShippingMethod');
    if(shippingSelect)shippingSelect.value=otherPending.shippingMethod||'POST';
    if(otherPending.paymentMethod){
     state.selectedPaymentMethod=otherPending.paymentMethod;
     state.pricingType=otherPending.paymentMethod==='CHEQUE'?'WHOLESALE_CHEQUE':'WHOLESALE_CASH';
     const paymentSelect=$('#wholesalePaymentMethod');
     if(paymentSelect)paymentSelect.value=otherPending.paymentMethod;
     $('#chequeTermControl')?.classList.toggle('hidden',otherPending.paymentMethod!=='CHEQUE');
    }
    if(otherPending.chequeMonths){
     state.chequeMonths=Number(otherPending.chequeMonths);
     const monthsSelect=$('#chequeMonths');
     if(monthsSelect)monthsSelect.value=String(state.chequeMonths);
    }
    const credit=$('#useStoreCredit');
    if(credit) credit.checked=otherPending.useStoreCredit===true;
    const referralCredit=$('#useReferralCredit');
    if(referralCredit) referralCredit.checked=otherPending.useReferralCredit===true;
    renderStoreCreditPreview();
    throw new Error('سبد و اطلاعات سفارش قبلی بازیابی شد. لطفاً دوباره ثبت سفارش را بزن تا همان درخواست پیگیری شود.');
   }
   throw new Error('یک درخواست سفارش قبلی هنوز نتیجه قطعی ندارد. برای جلوگیری از سفارش تکراری، ابتدا همان سبد قبلی را بازسازی و پیگیری کن.');
  }
  let savedAttempt=attempts.find(x=>x?.fingerprint===checkoutFingerprint&&x?.key);
  let idempotencyKey=savedAttempt?.key;
  if(!idempotencyKey){
   idempotencyKey=globalThis.crypto?.randomUUID?.()||('rd-'+Date.now()+'-'+Math.random().toString(36).slice(2));
   attempts.push({
    fingerprint:checkoutFingerprint,
    key:idempotencyKey,
    createdAt:Date.now(),
    cartSnapshot:state.cart.map(item=>({...item})),
    addressId,
    notes:payload.notes,
    shippingMethod:payload.shippingMethod,
    paymentMethod:payload.paymentMethod,
    chequeMonths:payload.chequeMonths??null,
    useStoreCredit:payload.useStoreCredit,
    useReferralCredit:payload.useReferralCredit
   });
   try{localStorage.setItem(storageKey,JSON.stringify(attempts));}
   catch{throw new Error('امکان ذخیره شناسه پیگیری سفارش وجود ندارد؛ فضای ذخیره‌سازی مرورگر را بررسی کن.');}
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
  const totalAmount=BigInt(result.totalAmount||0);
  const appliedCredit=BigInt(result.storeCreditApplied||0);
  const appliedReferralCredit=BigInt(result.referralCreditApplied||0);
  const payableTotal=totalAmount-appliedCredit-appliedReferralCredit;
  const customBasketDiscount=BigInt(result.customBasketDiscountAmount||0);
  const downPayment=BigInt(result.downPaymentAmount||0);
  const chequeAmount=BigInt(result.chequeAmount||0);
  const fmtAmount=value=>window.RadinLocale.formatNumber(value);
  const shippingLabels={SNAPBOX:'اسنپ‌باکس (گرگان و حومه، پس‌کرایه)',POST:'پست (پس‌کرایه)',TIPAX:'تیپاکس (پس‌کرایه)',CHAPAR:'چاپار (پس‌کرایه)',MAHEX:'ماهکس (پس‌کرایه)',FREIGHT:'باربری (پس‌کرایه)'};
  const amountLines=[
   `جمع سفارش: ${fmtAmount(totalAmount)} تومان`,
   ...(customBasketDiscount>0n?[`تخفیف سبد انتخابی از سود واقعی کالاها: ${fmtAmount(customBasketDiscount)} تومان`]:[]),
   ...(appliedCredit>0n?[`اعتبار خرید مصرف‌شده: ${fmtAmount(appliedCredit)} تومان`]:[]),
   ...(appliedReferralCredit>0n?[`اعتبار معرفی دوستان مصرف‌شده: ${fmtAmount(appliedReferralCredit)} تومان`]:[]),
   `مانده پس از کسر اعتبارها: ${fmtAmount(payableTotal)} تومان`,
   ...(downPayment>0n?[`پیش‌پرداخت: ${fmtAmount(downPayment)} تومان`]:[]),
   ...(chequeAmount>0n?[`مبلغ چک: ${fmtAmount(chequeAmount)} تومان`]:[])
  ];
  const originalCart=state.cart.map(item=>({...item}));
  try{
   state.cart=[];
   saveCart();
   const pending=JSON.parse(localStorage.getItem('radin-checkout-pending-v1')||'[]');
   localStorage.setItem('radin-checkout-pending-v1',JSON.stringify(
    Array.isArray(pending)?pending.filter(x=>x?.key!==idempotencyKey):[]
   ));
  }catch(cleanupError){
   state.cart=originalCart;
   try{saveCart();}catch{}
   throw new Error('سفارش در سرور ثبت شده، اما تأیید محلی آن کامل نشد. سبد را تغییر نده؛ با همین سبد دوباره ثبت سفارش را بزن تا همان سفارش پیگیری شود.');
  }
  await loadCustomerStoreCredit();
  e.currentTarget.reset();
  renderStoreCreditPreview();
  message.textContent=[
   `${result.message||'سفارش ثبت شد.'} شماره سفارش: ${result.orderNumber}.`,
   ...amountLines,
   `روش ارسال: ${shippingLabels[result.shippingMethod]||shippingLabels[payload.shippingMethod]||"ثبت‌شده"}`,
   result.shippingMessage||''
  ].filter(Boolean).join(' | ');
  message.classList.add('success');
 }catch(error){message.textContent=error.message||'ارتباط با سرور برقرار نشد.';message.classList.remove('success');}
 finally{button.disabled=false;button.textContent='ثبت درخواست سفارش';}
});

let installPrompt;$('#installBtn').classList.remove('hidden');window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#installBtn').classList.remove('hidden');});$('#installBtn').onclick=async()=>{if(!installPrompt){alert('برای نصب رادین، از منوی مرورگر گزینه «افزودن به صفحه اصلی» یا «نصب برنامه» را انتخاب کن.');return;}installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('#installBtn').classList.remove('hidden');};
if('serviceWorker' in navigator && location.protocol.startsWith('http')) {
 let controllerReloaded=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(controllerReloaded)return;
  controllerReloaded=true;
  window.location.reload();
 });
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
  .then(registration=>registration.update())
  .catch(()=>{});
}
updateCartBadge();renderCart();loadData();renderStoreCreditPreview();if(window.RadinCustomerAuth?.getToken())loadCustomerStoreCredit();

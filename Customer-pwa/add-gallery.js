const fs = require('fs');

const file = 'app.js';
const source = fs.readFileSync(file, 'utf8');

const start = source.indexOf('function renderProducts(){');
const end = source.indexOf('function getCartStock(id)', start);

if (start < 0 || end < 0) {
  console.error('خطا: محدوده تابع پیدا نشد؛ فایل اصلی تغییر نکرد.');
  process.exit(1);
}

const replacement = String.raw`function renderProducts(){
 const q=$('#search').value.trim().toLocaleLowerCase('fa');
 const cat=state.categoryViewId;
 const branch=getCategoryBranchIds(cat);
 const list=state.products.filter(p=>(!cat||branch.has(p.category?.id))&&(String(p.name||"")+" "+String(p.brand||"")).toLocaleLowerCase("fa").includes(q));
 $('#products').innerHTML=list.map(p=>{
  const images=[...new Set([...(Array.isArray(p.images)?p.images:[]),p.imageUrl].filter(Boolean))].slice(0,5);
  const imageHtml=images.length?'<button type="button" class="product-gallery-open" data-gallery-product="'+escapeHtml(p.id)+'" aria-label="مشاهده تصاویر '+escapeHtml(p.name)+'"><img class="product-image" src="'+escapeHtml(images[0])+'" alt="'+escapeHtml(p.name)+'" loading="lazy">'+(images.length>1?'<span class="gallery-image-count">'+images.length+' تصویر</span>':'')+'</button>':'';
  return '<article class="product">'+imageHtml+'<div class="muted">'+escapeHtml(p.category?.name||'محصول')+'</div><h3>'+escapeHtml(p.name)+'</h3>'+(p.brand?'<div class="brand-name">برند: '+escapeHtml(p.brand)+'</div>':'')+(p.description?'<div class="muted">'+escapeHtml(p.description)+'</div>':'')+p.variants.map(v=>'<div class="variant"><div><div>'+escapeHtml(v.title)+'</div><div class="price">'+money(v.retailPrice)+'</div><div class="stock">'+(v.stockQuantity>0?'موجود':'ناموجود')+'</div></div><button class="add" data-add="'+escapeHtml(v.id)+'" '+(v.stockQuantity<1?'disabled':'')+'>افزودن</button></div>').join('')+'</article>';
 }).join('');
 if(!list.length)setMessage('محصولی با این جست‌وجو پیدا نشد.');else setMessage('',false);
}
`;

const updated = source.slice(0, start) + replacement + source.slice(end);
new Function(updated);
console.log('فایل کمکی آماده است؛ کد جدید از نظر نحوی معتبر است.');

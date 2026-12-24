/* RADIN — mobile bottom navigation actions */
(()=>{
 const nav=document.querySelector('.radin-bottom-nav');
 if(!nav)return;
 nav.addEventListener('click',event=>{
  const item=event.target.closest('[data-bottom-nav]');
  if(!item)return;
  nav.querySelectorAll('[data-bottom-nav]').forEach(node=>node.classList.toggle('is-active',node===item));
  if(item.dataset.bottomNav==='cart')document.getElementById('cartOpen')?.click();
  if(item.dataset.bottomNav==='account')document.getElementById('accountOpen')?.click();
 });
 const syncCart=()=>{
  const source=document.getElementById('cartCount');
  const target=document.getElementById('bottomCartCount');
  if(source&&target)target.textContent=source.textContent||'۰';
 };
 syncCart();
 const source=document.getElementById('cartCount');
 if(source&&'MutationObserver'in window)new MutationObserver(syncCart).observe(source,{childList:true,subtree:true,characterData:true});
})();

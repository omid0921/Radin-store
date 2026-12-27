/* RADIN — mobile bottom navigation actions */
(()=>{
 const nav=document.querySelector('.radin-bottom-nav');
 if(!nav)return;

 const setActive=item=>{
  nav.querySelectorAll('[data-bottom-nav]').forEach(node=>{
   const active=node===item;
   node.classList.toggle('is-active',active);
   if(active)node.setAttribute('aria-current','page');
   else node.removeAttribute('aria-current');
  });
 };

 nav.addEventListener('click',event=>{
  const item=event.target.closest('[data-bottom-nav]');
  if(!item)return;

  const action=item.dataset.bottomNav;
  if(action==='home'||action==='categories'){
   // Close either drawer before navigating to the requested storefront section.
   document.getElementById('cartClose')?.click();
   window.RadinCustomerAuth?.closeAccount?.();
   setActive(item);
   return;
  }

  if(action==='cart'){
   // Close the account first, then use the existing cart entry point.
   window.RadinCustomerAuth?.closeAccount?.();
   document.getElementById('cartOpen')?.click();
   setActive(item);
   return;
  }

  if(action==='account'){
   setActive(item);
   document.getElementById('accountOpen')?.click();
  }
 });

 window.addEventListener('radin:account-opened',()=>{
  const account=nav.querySelector('[data-bottom-nav="account"]');
  if(account)setActive(account);
 });

 window.addEventListener('radin:cart-opened',()=>{
  const cart=nav.querySelector('[data-bottom-nav="cart"]');
  if(cart)setActive(cart);
 });

 window.addEventListener('radin:cart-closed',()=>{
  const accountPanel=document.getElementById('accountPanel');
  const target=accountPanel&&!accountPanel.classList.contains('hidden')?'account':'home';
  const item=nav.querySelector('[data-bottom-nav="'+target+'"]');
  if(item)setActive(item);
 });

 window.addEventListener('radin:account-closed',()=>{
  const home=nav.querySelector('[data-bottom-nav="home"]');
  if(home)setActive(home);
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
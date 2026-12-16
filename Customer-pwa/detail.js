(() => {
  const detail = document.getElementById('productDetail');
  const content = document.getElementById('detailContent');
  const back = document.getElementById('detailBack');
  const main = document.querySelector('main');

  if (!detail || !content || !back || !main) {
    console.error('ساختار صفحه جزئیات کامل نیست.');
    return;
  }

  let productId = null;
  let variantId = null;
  let quantity = 1;

  function getProduct() {
    return state.products.find(p => p.id === productId);
  }

  function getVariant() {
    const p = getProduct();
    return p?.variants?.find(v => v.id === variantId);
  }

  function availableStock(v) {
    if (!v) return 0;
    const inCart = state.cart.find(x => x.id === v.id)?.qty || 0;
    return Math.max(0, Number(v.stockQuantity) - inCart);
  }

  function render() {
    const p = getProduct();
    if (!p) return;

    const images = [...new Set([
      p.imageUrl,
      ...(Array.isArray(p.images) ? p.images : [])
    ].filter(Boolean))].slice(0, 5);

    const v = getVariant();
    const stock = availableStock(v);

    content.innerHTML = `
      <div class="detail-layout">
        <div class="detail-gallery">
          ${images.length
            ? `<button type="button" class="detail-image-open" data-gallery-product="${escapeHtml(p.id)}">
                 <img class="detail-main-image" src="${escapeHtml(images[0])}" alt="${escapeHtml(p.name)}">
               </button>
               <div class="detail-thumbs">
                 ${images.map((src, i) => `
                   <button type="button" class="detail-thumb" data-gallery-product="${escapeHtml(p.id)}" aria-label="تصویر ${i + 1}">
                     <img src="${escapeHtml(src)}" alt="">
                   </button>`).join('')}
               </div>`
            : '<div class="detail-main-image">تصویری ثبت نشده است</div>'}
        </div>

        <div class="detail-info">
          <h2>${escapeHtml(p.name)}</h2>
          ${p.brand ? `<div class="brand-name">برند: ${escapeHtml(p.brand)}</div>` : ''}
          ${p.description ? `<p class="detail-description">${escapeHtml(p.description)}</p>` : ''}

          <h3>انتخاب نوع محصول</h3>
          ${(p.variants || []).filter(x => Number(x.stockQuantity) > 0).map(x => `
            <div class="detail-variant ${x.id === variantId ? 'selected' : ''}">
              <div>
                <strong>${escapeHtml(x.title)}</strong>
                <div class="price">${money(x.retailPrice)}</div>
                <div class="detail-stock">${Number(x.stockQuantity) > 0 ? 'موجود' : 'ناموجود'}</div>
      ${x.warrantyEnabled ? '<div class="muted">ضمانت: '+escapeHtml(x.warrantyMonths ? x.warrantyMonths+' ماه' : 'مدت نامشخص')+(x.warrantyTerms ? ' — '+escapeHtml(x.warrantyTerms) : '')+'</div>' : '<div class="muted">فاقد ضمانت</div>'}
              </div>
              <button type="button" class="detail-select" data-detail-variant="${escapeHtml(x.id)}">
                ${x.id === variantId ? 'انتخاب شده' : 'انتخاب'}
              </button>
            </div>`).join('')}

          ${v ? `
            <div class="detail-qty">
              <span>تعداد:</span>
              <button type="button" data-detail-plus ${quantity >= stock ? 'disabled' : ''}>+</button>
              <strong>${moneyCount(quantity)}</strong>
              <button type="button" data-detail-minus ${quantity <= 1 ? 'disabled' : ''}>−</button>
            </div>
            <div class="detail-stock">موجودی قابل سفارش: ${moneyCount(stock)}</div>
            <button type="button" class="detail-add" data-detail-add ${stock < 1 ? 'disabled' : ''}>
              افزودن به سبد خرید
            </button>` : '<p class="muted">این محصول تنوع فعالی ندارد.</p>'}
          <p id="detailNotice" class="muted" aria-live="polite"></p>
        </div>
      </div>`;
  }

  function openProduct(id) {
    const p = state.products.find(x => x.id === id);
    if (!p) return;
    if (!(p.variants || []).some(x => Number(x.stockQuantity) > 0)) {
      closeProduct();
      return;
    }

    productId = id;
    variantId = p.variants?.find(x => Number(x.stockQuantity) > 0)?.id || p.variants?.[0]?.id || null;
    quantity = 1;

    render();
    main.classList.add('hidden');
    detail.classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function closeProduct() {
    detail.classList.add('hidden');
    main.classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  document.addEventListener('click', e => {
    const open = e.target.closest('[data-detail-product]');
    if (open) {
      openProduct(open.dataset.detailProduct);
      return;
    }
  });

  content.addEventListener('click', e => {
    const select = e.target.closest('[data-detail-variant]');
    if (select) {
      variantId = select.dataset.detailVariant;
      quantity = 1;
      render();
      return;
    }

    if (e.target.closest('[data-detail-plus]')) {
      const v = getVariant();
      if (quantity < availableStock(v)) quantity++;
      render();
      return;
    }

    if (e.target.closest('[data-detail-minus]')) {
      quantity = Math.max(1, quantity - 1);
      render();
      return;
    }

    if (e.target.closest('[data-detail-add]')) {
      const v = getVariant();
      if (!v || quantity > availableStock(v)) {
        render();
        return;
      }

      const amount = quantity;
      for (let i = 0; i < amount; i++) addToCart(v.id);

      render();
      const notice = document.getElementById('detailNotice');
      if (notice) notice.textContent = 'محصول به سبد خرید اضافه شد.';
    }
  });

  back.addEventListener('click', closeProduct);
})();

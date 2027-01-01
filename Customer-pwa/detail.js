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

    const images = productGalleryImages(p);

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
          ${(p.variants || []).map(x => `
            <div class="detail-variant ${x.id === variantId ? 'selected' : ''}">
              <div>
                <strong>${escapeHtml(x.title)}</strong>
                <div class="price">${money(x.displayPrice ?? x.retailPrice)}</div>
                <div class="detail-stock">${Number(x.stockQuantity) > 0 ? 'موجودی: ' + moneyCount(x.stockQuantity) + ' عدد' : 'ناموجود — موجودی: ۰ عدد'}</div>
      ${x.warrantyEnabled ? '<div class="muted">ضمانت: '+escapeHtml(x.warrantyMonths ? x.warrantyMonths+' ماه' : 'مدت نامشخص')+(x.warrantyTerms ? ' — '+escapeHtml(x.warrantyTerms) : '')+'</div>' : '<div class="muted">فاقد ضمانت</div>'}
              </div>
              <button type="button" class="detail-select" data-detail-variant="${escapeHtml(x.id)}" ${Number(x.stockQuantity)>0 ? "" : "disabled"}>
                ${x.id === variantId ? 'انتخاب شده' : Number(x.stockQuantity)>0 ? 'انتخاب' : 'ناموجود'}
              </button>
            </div>`).join('')}

          ${v ? `
            <div class="detail-qty">
              <span>تعداد:</span>
              <button type="button" data-detail-plus ${quantity >= stock ? 'disabled' : ''}>+</button>
              <strong>${moneyCount(quantity)}</strong>
              <button type="button" data-detail-minus ${quantity <= 1 ? 'disabled' : ''}>−</button>
            </div>
            <div class="detail-stock">موجودی قابل سفارش برای این تنوع: ${moneyCount(stock)} عدد</div>
            <button type="button" class="detail-add" data-detail-add ${stock < 1 ? 'disabled' : ''}>
              افزودن به سبد خرید
            </button>` : '<p class="muted">این محصول تنوع فعالی ندارد.</p>'}
          <p id="detailNotice" class="muted" aria-live="polite"></p>
          <section data-product-reviews style="margin-top:24px;padding-top:18px;border-top:1px solid #e8e2d9">
            <h3>نظر و تجربه خریداران</h3>
            <div data-review-summary class="muted">در حال دریافت نظرها...</div>
            <div data-review-list></div>
            <div data-review-form></div>
          </section>
        </div>
      </div>`;
  }


  async function loadProductReviews(id) {
    const section = content.querySelector("[data-product-reviews]");
    if (!section) return;
    const summary = section.querySelector("[data-review-summary]");
    const list = section.querySelector("[data-review-list]");
    const form = section.querySelector("[data-review-form]");
    const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    }[c]));
    const base = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
    const token = window.RadinCustomerAuth?.getToken?.();
    try {
      const response = await fetch(base + "/customer/products/" + encodeURIComponent(id) + "/reviews", {
        headers: token ? { Authorization: "Bearer " + token } : {}
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "دریافت نظرها ناموفق بود.");
      if (productId !== id) return;
      summary.textContent = data.total
        ? `امتیاز ${data.average} از ۵ بر اساس ${data.total} نظر تأییدشده`
        : "هنوز نظری برای این محصول ثبت نشده است.";
      list.innerHTML = data.items.length ? data.items.map(x => `
        <article style="padding:12px 0;border-bottom:1px solid #eee">
          <div style="color:#b66b19">${"★".repeat(x.rating)}${"☆".repeat(5-x.rating)}</div>
          <strong>${esc(x.title)}</strong>
          <p style="white-space:pre-wrap">${esc(x.body)}</p>
          ${x.adminReply ? `<p><b>پاسخ رادین:</b> ${esc(x.adminReply)}</p>` : ""}
        </article>`).join("") : "";
      if (data.eligible?.length) {
        form.innerHTML = `
          <h4>ثبت نظر درباره خرید خودت</h4>
          <form data-review-submit>
            <label>کالای خریداری‌شده</label>
            <select name="orderItemId" required>
              ${data.eligible.map(x => `<option value="${esc(x.id)}">${esc(x.productTitle)} — ${esc(x.variantTitle)}</option>`).join("")}
            </select>
            <label>امتیاز</label>
            <select name="rating" required>
              <option value="5">۵ - عالی</option><option value="4">۴ - خوب</option>
              <option value="3">۳ - متوسط</option><option value="2">۲ - ضعیف</option><option value="1">۱ - بسیار ضعیف</option>
            </select>
            <label>عنوان نظر</label><input name="title" minlength="3" maxlength="120" required>
            <label>تجربه شما</label><textarea name="body" minlength="10" maxlength="3000" rows="4" required></textarea>
            <button class="btn" type="submit">ارسال نظر برای بررسی</button>
            <p data-review-message aria-live="polite"></p>
          </form>`;
      } else {
        form.innerHTML = token
          ? '<p class="muted">برای ثبت نظر، باید این کالا را خریده و تحویل گرفته باشی و آن را مرجوع نکرده باشی.</p>'
          : '<p class="muted">برای ثبت نظر خرید، ابتدا وارد حساب کاربری شو.</p>';
      }
    } catch (e) {
      summary.textContent = e.message;
    }
  }

  function openProduct(id, productData) {
    let p = state.products.find(x => x.id === id);
    if (!p && productData && productData.id === id) {
      state.products.push(productData);
      p = productData;
    }
    if (!p) return;
    if (!(p.variants || []).some(x => Number(x.stockQuantity) > 0)) {
      closeProduct();
      return;
    }

    productId = id;
    variantId = p.variants?.find(x => Number(x.stockQuantity) > 0)?.id || p.variants?.[0]?.id || null;
    quantity = 1;

    render();
    loadProductReviews(id);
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


  content.addEventListener("submit", async e => {
    const form = e.target.closest("[data-review-submit]");
    if (!form) return;
    e.preventDefault();
    const message = form.querySelector("[data-review-message]");
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const base = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
      const token = window.RadinCustomerAuth?.getToken?.();
      if (!token) throw new Error("ابتدا وارد حساب کاربری شو.");
      const fd = new FormData(form);
      const response = await fetch(base + "/customer/products/" + encodeURIComponent(productId) + "/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({
          orderItemId: fd.get("orderItemId"),
          rating: Number(fd.get("rating")),
          title: String(fd.get("title") || "").trim(),
          body: String(fd.get("body") || "").trim()
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "ثبت نظر انجام نشد.");
      message.textContent = data.message || "نظر شما ثبت شد.";
      form.reset();
      await loadProductReviews(productId);
    } catch (err) {
      message.textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  });

  window.RadinOpenProductDetail = (id, productData) => openProduct(id, productData);

  back.addEventListener('click', closeProduct);
})();

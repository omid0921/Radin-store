(() => {
  const toEnglishDigits = value => value.replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  const $ = id => document.getElementById(id);
  const api = (path, options = {}) => fetch(`${(window.RADIN_CONFIG?.API_BASE_URL || '').replace(/\/$/, '')}/customer${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(localStorage.getItem('radin-customer-token')
        ? { Authorization: `Bearer ${localStorage.getItem('radin-customer-token')}` }
        : {}),
      ...(options.headers || {})
    }
  });

  const message = (text, error = false) => {
    $('accountMessage').textContent = text;
    $('accountMessage').style.color = error ? '#b42318' : '#287a48';
  };

  let lastAccountTrigger = null;

  const openAccount = async () => {
    lastAccountTrigger = document.activeElement;
    document.getElementById("cartPanel")?.classList.add("hidden");
    document.getElementById("overlay")?.classList.add("hidden");
    $('accountPanel').classList.remove('hidden');
    $('accountAccountOverlay')?.classList.remove('hidden');
    $('accountClose').focus();
    window.dispatchEvent(new Event('radin:cart-closed'));
    window.dispatchEvent(new Event('radin:account-opened'));
    message('');
    if (localStorage.getItem('radin-customer-token')) await loadProfile();
  };

  const closeAccount = () => {
    const restoreFocus = $('accountPanel').contains(document.activeElement);
    $('accountPanel').classList.add('hidden');
    $('accountAccountOverlay')?.classList.add('hidden');
    if (restoreFocus && lastAccountTrigger?.isConnected) lastAccountTrigger.focus();
    window.dispatchEvent(new Event('radin:account-closed'));
  };

  let pendingWholesaleType = null;
  let accountOrdersPage = 1;

  window.RadinCustomerAuth = {
    getToken: () => localStorage.getItem('radin-customer-token'),
    openAccount,
    closeAccount,
    openWholesaleApplication: async type => {
      const selectedType = type === "CREDIT" ? "CREDIT" : "CASH";
      pendingWholesaleType = selectedType;
      await openAccount();
      if (localStorage.getItem("radin-customer-token")) {
        pendingWholesaleType = null;
        openWholesaleForm(selectedType);
      }
    }
  };

  let otpCountdownInterval = null;
  let otpCountdownEndsAt = 0;
  let otpCountdownMobile = '';

  function stopOtpCountdown() {
    if (otpCountdownInterval) clearInterval(otpCountdownInterval);
    otpCountdownInterval = null;
    otpCountdownEndsAt = 0;
    otpCountdownMobile = '';
    $('otpCountdown').textContent = '';
    $('otpCountdown').classList.add('hidden');
    $('requestOtp').disabled = false;
  }

  function startOtpCountdown(seconds, mobile) {
    const duration = Math.max(1, Math.min(900, Math.ceil(Number(seconds) || 60)));
    if (otpCountdownInterval) clearInterval(otpCountdownInterval);
    otpCountdownMobile = mobile;
    otpCountdownEndsAt = Date.now() + duration * 1000;
    $('requestOtp').disabled = true;
    $('otpCountdown').classList.remove('hidden');

    const render = () => {
      const remaining = Math.max(0, Math.ceil((otpCountdownEndsAt - Date.now()) / 1000));
      if (!remaining) {
        clearInterval(otpCountdownInterval);
        otpCountdownInterval = null;
        otpCountdownEndsAt = 0;
        otpCountdownMobile = '';
        $('otpCountdown').textContent = 'اکنون می‌توانی دوباره کد درخواست کنی.';
        $('requestOtp').disabled = false;
        return;
      }
      const minutes = String(Math.floor(remaining / 60)).padStart(2, '0');
      const secs = String(remaining % 60).padStart(2, '0');
      const time = (minutes + ':' + secs).replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
      $('otpCountdown').textContent = 'درخواست دوباره کد تا ' + time + ' دیگر فعال می‌شود.';
    };

    render();
    otpCountdownInterval = setInterval(render, 250);
  }

  async function requestOtp() {
    const mobile = $('accountMobile').value.trim();
    if (!mobile) return message('شماره موبایل را وارد کن.', true);

    $('requestOtp').disabled = true;
    let receivedResponse = false;
    try {
      const response = await api('/request-otp', {
        method: 'POST',
        body: JSON.stringify({ mobile })
      });
      receivedResponse = true;
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (Number(data.retryAfterSeconds) > 0) {
          startOtpCountdown(data.retryAfterSeconds, mobile);
        }
        throw new Error(data.message || 'ارسال کد انجام نشد.');
      }
      $('otpSection').classList.remove('hidden');
      startOtpCountdown(Number(data.retryAfterSeconds) || 60, mobile);
      message(data.message || 'در صورت معتبر بودن شماره، کد ارسال می‌شود.');
    } catch (error) {
      if (!receivedResponse) startOtpCountdown(60, mobile);
      message(error.message || 'ارتباط با سرور برقرار نشد؛ یک دقیقه دیگر دوباره تلاش کن.', true);
    } finally {
      if (!otpCountdownInterval && Date.now() >= otpCountdownEndsAt) {
        $('requestOtp').disabled = false;
      }
    }
  }

  async function verifyOtp() {
    const mobile = $('accountMobile').value.trim();
    const code = toEnglishDigits($('accountOtp').value.trim());
    const fullName = $('accountFullName').value.trim();

    if (!/^[0-9]{6}$/.test(code)) return message('کد باید ۶ رقم باشد.', true);

    $('verifyOtp').disabled = true;
    try {
      const body = { mobile, code };
      if (fullName) body.fullName = fullName;

      const response = await api('/verify-otp', {
        method: 'POST',
        body: JSON.stringify(body)
      });
      const data = await response.json();

      if (!response.ok) {
        if (data.message?.includes('نام و نام خانوادگی')) {
          $('accountNameLabel').classList.remove('hidden');
          $('accountFullName').focus();
        }
        throw new Error(data.message || 'تأیید کد انجام نشد.');
      }

      localStorage.setItem('radin-customer-token', data.token);
      $('accountLogin').classList.add('hidden');
      await loadProfile();
      if (localStorage.getItem('radin-customer-token')) {
        window.dispatchEvent(new Event('radin:customer-authenticated'));
        if (pendingWholesaleType) {
          const selectedType = pendingWholesaleType;
          pendingWholesaleType = null;
          openWholesaleForm(selectedType);
        }
      }
      message('ورود با موفقیت انجام شد.');
    } catch (error) {
      message(error.message, true);
    } finally {
      $('verifyOtp').disabled = false;
    }
  }

  async function loadProfile() {
    try {
      const response = await api('/me');
      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        localStorage.removeItem('radin-customer-token');
        window.dispatchEvent(new Event('radin:customer-logged-out'));
        $('accountProfile').classList.add('hidden');
        $('accountLogin').classList.remove('hidden');
        message(data.message || 'نشست حساب کاربری منقضی شده است؛ دوباره وارد شو.', true);
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || 'دریافت اطلاعات حساب در حال حاضر ممکن نیست.');
      }

      $('accountLogin').classList.add('hidden');
      $('accountProfile').classList.remove('hidden');
      $('accountWelcome').textContent = `سلام ${data.customer.fullName} عزیز`;
      loadWholesaleApplications();
    } catch (error) {
      // Keep the saved session on network/server failures; only an explicit 401 revokes it.
      $('accountProfile').classList.add('hidden');
      $('accountLogin').classList.remove('hidden');
      message(error.message || 'ارتباط با سرور برقرار نشد؛ نشست حساب شما محفوظ است.', true);
    }
  }

  async function loadOrders(page = 1) {
    $('accountOrderList').textContent = 'در حال دریافت سفارش‌ها…';
    try {
      const response = await api(`/orders?page=${Math.max(1, Number(page) || 1)}&limit=10`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'دریافت سفارش‌ها انجام نشد.');

      const list = $('accountOrderList');
      list.replaceChildren();
      accountOrdersPage = data.pagination?.page || 1;

      if (!data.orders?.length) {
        list.textContent = 'هنوز سفارشی ثبت نکرده‌ای.';
        return;
      }

      const statusLabels = {
        PENDING_REVIEW: 'در انتظار بررسی',
        CONFIRMED: 'تأییدشده',
        PREPARING: 'در حال آماده‌سازی',
        SHIPPED: 'ارسال‌شده',
        DELIVERED: 'تحویل‌شده',
        CANCELLED: 'لغوشده',
        EXPIRED: 'منقضی‌شده'
      };
      const paymentLabels = {
        UNPAID: 'پرداخت‌نشده',
        PAID: 'پرداخت‌شده',
        REFUNDED: 'بازپرداخت‌شده'
      };
      const methodLabels = { STANDARD: 'عادی', CHEQUE: 'چکی' };
      const shippingLabels = {
        SNAPBOX: 'اسنپ‌باکس (گرگان و حومه، پس‌کرایه)',
        POST: 'پست (پس‌کرایه)',
        TIPAX: 'تیپاکس (پس‌کرایه)',
        CHAPAR: 'چاپار (پس‌کرایه)',
        MAHEX: 'ماهکس (پس‌کرایه)',
        FREIGHT: 'باربری (پس‌کرایه)'
      };

      let returnIntakeItems = [];
      try {
        const intakeResponse = await api('/club/feedback/mine?feedbackPage=1&feedbackPageSize=100');
        const intakeData = await intakeResponse.json();
        if (intakeResponse.ok) {
          returnIntakeItems = (intakeData.items || []).filter(item => String(item.title || '').startsWith('[RETURN-REQUEST] '));
        }
      } catch (_) {}

      data.orders.forEach(order => {
        const card = document.createElement('article');
        card.className = 'account-order-card';

        const heading = document.createElement('strong');
        heading.textContent = `سفارش ${order.orderNumber}`;
        const date = document.createElement('p');
        date.textContent = `تاریخ: ${order.createdAt ? window.RadinLocale.formatDateTime(order.createdAt) : 'ثبت نشده'}`;
        const status = document.createElement('p');
        status.textContent = `وضعیت: ${statusLabels[order.status] || order.status} | پرداخت: ${paymentLabels[order.paymentStatus] || order.paymentStatus} | روش: ${methodLabels[order.paymentMethod] || 'نامشخص'}`;
        const total = document.createElement('p');
        total.textContent = `مبلغ: ${window.RadinLocale.formatMoney(order.totalAmount)}`;

        card.append(heading, date, status, total);

        const delivery = document.createElement('p');
        const deliveryDetails = [
          order.addressTitle ? `نشانی: ${order.addressTitle}` : '',
          order.recipientName ? `گیرنده: ${order.recipientName}` : '',
          order.recipientMobile ? `موبایل گیرنده: ${order.recipientMobile}` : '',
          order.province,
          order.city,
          order.address,
          order.plaque ? `پلاک: ${order.plaque}` : '',
          order.unit ? `واحد: ${order.unit}` : '',
          order.postalCode ? `کد پستی: ${order.postalCode}` : ''
        ].filter(Boolean);
        delivery.textContent = deliveryDetails.length
          ? `اطلاعات تحویل: ${deliveryDetails.join(' | ')}`
          : 'اطلاعات نشانی برای این سفارش ثبت نشده است.';
        card.append(delivery);

        if (order.shippingMethod) {
          const shipping = document.createElement('p');
          shipping.textContent = 'روش ارسال: ' + (shippingLabels[order.shippingMethod] || 'ثبت‌شده');
          card.append(shipping);
        }
        if (order.shippingTrackingCode) {
          const tracking = document.createElement('p');
          tracking.textContent = 'کد رهگیری مرسوله: ' + order.shippingTrackingCode;
          tracking.dir = 'auto';
          card.append(tracking);
          const trackingHelp = document.createElement('p');
          trackingHelp.textContent = 'برای پیگیری مرسوله، کد را در سامانه یا شعبه شرکت حمل‌ونقل انتخاب‌شده استفاده کن.';
          card.append(trackingHelp);
        } else if (order.shippingMethod) {
          const trackingPending = document.createElement('p');
          trackingPending.textContent = 'کد رهگیری پس از تحویل بسته به شرکت حمل‌ونقل در همین صفحه نمایش داده می‌شود.';
          card.append(trackingPending);
        }

        if (order.notes) {
          const notes = document.createElement('p');
          notes.textContent = `توضیحات سفارش: ${order.notes}`;
          card.append(notes);
        }

        order.items.forEach(item => {
          const line = document.createElement('p');
          line.textContent = `${item.productTitle} - تعداد ${item.quantity}`;
          card.append(line);

          if (item.warrantyEnabled) {
            const warrantyLine = document.createElement('p');
            const start = item.warrantyStartAt
              ? window.RadinLocale.formatDate(item.warrantyStartAt)
              : 'پس از تحویل فعال می‌شود';
            const end = item.warrantyEndAt
              ? window.RadinLocale.formatDate(item.warrantyEndAt)
              : '';

            warrantyLine.textContent =
              `ضمانت: ${item.warrantyMonths || 'مدت نامشخص'} ماه | شروع: ${start}${end ? ' | پایان: '+end : ''}${item.warrantyTerms ? ' | '+item.warrantyTerms : ''}`;
            card.append(warrantyLine);
          } else {
            const warrantyLine = document.createElement('p');
            warrantyLine.textContent = 'فاقد ضمانت';
            card.append(warrantyLine);
          }
        });

        const existingIntakes = returnIntakeItems.filter(item => String(item.body || '').includes('شناسه سفارش: ' + order.id + '\\n'));
        if (existingIntakes.length) {
          const intakeHeading = document.createElement('strong');
          intakeHeading.textContent = 'درخواست‌های مرجوعی ارسالی';
          card.append(intakeHeading);
          const intakeStatus = { NEW: 'دریافت شد؛ در انتظار بررسی', IN_REVIEW: 'در حال بررسی', ANSWERED: 'پاسخ داده شد', CLOSED: 'بسته شد' };
          existingIntakes.forEach(item => {
            const entry = document.createElement('p');
            entry.textContent = (item.title || '').replace('[RETURN-REQUEST] ', '') + ' · ' + (intakeStatus[item.status] || item.status) + (item.adminReply ? ' · پاسخ: ' + item.adminReply : '');
            card.append(entry);
          });
        }

        const intakeForm = document.createElement('form');
        intakeForm.className = 'account-order-return-request';
        const intakeHeading = document.createElement('strong');
        intakeHeading.textContent = 'درخواست بررسی مرجوعی';
        const itemSelect = document.createElement('select');
        itemSelect.required = true;
        itemSelect.setAttribute('aria-label', 'انتخاب کالای سفارش برای درخواست مرجوعی');
        const itemPlaceholder = document.createElement('option');
        itemPlaceholder.value = '';
        itemPlaceholder.textContent = 'کالای موردنظر را انتخاب کن';
        itemSelect.append(itemPlaceholder);
        (order.items || []).forEach((item, index) => {
          const option = document.createElement('option');
          option.value = String(index);
          option.textContent = item.productTitle + (item.variantTitle ? ' · ' + item.variantTitle : '') + ' · تعداد خرید: ' + item.quantity;
          itemSelect.append(option);
        });
        const quantityInput = document.createElement('input');
        quantityInput.type = 'number';
        quantityInput.min = '1';
        quantityInput.step = '1';
        quantityInput.value = '1';
        quantityInput.required = true;
        quantityInput.setAttribute('aria-label', 'تعداد کالای درخواستی');
        const reasonInput = document.createElement('textarea');
        reasonInput.required = true;
        reasonInput.minLength = 10;
        reasonInput.maxLength = 1500;
        reasonInput.placeholder = 'علت درخواست و توضیح مشکل را بنویس…';
        reasonInput.setAttribute('aria-label', 'علت درخواست مرجوعی');
        const submit = document.createElement('button');
        submit.type = 'submit';
        submit.textContent = 'ارسال برای بررسی مدیریت';
        const intakeMessage = document.createElement('p');
        intakeMessage.setAttribute('aria-live', 'polite');
        intakeForm.append(intakeHeading, itemSelect, quantityInput, reasonInput, submit, intakeMessage);
        intakeForm.addEventListener('submit', async event => {
          event.preventDefault();
          const selectedIndex = Number(itemSelect.value);
          const selectedItem = order.items?.[selectedIndex];
          const quantity = Number(quantityInput.value);
          const reasonText = reasonInput.value.trim();
          if (!selectedItem || !Number.isInteger(quantity) || quantity < 1 || quantity > selectedItem.quantity || reasonText.length < 10) {
            intakeMessage.textContent = 'کالا، تعداد و توضیح معتبر را بررسی کن.';
            return;
          }
          submit.disabled = true;
          intakeMessage.textContent = 'در حال ارسال درخواست…';
          try {
            const response = await api('/club/feedback', {
              method: 'POST',
              body: JSON.stringify({
                category: 'COMPLAINT',
                title: '[RETURN-REQUEST] درخواست مرجوعی سفارش ' + order.orderNumber,
                body: 'شناسه سفارش: ' + order.id + '\\nشماره سفارش: ' + order.orderNumber + '\\nکالا: ' + selectedItem.productTitle + (selectedItem.variantTitle ? ' · ' + selectedItem.variantTitle : '') + '\\nتعداد درخواستی: ' + quantity + '\\nعلت درخواست: ' + reasonText,
                wantsPublic: false
              })
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(result.message || 'ارسال درخواست انجام نشد.');
            intakeMessage.textContent = 'درخواست به مدیریت ارسال شد. این ثبت به معنی تأیید مرجوعی یا بازپرداخت نیست.';
            itemSelect.disabled = true;
            quantityInput.disabled = true;
            reasonInput.disabled = true;
            submit.disabled = true;
          } catch (error) {
            intakeMessage.textContent = error.message || 'ارتباط با سرور برقرار نشد.';
            submit.disabled = false;
          }
        });
        card.append(intakeForm);
        if (existingIntakes.some(item => ['NEW', 'IN_REVIEW'].includes(item.status))) {
          itemSelect.disabled = true;
          quantityInput.disabled = true;
          reasonInput.disabled = true;
          submit.disabled = true;
          intakeMessage.textContent = 'برای این سفارش یک درخواست در حال بررسی داری؛ تا دریافت پاسخ، درخواست تکراری ثبت نمی‌شود.';
        }

        if (Array.isArray(order.customerReturns) && order.customerReturns.length) {
          const returnHeading = document.createElement('strong');
          returnHeading.textContent = 'پیگیری مرجوعی‌های این سفارش';
          card.append(returnHeading);
          const returnStatusLabels = { REQUESTED: 'درخواست ثبت شده و در انتظار بررسی', RECEIVED: 'کالا دریافت شده', INSPECTING: 'در حال بررسی کالا', REVIEWED: 'بررسی انجام شده؛ نتیجه در پرونده ثبت شده', COMPLETED: 'پرونده تکمیل شده', REJECTED: 'درخواست پذیرفته نشده', CANCELLED: 'پرونده لغو شده' };
          const decisionLabels = { REFUND: 'بازپرداخت', STORE_CREDIT: 'اعتبار خرید', EXCHANGE: 'تعویض کالا', NO_REFUND: 'بدون بازپرداخت' };
          order.customerReturns.forEach(returnCase => {
            const panel = document.createElement('section');
            panel.className = 'account-order-return';
            const title = document.createElement('p');
            title.textContent = 'پرونده ' + returnCase.returnNumber + ' · ' + (returnStatusLabels[returnCase.status] || 'وضعیت ثبت‌شده');
            panel.append(title);
            const reason = document.createElement('p');
            reason.textContent = 'علت ثبت‌شده: ' + (returnCase.reason || 'ثبت نشده');
            panel.append(reason);
            if (returnCase.decision) { const decision = document.createElement('p'); decision.textContent = 'نتیجه بررسی: ' + (decisionLabels[returnCase.decision] || 'ثبت‌شده'); panel.append(decision); }
            if (Number(returnCase.refundAmount) > 0) { const refund = document.createElement('p'); refund.textContent = 'مبلغ بازپرداخت ثبت‌شده: ' + window.RadinLocale.formatMoney(returnCase.refundAmount); panel.append(refund); }
            if (Number(returnCase.storeCreditAmount) > 0) { const credit = document.createElement('p'); credit.textContent = 'اعتبار خرید ثبت‌شده: ' + window.RadinLocale.formatMoney(returnCase.storeCreditAmount); panel.append(credit); }
            (returnCase.items || []).forEach(item => { const line = document.createElement('p'); line.textContent = 'کالای مرتبط: ' + item.productTitle + (item.variantTitle ? ' · ' + item.variantTitle : '') + ' · تعداد ' + item.quantity; panel.append(line); });
            card.append(panel);
          });
        }

        list.append(card);
      });

      if (data.pagination && data.pagination.totalPages > 1) {
        const navigation = document.createElement('div');
        navigation.className = 'account-order-pagination';
        navigation.setAttribute('aria-label', 'صفحه‌بندی سفارش‌ها');
        const previous = document.createElement('button');
        previous.type = 'button';
        previous.textContent = 'سفارش‌های جدیدتر';
        previous.disabled = !data.pagination.hasPrevious;
        previous.dataset.accountOrderPage = String(accountOrdersPage - 1);
        const pageLabel = document.createElement('span');
        pageLabel.textContent = `صفحه ${accountOrdersPage} از ${data.pagination.totalPages} · ${data.pagination.total} سفارش`;
        pageLabel.setAttribute('aria-live', 'polite');
        const next = document.createElement('button');
        next.type = 'button';
        next.textContent = 'سفارش‌های قدیمی‌تر';
        next.disabled = !data.pagination.hasNext;
        next.dataset.accountOrderPage = String(accountOrdersPage + 1);
        navigation.append(previous, pageLabel, next);
        list.append(navigation);
      }
    } catch (error) {
      $('accountOrderList').textContent = error.message;
    }
  }

  async function loadAddresses() {
    const list = $("accountAddressList");
    list.textContent = "در حال دریافت نشانی‌ها…";

    try {
      const response = await api("/addresses");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "دریافت نشانی‌ها انجام نشد.");

      list.replaceChildren();
      const addresses = data.addresses || [];

      const toolbar = document.createElement("div");
      toolbar.className = "address-toolbar";

      const count = document.createElement("strong");
      count.textContent = `نشانی‌های ذخیره‌شده: ${addresses.length}`;

      const addButton = document.createElement("button");
      addButton.type = "button";
      addButton.className = "primary";
      addButton.textContent = "+ افزودن نشانی جدید";
      addButton.addEventListener("click", () => openAddressForm());

      toolbar.append(count, addButton);
      list.append(toolbar);

      if (!addresses.length) {
        const empty = document.createElement("p");
        empty.textContent = "هنوز نشانی‌ای ثبت نکرده‌ای. اولین نشانی‌ات را اضافه کن.";
        list.append(empty);
      }

      addresses.forEach(address => {
        const card = document.createElement("article");
        card.className = "account-order-card address-card";

        const title = document.createElement("strong");
        title.textContent = address.title + (address.isDefault ? " (پیش‌فرض)" : "");

        const details = document.createElement("p");
        details.textContent = `${address.province}، ${address.city}، ${address.address}`;

        const recipient = document.createElement("p");
        recipient.textContent = `${address.recipientName} - ${address.recipientMobile}`;

        const actions = document.createElement("div");
        actions.className = "address-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "ویرایش";
        editButton.addEventListener("click", () => startEditAddress(address));

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "حذف";
        deleteButton.addEventListener("click", () => deleteAddress(address.id));

        actions.append(editButton, deleteButton);
        card.append(title, details, recipient, actions);
        list.append(card);
      });
    } catch (error) {
      list.textContent = error.message;
    }
  }

  function openAddressForm(address = null) {
    const list = $("accountAddressList");
    list.querySelector("#newAddressForm")?.remove();

    const form = document.createElement("form");
    form.id = "newAddressForm";
    form.className = "address-form";
    form.innerHTML = `
      <h3>${address ? "ویرایش نشانی" : "افزودن نشانی جدید"}</h3>
      <label>عنوان نشانی<input name="title" required maxlength="50" placeholder="مثلاً منزل"></label>
      <label>نام گیرنده<input name="recipientName" required maxlength="120"></label>
      <label>موبایل گیرنده<input name="recipientMobile" required inputmode="tel"></label>
      <label>استان<input name="province" required maxlength="80"></label>
      <label>شهر<input name="city" required maxlength="80"></label>
      <label>نشانی کامل<input name="address" required maxlength="1000"></label>
      <label>کد پستی<input name="postalCode" maxlength="20"></label>
      <label>پلاک<input name="plaque" maxlength="30"></label>
      <label>واحد<input name="unit" maxlength="30"></label>
      <label><input type="checkbox" name="isDefault"> این نشانی، نشانی پیش‌فرض من باشد</label>
      <button class="primary full" type="submit">${address ? "ذخیره تغییرات" : "ذخیره نشانی"}</button>
      <button class="address-cancel-button full" type="button">انصراف</button>
    `;

    if (address) {
      form.dataset.editId = address.id;
      Object.keys(address).forEach(key => {
        const field = form.elements.namedItem(key);
        if (!field || address[key] == null) return;
        if (field.type === "checkbox") field.checked = Boolean(address[key]);
        else field.value = address[key];
      });
    }

    form.addEventListener("submit", saveAddress);
    form.querySelector(".address-cancel-button").addEventListener("click", () => {
      form.remove();
      message("عملیات لغو شد.");
    });

    list.append(form);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startEditAddress(address) {
    openAddressForm(address);
    message("اطلاعات نشانی را ویرایش کن و ذخیره را بزن.");
  }

  async function deleteAddress(id) {
    if (!window.confirm("از حذف این نشانی مطمئنی؟")) return;

    try {
      const response = await api("/addresses/" + id, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "حذف نشانی انجام نشد.");

      await loadAddresses();
      window.dispatchEvent(new Event('radin:customer-addresses-updated'));
      message("نشانی با موفقیت حذف شد.");
    } catch (error) {
      message(error.message, true);
    }
  }

  async function saveAddress(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "در حال ذخیره…";

    const body = Object.fromEntries(new FormData(form).entries());
    body.isDefault = form.elements.namedItem("isDefault").checked;

    if (!form.dataset.editId) {
      Object.keys(body).forEach(key => {
        if (key !== "isDefault" && !body[key]) delete body[key];
      });
    } else {
      ["postalCode", "plaque", "unit"].forEach(key => {
        if (!body[key]) body[key] = null;
      });
    }

    try {
      const editId = form.dataset.editId;
      const response = await api(editId ? "/addresses/" + editId : "/addresses", {
        method: editId ? "PUT" : "POST",
        body: JSON.stringify(body)
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "ذخیره نشانی انجام نشد.");

      await loadAddresses();
      window.dispatchEvent(new Event('radin:customer-addresses-updated'));
      message(editId ? "نشانی با موفقیت ویرایش شد." : "نشانی با موفقیت ذخیره شد.");
    } catch (error) {
      message(error.message, true);
      submitButton.disabled = false;
      submitButton.textContent = form.dataset.editId ? "ذخیره تغییرات" : "ذخیره نشانی";
    }
  }


  const wholesaleStatusLabels = {
    PENDING: "درخواستت در حال بررسیه",
    APPROVED: "درخواست همکاری‌ات تأیید شده",
    REJECTED: "این بار درخواستت تأیید نشد؛ برای اطلاع از جزئیات با رادین در تماس باش"
  };

  const wholesaleTypeLabels = {
    CASH: "خرید عمده نقدی",
    CREDIT: "درخواست خرید اعتباری"
  };

  async function loadWholesaleApplications() {
    const list = $("accountWholesaleList");
    if (!list) return;

    list.textContent = "در حال دریافت درخواست‌های همکاری…";
    try {
      const response = await api("/wholesale-applications");
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "دریافت درخواست‌ها انجام نشد.");

      list.replaceChildren();

      const applications = data.applications || [];
      const toolbar = document.createElement("div");
      toolbar.className = "address-toolbar";

      const title = document.createElement("strong");
      title.textContent = `درخواست‌های ثبت‌شده: ${applications.length}`;

      const addButton = document.createElement("button");
      addButton.type = "button";
      addButton.className = "primary";
      addButton.textContent = "+ درخواست همکاری";
      addButton.addEventListener("click", openWholesaleForm);

      toolbar.append(title, addButton);
      list.append(toolbar);

      if (!applications.length) {
        const empty = document.createElement("p");
        empty.textContent = "هنوز درخواست همکاری ثبت نکرده‌ای.";
        list.append(empty);
      }

      applications.forEach(application => {
        const card = document.createElement("article");
        card.className = "account-order-card address-card";

        const heading = document.createElement("strong");
        heading.textContent = wholesaleTypeLabels[application.type] || "درخواست همکاری";

        const business = document.createElement("p");
        business.textContent = `نام کسب‌وکار: ${application.businessName}`;

        const city = document.createElement("p");
        city.textContent = `شهر: ${application.city}`;

        const status = document.createElement("p");
        status.textContent = `وضعیت: ${wholesaleStatusLabels[application.status] || "نامشخص"}`;

        const date = document.createElement("p");
        date.textContent = `تاریخ ثبت: ${application.createdAt ? window.RadinLocale.formatDateTime(application.createdAt) : "نامشخص"}`;

        card.append(heading, business, city, status, date);

        if (application.status !== "PENDING") {
          const reviewed = document.createElement("p");
          reviewed.textContent = `تاریخ بررسی: ${application.reviewedAt ? window.RadinLocale.formatDateTime(application.reviewedAt) : "ثبت نشده"}`;
          card.append(reviewed);
        }

        if (application.type === "CREDIT") {
          const note = document.createElement("p");
          note.className = "wholesale-credit-note";
          note.textContent = "توجه: ثبت یا تأیید درخواست همکاری به‌تنهایی به معنی فعال‌شدن اعتبار یا خرید چکی نیست.";
          card.append(note);
        }

        list.append(card);
      });
    } catch (error) {
      list.textContent = error.message || "دریافت درخواست‌ها انجام نشد.";
    }
  }

  function openWholesaleForm(initialType = null) {
    const list = $("accountWholesaleList");
    if (!list) return;

    list.querySelector("#wholesaleApplicationForm")?.remove();

    const selectedType = initialType === "CREDIT" ? "CREDIT" : initialType === "CASH" ? "CASH" : null;
    const form = document.createElement("form");
    form.id = "wholesaleApplicationForm";
    form.className = "address-form wholesale-form";

    form.innerHTML = `
      <div class="wholesale-form-welcome">
        <span>🧡 خوش اومدی؛ شروع همکاری از همین‌جاست</span>
        <h3>چندتا اطلاعات کوتاه بده تا باهات آشنا بشیم</h3>
        <p class="wholesale-form-intro">اسم فروشگاه یا کسب‌وکارت، شهر و نشانی رو برامون بنویس. درخواستت به مدیریت رادین می‌رسه و برای صحبت درباره شرایط همکاری و هماهنگی قدم بعدی باهات تماس می‌گیریم.</p>
        <small>شماره تماست همون شماره‌ایه که باهاش وارد حساب رادین شدی؛ پس مطمئن شو در دسترسته.</small>
        <div class="wholesale-price-access"><strong>🔓 قیمت‌های ویژه همکاران</strong><span>بعد از ثبت درخواست و تأیید مدیریت رادین، قیمت‌های عمده در حساب کاربری‌ات قابل مشاهده می‌شن.</span></div>
      </div>

      <label>نوع همکاری
        <select name="type" required>
          <option value="CASH">همکاری عمده نقدی</option>
          <option value="CREDIT">درخواست بررسی همکاری اعتباری</option>
        </select>
      </label>

      <p class="wholesale-credit-note" id="wholesaleTypeHint"></p>

      <label>اسم فروشگاه یا کسب‌وکارت
        <input name="businessName" required minlength="2" maxlength="160" placeholder="نام فروشگاه یا مجموعه">
      </label>

      <label>شهر
        <input name="city" required minlength="2" maxlength="100" placeholder="نام شهر">
      </label>

      <label>نشانی فروشگاه یا محل فعالیت (اختیاری)
        <input name="address" maxlength="1000" placeholder="نشانی فروشگاه یا محل فعالیت">
      </label>

      <p class="wholesale-credit-note">بعد از ثبت، درخواستت رو همین‌جا در حساب کاربری دنبال کن. همکاران رادین برای ادامه هماهنگی باهات تماس می‌گیرن؛ ثبت درخواست به‌تنهایی به معنی تأیید نهایی نیست.</p>

      <button class="primary full" type="submit">ثبت درخواست همکاری</button>
      <button class="address-cancel-button full" type="button">انصراف</button>
    `;

    const typeSelect = form.elements.namedItem("type");
    const hint = form.querySelector("#wholesaleTypeHint");
    if (selectedType) typeSelect.value = selectedType;

    const updateTypeHint = () => {
      hint.textContent = typeSelect.value === "CREDIT"
        ? "قیمت‌های مخصوص همکاران بعد از ثبت درخواست و تأیید مدیریت رادین در حساب کاربری‌ات نمایش داده می‌شن. این درخواست برای بررسی شرایط خرید اعتباری است؛ پس از تخفیف پلکانی عمده، نرخ مدت‌دار ماهانه ۴٪ به‌صورت مرکب محاسبه می‌شود؛ مدت ۱ تا ۳ ماه و فقط پس از تأیید نهایی قابل انتخاب است."
        : "قیمت‌های مخصوص همکاران بعد از ثبت درخواست و تأیید مدیریت رادین در حساب کاربری‌ات نمایش داده می‌شن. همکاری عمده نقدی با تخفیف پلکانی بر اساس تعداد هر مدل کالا انجام می‌شود: ۴٪ برای ۱ تا ۹ عدد، ۷٪ برای ۱۰ تا ۹۹ عدد و ۱۰٪ برای ۱۰۰ عدد به بالا.";
    };

    typeSelect.addEventListener("change", updateTypeHint);
    updateTypeHint();

    form.addEventListener("submit", submitWholesaleApplication);
    form.querySelector(".address-cancel-button").addEventListener("click", () => {
      form.remove();
    });

    list.append(form);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submitWholesaleApplication(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const body = Object.fromEntries(new FormData(form).entries());

    body.address = body.address.trim() || null;

    button.disabled = true;
    button.textContent = "در حال ثبت درخواست…";

    try {
      const base = (window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/$/, "");
      const token = localStorage.getItem("radin-customer-token");

      if (!token) throw new Error("برای ثبت درخواست ابتدا وارد حساب خود شو.");

      const response = await fetch(`${base}/public/wholesale-applications`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "ثبت درخواست انجام نشد.");

      message(data.message || "درخواست همکاری ثبت شد.");
      await loadWholesaleApplications();
    } catch (error) {
      message(error.message || "ثبت درخواست انجام نشد.", true);
      button.disabled = false;
      button.textContent = "ثبت درخواست همکاری";
    }
  }

  async function logout() {
    let serverRevoked = false;
    try {
      const response = await api('/logout', { method: 'POST' });
      serverRevoked = response.ok || response.status === 401;
    } catch {}
    localStorage.removeItem('radin-customer-token');
    window.dispatchEvent(new Event('radin:customer-logged-out'));
    $('accountProfile').classList.add('hidden');
    $('accountLogin').classList.remove('hidden');
    $('accountOtp').value = '';
    $('accountFullName').value = '';
    $('otpSection').classList.add('hidden');
    $('accountNameLabel').classList.add('hidden');
    message(
      serverRevoked
        ? 'از حساب کاربری خارج شدی.'
        : 'از این دستگاه خارج شدی؛ اما ارتباط با سرور برقرار نشد و لغو نشست در سرور تأیید نشد.',
      !serverRevoked
    );
  }

  $('accountOpen').addEventListener('click', openAccount);
  $("cartOpen").addEventListener("click", closeAccount);
  $('accountClose').addEventListener('click', closeAccount);
  $("accountAccountOverlay").addEventListener("click", closeAccount);
  $('requestOtp').addEventListener('click', requestOtp);
  $('accountMobile').addEventListener('input', () => {
    if (otpCountdownMobile && $('accountMobile').value.trim() !== otpCountdownMobile) {
      stopOtpCountdown();
    }
  });
  $('verifyOtp').addEventListener('click', verifyOtp);
  $('accountOrders').addEventListener('click', () => loadOrders(1));
  $('accountOrderList').addEventListener('click', event => {
    const button = event.target.closest('[data-account-order-page]');
    if (!button || button.disabled) return;
    loadOrders(Number(button.dataset.accountOrderPage));
  });
  $('accountAddresses').addEventListener('click', loadAddresses);
  $("accountWholesale").addEventListener("click", openWholesaleForm);
  $('accountLogout').addEventListener('click', logout);

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeAccount();
  });

  if (localStorage.getItem('radin-customer-token')) loadProfile();
})();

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

  const openAccount = async () => {
    document.getElementById("cartPanel")?.classList.add("hidden");
    document.getElementById("overlay")?.classList.add("hidden");
    $('accountPanel').classList.remove('hidden');
    $('accountAccountOverlay')?.classList.remove('hidden');
    message('');
    if (localStorage.getItem('radin-customer-token')) await loadProfile();
  };

  const closeAccount = () => {
    $('accountPanel').classList.add('hidden');
    $('accountAccountOverlay')?.classList.add('hidden');
  };

  async function requestOtp() {
    const mobile = $('accountMobile').value.trim();
    if (!mobile) return message('شماره موبایل را وارد کن.', true);

    $('requestOtp').disabled = true;
    try {
      const response = await api('/request-otp', {
        method: 'POST',
        body: JSON.stringify({ mobile })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'ارسال کد انجام نشد.');
      $('otpSection').classList.remove('hidden');
      message(data.message || 'در صورت معتبر بودن شماره، کد ارسال می‌شود.');
    } catch (error) {
      message(error.message, true);
    } finally {
      $('requestOtp').disabled = false;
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
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'نشست معتبر نیست.');

      $('accountLogin').classList.add('hidden');
      $('accountProfile').classList.remove('hidden');
      $('accountWelcome').textContent = `سلام ${data.customer.fullName} عزیز`;
    } catch (error) {
      localStorage.removeItem('radin-customer-token');
      $('accountProfile').classList.add('hidden');
      $('accountLogin').classList.remove('hidden');
      if (error.message) message(error.message, true);
    }
  }

  async function loadOrders() {
    $('accountOrderList').textContent = 'در حال دریافت سفارش‌ها…';
    try {
      const response = await api('/orders');
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'دریافت سفارش‌ها انجام نشد.');

      const list = $('accountOrderList');
      list.replaceChildren();

      if (!data.orders?.length) {
        list.textContent = 'هنوز سفارشی ثبت نکرده‌ای.';
        return;
      }

      data.orders.forEach(order => {
        const card = document.createElement('article');
        card.className = 'account-order-card';

        const heading = document.createElement('strong');
        heading.textContent = `سفارش ${order.orderNumber}`;
        const status = document.createElement('p');
        status.textContent = `وضعیت: ${order.status} | پرداخت: ${order.paymentStatus}`;
        const total = document.createElement('p');
        total.textContent = `مبلغ: ${Number(order.totalAmount).toLocaleString('fa-IR')} تومان`;

        card.append(heading, status, total);

        order.items.forEach(item => {
          const line = document.createElement('p');
          line.textContent = `${item.productTitle} - تعداد ${item.quantity}`;
          card.append(line);
        });

        list.append(card);
      });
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
      message(editId ? "نشانی با موفقیت ویرایش شد." : "نشانی با موفقیت ذخیره شد.");
    } catch (error) {
      message(error.message, true);
      submitButton.disabled = false;
      submitButton.textContent = form.dataset.editId ? "ذخیره تغییرات" : "ذخیره نشانی";
    }
  }

  async function logout() {
    try {
      await api('/logout', { method: 'POST' });
    } catch {}
    localStorage.removeItem('radin-customer-token');
    $('accountProfile').classList.add('hidden');
    $('accountLogin').classList.remove('hidden');
    $('accountOtp').value = '';
    $('accountFullName').value = '';
    $('otpSection').classList.add('hidden');
    $('accountNameLabel').classList.add('hidden');
    message('از حساب کاربری خارج شدی.');
  }

  $('accountOpen').addEventListener('click', openAccount);
  $("cartOpen").addEventListener("click", closeAccount);
  $('accountClose').addEventListener('click', closeAccount);
  $("accountAccountOverlay").addEventListener("click", closeAccount);
  $('requestOtp').addEventListener('click', requestOtp);
  $('verifyOtp').addEventListener('click', verifyOtp);
  $('accountOrders').addEventListener('click', loadOrders);
  $('accountAddresses').addEventListener('click', loadAddresses);
  $('accountLogout').addEventListener('click', logout);

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeAccount();
  });

  if (localStorage.getItem('radin-customer-token')) loadProfile();
})();

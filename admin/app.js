
const API = "/api";

let token = "";
let staff = null;
let products = [];
let orders = [];
let orderPagination = { page: 1, pageSize: 25, total: 0, totalPages: 0, hasPreviousPage: false, hasNextPage: false };
let ordersError = "";

const appStyle = document.createElement("style");
appStyle.textContent = `
  body { display:block !important; padding:20px; }
  body::before { content:none !important; }
  body::after { content:none !important; }
  #radin-app { max-width:900px; margin:20px auto; font-family:Tahoma,Arial; }
  .radin-card { background:#202020; border:1px solid #444; border-radius:14px; padding:18px; margin:14px 0; }
  .radin-title { color:#ff851b; text-align:center; font-size:26px; }
  .radin-sub { color:#bbb; text-align:center; }
  .radin-input { width:100%; padding:14px; margin:9px 0; background:#111; color:white; border:1px solid #555; border-radius:9px; font-size:16px; }
  .radin-btn { background:#ff851b; color:#111; border:0; border-radius:9px; padding:13px 20px; font-size:15px; font-weight:bold; cursor:pointer; margin:5px; }
  .radin-btn.dark { background:#333; color:white; }
  .radin-btn:disabled { opacity:.5; }
  .radin-item { border-bottom:1px solid #444; padding:12px 0; line-height:2; }
  .radin-muted { color:#aaa; font-size:13px; }
  .radin-error { color:#ff7777; margin:12px 0; }
  .radin-success { color:#8ee6a1; }
  .radin-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(140px,1fr)); gap:10px; }
  .radin-stat { background:#292929; border-radius:10px; padding:15px; text-align:center; }
  .radin-stat strong { display:block; color:#ff851b; font-size:24px; margin-top:8px; }
  h2 { color:#ff851b; font-size:19px; }
`;
document.head.appendChild(appStyle);

document.body.innerHTML = '<main id="radin-app"></main>';
const root = document.getElementById("radin-app");

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;",
    '"':"&quot;", "'":"&#39;"
  })[c]);
}

function money(value) {
  return Number(value || 0).toLocaleString("fa-IR") + " تومان";
}

function showLogin(message = "") {
  root.innerHTML = `
    <section class="radin-card">
      <h1 class="radin-title">رادین</h1>
      <p class="radin-sub">پنل مدیریت فروشگاه</p>
      <p class="radin-sub">قیمت مناسب، کیفیت مطمئن</p>
      <h2>ورود مدیر</h2>
      <form id="login-form">
        <input class="radin-input" name="mobile"
          type="tel" placeholder="شماره موبایل" required>
        <input class="radin-input" name="password"
          type="password" placeholder="رمز عبور" required>
        <button class="radin-btn" type="submit">ورود به پنل</button>
      </form>
      <p id="login-message" class="radin-error">${safe(message)}</p>
    </section>
  `;

  document.getElementById("login-form").addEventListener("submit", login);
}

async function request(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      "Content-Type":"application/json",
      ...(token ? { Authorization:"Bearer " + token } : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "ارتباط با سرور ناموفق بود.");
  }

  return data;
}

async function login(event) {
  event.preventDefault();

  const form = event.target;
  const message = document.getElementById("login-message");
  const button = form.querySelector("button");

  button.disabled = true;
  message.textContent = "در حال بررسی اطلاعات...";

  try {
    const result = await request("/auth/login", {
      method:"POST",
      body:JSON.stringify({
        mobile:form.mobile.value.trim(),
        password:form.password.value
      })
    });

    token = result.token;
    staff = result.staff;

    await loadDashboard();
  } catch (error) {
    message.textContent = error.message;
    button.disabled = false;
  }
}

async function loadDashboard() {
  root.innerHTML = `
    <section class="radin-card">
      <h1 class="radin-title">رادین</h1>
      <p class="radin-sub">در حال دریافت اطلاعات فروشگاه...</p>
    </section>
  `;

  try {
    const me = await request("/auth/me");
    staff = me;

    const results = await Promise.all([
      request("/admin/products"),
      request("/admin/orders?page=1&pageSize=25")
    ]);

    products = results[0];
    orders = results[1].items;
    orderPagination = results[1].pagination;
    ordersError = "";

    showDashboard();
  } catch (error) {
    token = "";
    staff = null;
    showLogin(error.message);
  }
}

function showDashboard() {
  const stockCount = products.reduce((sum, p) =>
    sum + p.variants.reduce((n, v) => n + v.stockQuantity, 0), 0);

  root.innerHTML = `
    <section class="radin-card">
      <h1 class="radin-title">پنل مدیریت رادین</h1>
      <p class="radin-sub">
        خوش آمدید ${safe(staff.fullName)}
      </p>
      <p class="radin-sub">نقش: ${safe(staff.role)}</p>
      <button class="radin-btn dark" id="refresh">تازه‌سازی اطلاعات</button>
      <button class="radin-btn" id="logout">خروج از پنل</button>
    </section>

    <section class="radin-grid">
      <div class="radin-stat">تعداد محصولات
        <strong>${products.length.toLocaleString("fa-IR")}</strong>
      </div>
      <div class="radin-stat">تعداد کل سفارش‌ها
        <strong>${orderPagination.total.toLocaleString("fa-IR")}</strong>
      </div>
      <div class="radin-stat">موجودی کل
        <strong>${stockCount.toLocaleString("fa-IR")}</strong>
      </div>
    </section>

    <section class="radin-card">
      <h2>محصولات و انبار</h2>
      ${products.length ? products.map(p => `
        <div class="radin-item">
          <strong>${safe(p.name)}</strong>
          ${p.variants.map(v => `
            <div class="radin-muted">
              ${safe(v.title)} | موجودی:
              ${Number(v.stockQuantity).toLocaleString("fa-IR")}
              | قیمت: ${money(v.retailPrice)}
            </div>
          `).join("")}
        </div>
      `).join("") : '<p class="radin-muted">هنوز محصولی ثبت نشده است.</p>'}
    </section>

    <section class="radin-card">
      <h2>سفارش‌های مشتریان</h2>
      ${ordersError ? `<p class="radin-error">${safe(ordersError)}</p>` : ""}
      ${orders.length ? orders.map(o => `
        <div class="radin-item">
          <strong>${safe(o.orderNumber)}</strong>
          <div>${safe(o.customerName)} | ${safe(o.mobile)}</div>
          <div class="radin-muted">
            وضعیت: ${safe(o.status)}
            | مبلغ: ${money(o.totalAmount)}
          </div>
        </div>
      `).join("") : '<p class="radin-muted">هنوز سفارشی ثبت نشده است.</p>'}
      <div class="radin-muted">صفحه ${orderPagination.page.toLocaleString("fa-IR")} از ${orderPagination.totalPages.toLocaleString("fa-IR")}</div>
      <button class="radin-btn dark" id="orders-prev" ${orderPagination.hasPreviousPage ? "" : "disabled"}>سفارش‌های جدیدتر</button>
      <button class="radin-btn dark" id="orders-next" ${orderPagination.hasNextPage ? "" : "disabled"}>سفارش‌های قدیمی‌تر</button>
    </section>
  `;

  document.getElementById("refresh").addEventListener("click", loadDashboard);
  document.getElementById("orders-prev").addEventListener("click", () => loadOrdersPage(orderPagination.page - 1));
  document.getElementById("orders-next").addEventListener("click", () => loadOrdersPage(orderPagination.page + 1));

  document.getElementById("logout").addEventListener("click", () => {
    token = "";
    staff = null;
    showLogin();
  });
}

async function loadOrdersPage(page) {
  if (!Number.isSafeInteger(page) || page < 1) return;
  const previous = orderPagination;
  orderPagination = { ...orderPagination, page };
  ordersError = "";
  try {
    const result = await request(`/admin/orders?page=${page}&pageSize=${orderPagination.pageSize}`);
    orders = result.items;
    orderPagination = result.pagination;
  } catch (error) {
    orderPagination = previous;
    ordersError = error.message || "دریافت سفارش‌ها انجام نشد.";
  }
  showDashboard();
}

showLogin();

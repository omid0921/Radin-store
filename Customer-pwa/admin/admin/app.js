const API = "https://radin-store.onrender.com";

let token = "";

const app = document.getElementById("app");

app.innerHTML = `
  <div class="login-box">
    <h2>ورود مدیر رادین</h2>
    <input id="mobile" type="tel" placeholder="شماره موبایل">
    <input id="password" type="password" placeholder="رمز عبور">
    <button id="loginBtn">ورود به پنل</button>
    <p id="message"></p>
  </div>
`;

document.getElementById("loginBtn").onclick = login;

async function login() {
  const mobile = document.getElementById("mobile").value.trim();
  const password = document.getElementById("password").value;
  const message = document.getElementById("message");

  if (!mobile || !password) {
    message.textContent = "شماره موبایل و رمز عبور را وارد کنید.";
    return;
  }

  message.textContent = "در حال بررسی...";

  try {
    const response = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobile, password })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "ورود ناموفق بود.");
    }

    token = data.token;
    await showDashboard();

  } catch (error) {
    message.textContent = error.message;
  }
}

async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "خطا در دریافت اطلاعات");
  }

  return data;
}

async function showDashboard() {
  app.innerHTML = `
    <div class="dashboard">
      <h1>پنل مدیریت رادین</h1>
      <p>قیمت مناسب، کیفیت مطمئن</p>

      <div class="cards">
        <div class="card">
          <h3>مدیریت محصولات</h3>
          <button id="productsBtn">مشاهده محصولات</button>
        </div>

        <div class="card">
          <h3>مدیریت سفارش‌ها</h3>
          <button id="ordersBtn">مشاهده سفارش‌ها</button>
        </div>
      </div>

      <div id="results"></div>
      <button id="logoutBtn">خروج از پنل</button>
    </div>
  `;

  document.getElementById("productsBtn").onclick = loadProducts;
  document.getElementById("ordersBtn").onclick = loadOrders;
  document.getElementById("logoutBtn").onclick = () => {
    token = "";
    location.reload();
  };
}

async function loadProducts() {
  const results = document.getElementById("results");
  results.textContent = "در حال دریافت محصولات...";

  try {
    const data = await api("/admin/products");
    const products = Array.isArray(data) ? data : data.products || [];

    results.innerHTML = "<h2>محصولات</h2>";

    if (!products.length) {
      results.innerHTML += "<p>هنوز محصولی ثبت نشده است.</p>";
      return;
    }

    products.forEach(product => {
      const item = document.createElement("div");
      item.className = "card";
      item.textContent = product.name || product.title || "محصول";
      results.appendChild(item);
    });

  } catch (error) {
    results.textContent = error.message;
  }
}

async function loadOrders() {
  const results = document.getElementById("results");
  results.textContent = "در حال دریافت سفارش‌ها...";

  try {
    const data = await api("/admin/orders");
    const orders = Array.isArray(data) ? data : data.orders || [];

    results.innerHTML = "<h2>سفارش‌ها</h2>";

    if (!orders.length) {
      results.innerHTML += "<p>هنوز سفارشی ثبت نشده است.</p>";
      return;
    }

    orders.forEach(order => {
      const item = document.createElement("div");
      item.className = "card";
      item.textContent = `سفارش شماره ${order.id || order.orderNumber || "-"}`;
      results.appendChild(item);
    });

  } catch (error) {
    results.textContent = error.message;
  }
}

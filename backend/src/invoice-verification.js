import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const VERSION = 1;

export function buildInvoiceSnapshot(order) {
  return {
    version: VERSION,
    orderNumber: String(order.orderNumber),
    issuedAt: new Date(order.createdAt).toISOString(),
    customerName: String(order.customerName || ""),
    mobile: String(order.mobile || ""),
    status: String(order.status || ""),
    paymentStatus: String(order.paymentStatus || ""),
    notes: String(order.notes || ""),
    totalAmount: String(order.totalAmount),
    items: [...(order.items || [])]
      .sort((a, b) => String(a.id).localeCompare(String(b.id)))
      .map((item) => ({
        productTitle: String(item.productTitle),
        variantTitle: String(item.variantTitle),
        quantity: Number(item.quantity),
        unitPrice: String(item.unitPrice),
        lineTotal: String(item.lineTotal),
        warrantyEnabled: Boolean(item.warrantyEnabled),
        warrantyMonths: item.warrantyMonths == null ? null : Number(item.warrantyMonths),
        warrantyStartAt: item.warrantyStartAt ? new Date(item.warrantyStartAt).toISOString() : null,
        warrantyEndAt: item.warrantyEndAt ? new Date(item.warrantyEndAt).toISOString() : null,
        warrantyTerms: String(item.warrantyTerms || "")
      }))
  };
}

export function buildPublicInvoiceView(snapshot) {
  return {
    orderNumber: snapshot.orderNumber,
    issuedAt: snapshot.issuedAt,
    totalAmount: snapshot.totalAmount,
    items: (snapshot.items || []).map((item) => ({
      productTitle: item.productTitle,
      variantTitle: item.variantTitle,
      quantity: item.quantity,
      lineTotal: item.lineTotal
    }))
  };
}

export function escapeInvoiceHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    if (char === "&") return "&amp;";
    if (char === "<") return "&lt;";
    if (char === ">") return "&gt;";
    if (char === '"') return "&quot;";
    return "&#39;";
  });
}

export function hashInvoiceToken(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function hashInvoiceSnapshot(snapshot) {
  return createHash("sha256").update(canonicalJson(snapshot)).digest("hex");
}

export function signInvoiceHash(contentHash, secret, orderId) {
  if (!secret || String(secret).length < 32) {
    throw new Error("RADIN_INVOICE_SIGNING_SECRET must contain at least 32 characters.");
  }
  return createHmac("sha256", secret)
    .update(`radin-invoice:v${VERSION}:${orderId}:${contentHash}`)
    .digest("hex");
}

export function verifyInvoiceSignature(contentHash, signature, secret, orderId) {
  if (!/^[a-f0-9]{64}$/i.test(String(signature || ""))) return false;
  try {
    const expected = signInvoiceHash(contentHash, secret, orderId);
    return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

export function createInvoiceToken(secret, orderId) {
  if (!secret || String(secret).length < 32) throw new Error("A strong invoice signing secret is required.");
  return createHmac("sha256", secret).update(`radin-invoice-token:v${VERSION}:${orderId}`).digest("base64url");
}

export function registerInvoiceVerificationRoutes(app, { prisma, requireAuth, allowRoles, asyncRoute }) {
  app.post("/admin/orders/:id/invoice/sign", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
    const secret = process.env.RADIN_INVOICE_SIGNING_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return res.status(503).json({ message: "کلید امن امضای فاکتور هنوز در تنظیمات سرور ثبت نشده است." });
    }

    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: { items: true }
    });
    if (!order) return res.status(404).json({ message: "سفارش پیدا نشد." });
    if (order.invoiceSignature) {
      return res.status(409).json({ message: "این فاکتور قبلاً امضا شده است؛ برای حفظ سابقه، امضای مجدد خودکار مجاز نیست." });
    }

    const token = createInvoiceToken(secret, order.id);
    const snapshot = buildInvoiceSnapshot(order);
    const contentHash = hashInvoiceSnapshot(snapshot);
    const signature = signInvoiceHash(contentHash, secret, order.id);
    const signedAt = new Date();

    const signed = await prisma.order.updateMany({
      where: { id: order.id, invoiceSignature: null },
      data: {
        invoiceVerificationTokenHash: hashInvoiceToken(token),
        invoiceContentHash: contentHash,
        invoiceSnapshot: snapshot,
        invoiceSignature: signature,
        invoiceSignatureVersion: VERSION,
        invoiceSignedAt: signedAt,
        invoiceSignedById: req.staff.id
      }
    });
    if (signed.count !== 1) {
      return res.status(409).json({ message: "این فاکتور هم‌زمان توسط کاربر دیگری امضا شده است؛ صفحه را تازه‌سازی کنید." });
    }

    res.status(201).json({
      orderNumber: order.orderNumber,
      verificationPath: `/public/invoices/${token}`,
      signedAt: signedAt.toISOString(),
      signatureVersion: VERSION,
      snapshot
    });
  }));

  app.get("/admin/orders/:id/invoice/verification-link", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
    const secret = process.env.RADIN_INVOICE_SIGNING_SECRET?.trim();
    if (!secret || secret.length < 32) {
      return res.status(503).json({ message: "کلید امن امضای فاکتور هنوز در تنظیمات سرور ثبت نشده است." });
    }
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order || !order.invoiceSignature || !order.invoiceVerificationTokenHash) {
      return res.status(404).json({ message: "فاکتور امضاشده پیدا نشد." });
    }
    const token = createInvoiceToken(secret, order.id);
    if (hashInvoiceToken(token) !== order.invoiceVerificationTokenHash) {
      return res.status(409).json({ message: "کلید امضای فاکتور تغییر کرده است؛ پیوند قبلی قابل بازیابی نیست." });
    }
    res.json({ orderNumber: order.orderNumber, verificationPath: `/public/invoices/${token}`, signedAt: order.invoiceSignedAt?.toISOString() || null, snapshot: order.invoiceSnapshot || null });
  }));

  app.get("/public/invoices/:token", asyncRoute(async (req, res) => {
    const token = String(req.params.token || "");
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      return res.status(404).json({ message: "فاکتور معتبر پیدا نشد." });
    }

    const order = await prisma.order.findUnique({
      where: { invoiceVerificationTokenHash: hashInvoiceToken(token) },
      include: { items: true }
    });
    if (!order || !order.invoiceSignature || !order.invoiceContentHash || !order.invoiceSnapshot || !order.invoiceSignedAt) {
      return res.status(404).json({ message: "فاکتور معتبر پیدا نشد." });
    }

    const secret = process.env.RADIN_INVOICE_SIGNING_SECRET?.trim();
    const snapshot = order.invoiceSnapshot;
    const currentHash = hashInvoiceSnapshot(snapshot);
    const contentUnchanged = currentHash === order.invoiceContentHash;
    const signatureValid = Boolean(secret) && verifyInvoiceSignature(
      order.invoiceContentHash, order.invoiceSignature, secret, order.id
    );

    const valid = contentUnchanged && signatureValid;
    const publicView = buildPublicInvoiceView(snapshot);
    const rows = publicView.items.map((item, index) => `<tr><td>${index + 1}</td><td>${escapeInvoiceHtml(item.productTitle)} - ${escapeInvoiceHtml(item.variantTitle)}</td><td>${item.quantity}</td><td>${escapeInvoiceHtml(item.lineTotal)}</td></tr>`).join("");
    const status = valid ? "امضای دیجیتال معتبر است" : "اعتبار امضای فاکتور تأیید نشد";
    res.set("Cache-Control", "no-store, private");
    res.set("Referrer-Policy", "no-referrer");
    res.set("X-Robots-Tag", "noindex, nofollow");
    res.status(200).type("html").send(`<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f6f1e8">
<title>اعتبارسنجی فاکتور رادین</title>
<style>
:root{color-scheme:light;--ink:#25231f;--muted:#777168;--gold:#a97932;--line:#e6ddcf;--paper:#fffdfa;--wash:#f6f1e8}
*{box-sizing:border-box}body{margin:0;padding:28px 16px;background:var(--wash);color:var(--ink);font-family:Tahoma,Arial,sans-serif;line-height:1.9}
main{max-width:760px;margin:0 auto;background:var(--paper);border:1px solid var(--line);border-radius:22px;padding:clamp(20px,5vw,42px);box-shadow:0 18px 55px rgba(49,39,22,.08)}
.brand{display:flex;align-items:center;gap:12px;padding-bottom:20px;border-bottom:1px solid var(--line)}
.mark{width:46px;height:46px;display:grid;place-items:center;border-radius:14px;background:#28251f;color:#f4d7a2;font-size:25px;font-weight:bold}
.brand small{display:block;color:var(--muted);font-size:12px}
h1{font-size:23px;margin:0}h2{font-size:19px;margin:26px 0 8px}
.status{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;background:${valid ? '#e8f4eb' : '#fff0e8'};color:${valid ? '#21613a' : '#9a3d24'};font-weight:bold;font-size:14px}
.summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:20px 0}
.summary p{margin:0;padding:12px;border:1px solid var(--line);border-radius:12px;background:#fff}
table{width:100%;border-collapse:collapse;margin:20px 0;font-size:13px}
th,td{padding:11px 9px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top}
th{background:#f4eee4;color:#5a4930}
.total{padding:15px 17px;border-radius:14px;background:#292620;color:#fff;font-size:18px;font-weight:bold}
.explain{color:var(--muted);font-size:13px;margin-top:18px}
footer{border-top:1px solid var(--line);margin-top:24px;padding-top:16px;color:var(--muted);font-size:12px;text-align:center}
@media(max-width:520px){body{padding:12px 9px}main{border-radius:16px;padding:18px 14px}.summary{grid-template-columns:1fr}h1{font-size:20px}table{font-size:12px}th,td{padding:8px 5px}}
</style></head>
<body>
<main>
<header class="brand"><div class="mark">ر</div><div><h1>فروشگاه رادین</h1><small>انتخاب هوشمندانه، خرید مطمئن</small></div></header>
<h2>بررسی اصالت فاکتور فروش</h2>
<div class="status">${status}</div>
<div class="summary">
<p>شماره فاکتور: <strong>${escapeInvoiceHtml(publicView.orderNumber)}</strong></p>
<p>تاریخ صدور: <strong>${escapeInvoiceHtml(publicView.issuedAt)}</strong></p>
<p>تاریخ امضا: <strong>${escapeInvoiceHtml(order.invoiceSignedAt.toISOString())}</strong></p>
<p>نسخه امضا: <strong>${Number(order.invoiceSignatureVersion || VERSION)}</strong></p>
</div>
<table border="1" cellpadding="8" cellspacing="0">
<thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>جمع</th></tr></thead>
<tbody>${rows}</tbody>
</table>
<div class="total">مبلغ کل: ${escapeInvoiceHtml(publicView.totalAmount)} تومان</div>
<p class="explain">${valid ? "محتوای فاکتور با امضای ثبت‌شده مطابقت دارد." : "محتوای فاکتور با امضای ثبت‌شده مطابقت ندارد؛ به این نسخه اعتماد نکنید."}</p>
<footer>این صفحه فقط اصالت نسخهٔ ثبت‌شده در سامانهٔ رادین را بررسی می‌کند.</footer>
</main>
</body></html>`);
  }));
}

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const VERSION = 1;

export function buildInvoiceSnapshot(order) {
  return {
    version: VERSION,
    orderNumber: String(order.orderNumber),
    issuedAt: new Date(order.createdAt).toISOString(),
    totalAmount: String(order.totalAmount),
    items: [...(order.items || [])]
      .sort((a, b) => String(a.id).localeCompare(String(b.id)))
      .map((item) => ({
        productTitle: String(item.productTitle),
        variantTitle: String(item.variantTitle),
        quantity: Number(item.quantity),
        unitPrice: String(item.unitPrice),
        lineTotal: String(item.lineTotal)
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

export function hashInvoiceSnapshot(snapshot) {
  return createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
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

    await prisma.order.update({
      where: { id: order.id },
      data: {
        invoiceVerificationTokenHash: hashInvoiceToken(token),
        invoiceContentHash: contentHash,
        invoiceSignature: signature,
        invoiceSignatureVersion: VERSION,
        invoiceSignedAt: signedAt,
        invoiceSignedById: req.staff.id
      }
    });

    res.status(201).json({
      orderNumber: order.orderNumber,
      verificationPath: `/public/invoices/${token}`,
      signedAt: signedAt.toISOString(),
      signatureVersion: VERSION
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
    res.json({ orderNumber: order.orderNumber, verificationPath: `/public/invoices/${token}`, signedAt: order.invoiceSignedAt?.toISOString() || null });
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
    if (!order || !order.invoiceSignature || !order.invoiceContentHash || !order.invoiceSignedAt) {
      return res.status(404).json({ message: "فاکتور معتبر پیدا نشد." });
    }

    const secret = process.env.RADIN_INVOICE_SIGNING_SECRET?.trim();
    const snapshot = buildInvoiceSnapshot(order);
    const currentHash = hashInvoiceSnapshot(snapshot);
    const contentUnchanged = currentHash === order.invoiceContentHash;
    const signatureValid = Boolean(secret) && verifyInvoiceSignature(
      order.invoiceContentHash, order.invoiceSignature, secret, order.id
    );

    const valid = contentUnchanged && signatureValid;
    const rows = snapshot.items.map((item, index) => `<tr><td>${index + 1}</td><td>${escapeInvoiceHtml(item.productTitle)} - ${escapeInvoiceHtml(item.variantTitle)}</td><td>${item.quantity}</td><td>${escapeInvoiceHtml(item.lineTotal)}</td></tr>`).join("");
    const status = valid ? "امضای دیجیتال معتبر است" : "اعتبار امضای فاکتور تأیید نشد";
    res.status(200).type("html").send(`<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>اعتبارسنجی فاکتور رادین</title></head>
<body>
<main>
<h1>فروشگاه رادین</h1>
<h2>${status}</h2>
<p>شماره فاکتور: ${escapeInvoiceHtml(order.orderNumber)}</p>
<p>تاریخ صدور: ${escapeInvoiceHtml(snapshot.issuedAt)}</p>
<p>تاریخ امضا: ${escapeInvoiceHtml(order.invoiceSignedAt.toISOString())}</p>
<p>نسخه امضا: ${Number(order.invoiceSignatureVersion || VERSION)}</p>
<table border="1" cellpadding="8" cellspacing="0">
<thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>جمع</th></tr></thead>
<tbody>${rows}</tbody>
</table>
<p><strong>مبلغ کل: ${escapeInvoiceHtml(snapshot.totalAmount)} تومان</strong></p>
<p>${valid ? "محتوای فاکتور با امضای ثبت‌شده مطابقت دارد." : "محتوای فاکتور با امضای ثبت‌شده مطابقت ندارد؛ به این نسخه اعتماد نکنید."}</p>
<p>انتخاب هوشمندانه، خرید مطمئن</p>
</main>
</body></html>`);
  }));
}

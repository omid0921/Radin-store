import { validateContestInput, summarizeContest } from "./club-contests.js";
import { startClubAutomation } from "./club-automation.js";
import { validateClubRewardWindow } from "./club-reward-availability.js";
import { calculateComboAvailability, calculateComboLineAllocations, calculateComboPrice, validateComboWindow } from "./combo-baskets.js";
import { loyaltyBenefits, applyLoyaltyDiscount } from "./loyalty.js";
import "dotenv/config";
import { getClientIp } from "./client-ip.js";
import { isTrustedPagesProxyRequest } from "./pages-proxy-auth.js";
import multer from "multer";
import { inspectProductImage } from "./product-image-validation.js";
import { optimizeProductImage, uploadProductImageObject, deleteProductImageObject, getProductImagePublicUrl, getProductImageObjectKeyFromPublicUrl } from "./product-image-storage.js";
import { randomUUID } from "node:crypto";
import { createSecureQrToken } from "./radin-identity.js";
import { buildCashLedgerReversalInput, recordCashLedgerOnce, requireCashLedgerSource, resolveCashLedgerReversalSource } from "./cash-ledger.js";
import { createJournalEntry, requirePostedJournalEntry } from "./journal-ledger.js";
import { resolveFinanceCategoryAccountCode } from "./finance-category-account.js";
import { calculateStoreCreditApplication, releaseReservedStoreCredit, lockCustomerStoreCredit} from "./store-credit.js";
import { calculateReferralCreditBalance, calculateReferralCreditReservation, calculateReferralCreditRefund, releaseReservedReferralCredit, spendReservedReferralCredit } from "./club-referral-credit.js";
import { ensureChartOfAccounts } from "./chart-of-accounts.js";
import { ensureCashAccountChartAccount, linkedCashChartId, resolveCashAccountForType, reverseCashJournal, syncCashAccountChartName } from "./cash-account-ledger.js";
import { calculateServiceFinancials, validateServicePaymentAmount } from "./service-payments.js";
import { calculateInventoryMovementReconciliation } from "./inventory-movement-reconciliation.js";
import { calculateReturnedCostSnapshot } from "./profit-calculation.js";
import { parseIsoDateBoundary, parseIsoDateRange } from "./finance-date-range.js";
import { buildOrderCostSnapshot } from "./order-cost-snapshot.js";
import { requireActiveOrderChequeForDelivery } from "./order-cheque-guard.js";
import { addCalendarMonthsClamped } from "./service-warranty-dates.js";
import {
  assertServiceCaseCanClose,
  assertWarrantyDecisionCanChange,
  assertServiceDeliveryPaid,
  assertServicePartConsumptionStatus
} from "./service-case-guards.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { z } from "zod";
import { prisma } from "./db.js";
import { hashPassword, verifyPassword, signToken, requireAuth, allowRoles } from "./auth.js";
import customerRouter from "./customer-routes.js";
import { requireCustomerAuth } from "./customer-auth.js";
import { sendSms } from "./sms-gateway.js";
import { createWholesaleReviewSmsWorker } from "./wholesale-review-sms.js";
import { calculateVariantPrices, resolveUnitPrice } from "./pricing-engine.js";
import { calculateCustomBasketProfitDiscount, estimateCustomBasketFifoCost } from "./custom-basket-pricing.js";
import {
  DEFAULT_SETTINGS,
  getPricingSettings,
  buildCalculatedPriceFields,
  serializeCalculatedPriceFields
} from "./pricing-service.js";
const app = express();
// Serialize Prisma BigInt values consistently in every JSON response.
app.set("json replacer", (_key, value) => typeof value === "bigint" ? value.toString() : value);
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") || false }));
app.use(express.json({ limit: "1mb" }));

// Browser-facing API traffic must pass through the authenticated Cloudflare Pages proxy.
// The lightweight health endpoint remains public for the Render/GitHub readiness check.
const pagesProxySecret = process.env.RADIN_PAGES_PROXY_SECRET?.trim();
app.use((req, res, next) => {
  if (req.path === "/health") return next();
  if (process.env.NODE_ENV !== "production" && !pagesProxySecret) return next();
  if (!isTrustedPagesProxyRequest(req.headers, pagesProxySecret)) {
    return res.status(403).json({ message: "درخواست باید از مسیر امن رادین عبور کند." });
  }
  next();
});

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
async function notifyAdminAboutPartnership(application) {
  const phone = process.env.RADIN_ADMIN_ALERT_PHONE?.trim();

  if (!phone) {
    console.error("شماره هشدار مدیریت در تنظیمات سرور ثبت نشده است.");
    return false;
  }

  if (!/^\+989[0-9]{9}$/.test(phone)) {
    console.error("فرمت شماره هشدار مدیریت معتبر نیست.");
    return false;
  }

  const typeLabel = application.type === "CREDIT" ? "اعتباری" : "عمده نقدی";

  const message =
    `رادین | درخواست همکاری جدید\n` +
    `نوع همکاری: ${typeLabel}\n` +
    `نام: ${application.fullName}\n` +
    `مجموعه: ${application.businessName}\n` +
    `شهر: ${application.city}\n` +
    `موبایل: ${application.mobile}`;

  try {
    await sendSms(phone, message);
    return true;
  } catch (error) {
    console.error("خطای ارسال پیامک هشدار همکاری:", error);
    return false;
  }
}
const sendPendingWholesaleReviewSms = createWholesaleReviewSmsWorker({ prisma, sendSms });

async function sendPendingPartnershipReminders() {
  const phone = process.env.RADIN_ADMIN_ALERT_PHONE?.trim();

  if (!phone || !/^\+989[0-9]{9}$/.test(phone)) {
    return;
  }

  const now = new Date();

  const dueApplications = await prisma.wholesaleApplication.findMany({
    where: {
      status: "PENDING",
      nextReminderAt: { lte: now }
    },
    select: {
      id: true,
      mobile: true,
      fullName: true,
      type: true,
      businessName: true,
      city: true
    }
  });

  for (const application of dueApplications) {
    // A 15-minute claim prevents concurrent duplicate attempts.
    const retryAt = new Date(Date.now() + 15 * 60 * 1000);

    const claimed = await prisma.wholesaleApplication.updateMany({
      where: {
        id: application.id,
        status: "PENDING",
        nextReminderAt: { lte: now }
      },
      data: { nextReminderAt: retryAt }
    });

    if (claimed.count !== 1) continue;

    const sent = await notifyAdminAboutPartnership(application);

    if (sent) {
      try {
        await prisma.wholesaleApplication.updateMany({
          where: {
            id: application.id,
            status: "PENDING"
          },
          data: {
            lastReminderSentAt: new Date(),
            nextReminderAt: new Date(Date.now() + 6 * 60 * 60 * 1000)
          }
        });
      } catch (error) {
        console.error("خطای ثبت زمان یادآوری همکاری:", error);
      }
    }
    // On failure, the 15-minute retry time remains scheduled.
  }
}

async function sendPendingChequeOrderReminders() {
  const phone = process.env.RADIN_ADMIN_ALERT_PHONE?.trim();
  const canSendSms = Boolean(phone && /^\+989[0-9]{9}$/.test(phone));

  if (!canSendSms) {
    console.error("شماره پیامک مدیریت تنظیم نشده یا معتبر نیست؛ هشدارها در پنل ثبت می‌شوند.");
  }

  const now = new Date();
  const activeStatuses = ["PENDING_REVIEW", "CONFIRMED", "PREPARING"];

  const reminderStages = [
    {
      hours: 24,
      field: "chequeReminderSentAt",
      title: "یادآوری ۲۴ ساعته سفارش چکی"
    },
    {
      hours: 48,
      field: "chequeDecisionReminderSentAt",
      title: "نیاز به تصمیم مدیریت درباره سفارش چکی"
    }
  ];

  for (const stage of reminderStages) {
    const cutoff = new Date(now.getTime() - stage.hours * 60 * 60 * 1000);

    const dueOrders = await prisma.order.findMany({
      where: {
        paymentMethod: "CHEQUE",
        paymentStatus: "UNPAID",
        status: { in: activeStatuses },
        createdAt: { lte: cutoff },
        [stage.field]: null
      },
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        mobile: true,
        createdAt: true
      }
    });

    for (const order of dueOrders) {
      const claimedAt = new Date();

      try {
        const claimed = await prisma.order.updateMany({
          where: {
            id: order.id,
            paymentMethod: "CHEQUE",
            paymentStatus: "UNPAID",
            status: { in: activeStatuses },
            createdAt: { lte: cutoff },
            [stage.field]: null
          },
          data: { [stage.field]: claimedAt }
        });

        if (claimed.count !== 1) continue;

        const createdAt = order.createdAt.toLocaleString("fa-IR", {
          timeZone: "Asia/Tehran"
        });

        const message =
          `رادین | ${stage.title}\n` +
          `شماره سفارش: ${order.orderNumber}\n` +
          `مشتری: ${order.customerName}\n` +
          `موبایل: ${order.mobile}\n` +
          `زمان ثبت: ${createdAt}\n` +
          `لطفاً وضعیت سفارش را بررسی کنید.`;

        if (canSendSms) {
          try {
            await sendSms(phone, message);
          } catch (error) {
            console.error("خطای ارسال پیامک هشدار سفارش چکی؛ هشدار پنل حفظ شد:", error);
          }
        }
      } catch (error) {
        console.error("خطای پردازش هشدار سفارش چکی:", error);
      }
    }
  }
}




async function expireUnpaidOrders() {
  const cutoff = new Date(Date.now() - 6 * 60 * 60 * 1000);

  const dueOrders = await prisma.order.findMany({
    where: {
      status: { in: ["PENDING_REVIEW", "CONFIRMED", "PREPARING"] },
      paymentStatus: "UNPAID",
      paymentMethod: "STANDARD",
      createdAt: { lte: cutoff }
    },
    select: {
    id: true, customerId: true,
    storeCreditApplied: true, orderNumber: true
  }
  });

  let expiredCount = 0;

  for (const candidate of dueOrders) {
    try {
      const expired = await prisma.$transaction(async tx => {
        const changed = await tx.order.updateMany({
          where: {
            id: candidate.id,
            status: { in: ["PENDING_REVIEW", "CONFIRMED", "PREPARING"] },
            paymentStatus: "UNPAID",
      paymentMethod: "STANDARD",
            createdAt: { lte: cutoff }
          },
          data: { status: "EXPIRED" }
        });

        if (changed.count !== 1) return false;
      await releaseReservedStoreCredit(tx, candidate, "انقضای سفارش");
      await releaseReservedReferralCredit(tx, candidate, "انقضای سفارش");

      const items = await tx.orderItem.findMany({
          where: { orderId: candidate.id }
        });

        const order = await tx.order.findUnique({
          where: { id: candidate.id },
          select: { orderNumber: true }
        });

        for (const item of items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stockQuantity: { increment: item.quantity } }
          });

          if (item.supplierInvoiceItemId) {
            await tx.supplierInvoiceItem.updateMany({
              where: {
                id: item.supplierInvoiceItemId,
                remainingQuantity: { not: null }
              },
              data: {
                remainingQuantity: { increment: item.quantity },
                remainingLandedCost: {
                  increment: item.totalCostSnapshot ?? 0n
                }
              }
            });
          }

          await tx.stockMovement.create({
            data: {
              variantId: item.variantId,
              type: "IN",
              quantity: item.quantity,
              reason: `آزادسازی موجودی سفارش منقضی‌شده ${order.orderNumber}`
            }
          });
        }

        return true;
      }, { isolationLevel: "Serializable" });

      if (expired) expiredCount++;
    } catch (error) {
      console.error("خطا در انقضای سفارش:", candidate.id, error);
    }
  }

  return expiredCount;
}

let unpaidOrderExpiryRunning = false;
async function runUnpaidOrderExpirySweep() {
  if (unpaidOrderExpiryRunning) return 0;
  unpaidOrderExpiryRunning = true;
  try {
    return await expireUnpaidOrders();
  } finally {
    unpaidOrderExpiryRunning = false;
  }
}

/* PRODUCT_IMAGE_UPLOAD_ROUTE */

let activeProductImageUploads = 0;

function limitConcurrentProductImageUploads(req, res, next) {
  if (activeProductImageUploads >= 1) {
    return res.status(429).json({
      message: "در حال حاضر یک درخواست بارگذاری تصویر در حال انجام است؛ پس از پایان آن دوباره تلاش کنید."
    });
  }
  activeProductImageUploads += 1;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    activeProductImageUploads = Math.max(0, activeProductImageUploads - 1);
  };
  res.once("finish", release);
  res.once("close", release);
  next();
}

const productImageUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6,
  message: "تعداد درخواست آپلود تصاویر بیش از حد مجاز است؛ ۱۵ دقیقه دیگر دوباره تلاش کنید."
});

const productImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype)) {
      return cb(Object.assign(
        new Error("فرمت عکس باید JPG، PNG یا WEBP باشد."),
        { status: 400 }
      ));
    }
    cb(null, true);
  }
});

app.post(
  "/admin/uploads/product-images",
  requireAuth,
  allowRoles("OWNER", "WAREHOUSE"),
  limitConcurrentProductImageUploads,
  productImageUploadLimiter,
  productImageUpload.array("images", 5),
  asyncRoute(async (req, res) => {
    if (!Array.isArray(req.files) || req.files.length === 0) {
      throw Object.assign(
        new Error("حداقل یک تصویر انتخاب کنید."),
        { status: 400 }
      );
    }

    const totalBytes = req.files.reduce((sum, file) => sum + file.buffer.length, 0);
    if (totalBytes > 15 * 1024 * 1024) {
      throw Object.assign(
        new Error("حجم مجموع تصاویر بیشتر از ۱۵ مگابایت است؛ تصاویر را در چند نوبت انتخاب کنید."),
        { status: 413 }
      );
    }

    for (const file of req.files) {
      const valid = await inspectProductImage(file);
      if (!valid) {
        throw Object.assign(
          new Error("یکی از تصاویر خراب، نامعتبر یا بیش از حد مجاز است."),
          { status: 400 }
        );
      }
    }

    const uploaded = [];
    try {
      for (const file of req.files) {
        const key = "products/" + randomUUID() + ".webp";
        const optimized = await optimizeProductImage(file.buffer);
        await uploadProductImageObject({
          key,
          body: optimized,
          contentType: "image/webp"
        });
        uploaded.push({
          url: getProductImagePublicUrl(key),
          name: key,
          key
        });
      }
    } catch (error) {
      await Promise.allSettled(
        uploaded.map((item) => deleteProductImageObject(item.key))
      );
      console.error(
        "Radin product image storage upload failed:",
        error?.name || "StorageError",
        error?.status || error?.$metadata?.httpStatusCode || "unknown"
      );
      throw Object.assign(
        new Error("ذخیره تصاویر انجام نشد؛ لطفاً دوباره تلاش کنید. محصولی با تصویر ناقص ثبت نشده است."),
        { status: 503 }
      );
    }

    res.json({
      images: uploaded.map(({ url, name }) => ({ url, name }))
    });
  })
);


// Process-local protection for development/single-instance deployments.
// Use a shared store (for example Redis) before running multiple API instances.
function rateLimit({ windowMs, max, message }) {
  const buckets = new Map();
  let nextCleanupAt = 0;

  return (req, res, next) => {
    const now = Date.now();
    const key = getClientIp(req);

    if (now >= nextCleanupAt) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
      nextCleanupAt = now + 60 * 1000;
    }

    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, max - entry.count)));
    res.setHeader("RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));
    if (entry.count > max) return res.status(429).json({ message });
    next();
  };
}
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: "تعداد تلاش ورود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید." });
const bootstrapLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 5, message: "تعداد درخواست راه‌اندازی بیش از حد مجاز است." });
const orderLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 8, message: "تعداد ثبت سفارش زیاد است؛ کمی بعد دوباره تلاش کنید." });
const wholesaleApplicationLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 3, message: "تعداد درخواست همکاری زیاد است؛ یک ساعت دیگر دوباره تلاش کنید." });
const money = z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const variantSchema = z.object({
  title: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(80).optional().nullable(),
  barcode: z.string().trim().max(80).optional().nullable(),
  retailPrice: money,
  wholesalePrice: money.default(0),
  purchasePrice: money.default(0),
  stockQuantity: z.coerce.number().int().nonnegative().default(0),
  minimumStock: z.coerce.number().int().nonnegative().default(3)
,
  warrantyEnabled: z.boolean().optional().default(false),
  warrantyMonths: z.coerce.number().int().min(1).max(120).optional().nullable(),
  warrantyTerms: z.string().trim().max(1000).optional().nullable(),
  serialTrackingEnabled: z.boolean().optional().default(false)
});
const productSchema = z.object({
  name: z.string().trim().min(1).max(180),
  brand: z.string().trim().max(120).optional().nullable(),
  description: z.string().max(4000).optional().nullable(),
  imageUrl: z.string().trim().url().max(2000).nullable().optional(),
  images: z.array(z.string().trim().url().max(2000)).max(4).optional(),
  categoryId: z.string().optional().nullable(),
  variants: z.array(variantSchema).min(1).max(100)
});
const orderSchema = z.object({
  addressId: z.string().min(1).optional().nullable(),
  city: z.string().trim().min(2).max(100).optional().nullable(),
  address: z.string().trim().min(8).max(1000).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  shippingMethod: z.enum(["SNAPBOX", "POST", "TIPAX", "CHAPAR", "MAHEX", "FREIGHT"]).default("POST"),
  useStoreCredit: z.boolean().optional().default(false),
  useReferralCredit: z.boolean().optional().default(false),
  paymentMethod: z.enum(["STANDARD", "CHEQUE"]).optional(),
  pricingType: z.enum([
    "RETAIL",
    "RETAIL_CREDIT",
    "WHOLESALE_CASH",
    "WHOLESALE_CHEQUE"
  ]).optional(),
  chequeMonths: z.coerce.number().int().min(1).max(3).optional().nullable(),
  items: z.array(z.object({ variantId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(50) })).max(50).default([]),
  comboBaskets: z.array(z.object({ basketId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(10) }).strict()).max(20).default([]),
  customBasketItems: z.array(z.object({ variantId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(10) }).strict()).default([]),
}).strict().superRefine((data, ctx) => {
  if (!data.items.length && !data.comboBaskets.length && !data.customBasketItems.length) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["items"], message: "سبد خرید خالی است." });
  if (data.customBasketItems.length > 0) {
    const distinctCustomVariants = new Set(data.customBasketItems.map(item => item.variantId));
    if (distinctCustomVariants.size < 5 || distinctCustomVariants.size !== data.customBasketItems.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customBasketItems"],
        message: "سبد انتخابی باید حداقل ۵ تنوع کالای متفاوت داشته باشد و هر تنوع فقط یک‌بار ثبت شود."
      });
    }
  }

  if (!data.addressId && (!data.city || !data.address)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["addressId"],
      message: "برای ثبت سفارش یک نشانی معتبر انتخاب کنید."
    });
  }

  if (data.pricingType === "WHOLESALE_CHEQUE" &&
      ![1, 2, 3].includes(data.chequeMonths)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["chequeMonths"],
      message: "برای خرید عمده چکی، سررسید یک تا سه‌ماهه را انتخاب کنید."
    });
  }

  if (data.pricingType &&
      data.paymentMethod &&
      ((data.pricingType === "RETAIL_CREDIT" ||
        data.pricingType === "WHOLESALE_CHEQUE") !==
       (data.paymentMethod === "CHEQUE"))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["paymentMethod"],
      message: "روش پرداخت با نوع خرید انتخاب‌شده همخوانی ندارد."
    });
  }
});

app.get("/health", asyncRoute(async (_req, res) => {
  // Readiness check: verify both the API process and its Neon database connection.
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true, service: "radin-store-api", database: "connected", version: "0.8.0" });
}));

app.post("/auth/bootstrap-owner", bootstrapLimiter, asyncRoute(async (req, res) => {
  const body = z.object({
    secret: z.string().min(16),
    mobile: z.string().trim().min(8).max(20),
    fullName: z.string().trim().min(2).max(120),
    password: z.string().min(10).max(100)
  }).parse(req.body);

  if (!process.env.OWNER_BOOTSTRAP_SECRET ||
      body.secret !== process.env.OWNER_BOOTSTRAP_SECRET) {
    return res.status(403).json({ message: "کلید راه‌اندازی معتبر نیست." });
  }
  const passwordHash = await hashPassword(body.password);
  const staff = await prisma.$transaction(async (tx) => {
    // Serialize first-owner creation across concurrent requests on PostgreSQL.
await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(74192831)) AS lock`;
    const count = await tx.staff.count({ where: { role: "OWNER" } });
    if (count > 0) throw Object.assign(new Error("مدیر اصلی قبلاً ساخته شده است."), { status: 409 });
    return tx.staff.create({
      data: { mobile: body.mobile, fullName: body.fullName, passwordHash, role: "OWNER" },
      select: { id: true, mobile: true, fullName: true, role: true }
    });
  });
  return res.status(201).json({ staff });
}));

app.post("/auth/login", loginLimiter, asyncRoute(async (req, res) => {
  const body = z.object({
    mobile: z.string().trim().min(8).max(20),
    password: z.string().min(1).max(100)
  }).parse(req.body);
  const staff = await prisma.staff.findUnique({ where: { mobile: body.mobile } });
  if (!staff || !staff.isActive || !(await verifyPassword(body.password, staff.passwordHash))) {
    return res.status(401).json({ message: "شماره موبایل یا رمز عبور اشتباه است." });
  }
  res.json({
    token: signToken(staff),
    expiresIn: 28800,
    staff: { id: staff.id, mobile: staff.mobile, fullName: staff.fullName, role: staff.role }
  });
}));

app.get("/auth/me", requireAuth, (req, res) => {
  const { id, mobile, fullName, role } = req.staff;
  res.json({ id, mobile, fullName, role });
});

// Public catalogue intentionally never returns wholesale or purchase prices.
app.use("/customer", customerRouter);
app.get("/public/products", asyncRoute(async (_req, res) => {
  const settings = await getPricingSettings(prisma);
  const products = await prisma.product.findMany({
    where: { isActive: true, variants: { some: { isActive: true } } },
    include: {
      category: { select: { id: true, name: true, parentId: true } },
      variants: {
        where: { isActive: true },
        select: {
          id: true, title: true, sku: true, retailPrice: true,
          stockQuantity: true, warrantyEnabled: true, warrantyMonths: true, warrantyTerms: true
        }
      }
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }, { id: "asc" }]
  });
  res.json(products.map(p => ({
    id: p.id, name: p.name, brand: p.brand, description: p.description,
    imageUrl: p.imageUrl, images: p.images, category: p.category,
    variants: p.variants.map(v => {
      const displayPrice = resolveUnitPrice(
        calculateVariantPrices(v, settings),
        "RETAIL",
        1,
        null
      ).toString();
      return {
        id: v.id, title: v.title, sku: v.sku,
        retailPrice: displayPrice, displayPrice,
        stockQuantity: v.stockQuantity,
        warrantyEnabled: v.warrantyEnabled,
        warrantyMonths: v.warrantyMonths,
        warrantyTerms: v.warrantyTerms
      };
    })
  })));
}));


function comboBasketInputSchema() {
  return z.object({
    title: z.string().trim().min(2).max(140),
    description: z.string().trim().max(1200).optional().nullable(),
    imageUrl: z.string().trim().url().max(2000).optional().nullable(),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
    discountType: z.enum(["PERCENT", "AMOUNT"]).default("PERCENT"),
    discountValue: z.string().regex(/^\d{1,18}$/).transform(BigInt),
    startsAt: z.coerce.date().optional().nullable(),
    endsAt: z.coerce.date().optional().nullable(),
    sortOrder: z.coerce.number().int().min(-10000).max(10000).optional(),
    folderId: z.string().trim().min(1).optional().nullable(),
    collectionKey: z.enum(["family","power","audio","value","gift","wholesale","workspace","gaming","console"]).optional().nullable(),
    items: z.array(z.object({
      variantId: z.string().trim().min(1),
      quantity: z.coerce.number().int().min(1).max(50)
    }).strict()).min(2).max(20)
  }).strict().superRefine((data, ctx) => {
    if (data.discountType === "PERCENT" && data.discountValue > 90n) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["discountValue"], message: "تخفیف درصدی حداکثر ۹۰ درصد است." });
    }
    if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endsAt"], message: "پایان عرضه باید بعد از شروع باشد." });
    }
    if (new Set(data.items.map(x => x.variantId)).size !== data.items.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["items"], message: "هر تنوع کالا فقط یک‌بار در سبد ثبت شود." });
    }
  });
}

function serializeComboBasket(basket, pricingType = "RETAIL", settings = null, chequeMonths = 1) {
  const components = (basket.items || []).map(item => {
    const v = item.variant;
    return {
      id: item.id, variantId: item.variantId, quantity: item.quantity,
      productName: v.product.name, variantTitle: v.title, imageUrl: v.product.imageUrl || v.product.images?.find(url => typeof url === "string" && url.trim()) || null,
      stockQuantity: v.stockQuantity, reservedQuantity: v.reservedQuantity,
      retailUnitPrice: String(settings ? resolveUnitPrice(calculateVariantPrices(v, settings), "RETAIL", item.quantity, null) : (v.retailPrice || 0)),
      wholesaleUnitPrice: String(settings ? resolveUnitPrice(
        calculateVariantPrices(v, settings),
        pricingType === "WHOLESALE_CHEQUE" ? "WHOLESALE_CHEQUE" : "WHOLESALE_CASH",
        item.quantity,
        pricingType === "WHOLESALE_CHEQUE" ? chequeMonths : null
      ) : (v.wholesalePrice || 0))
    };
  });
  const retailSubtotal = components.reduce((sum, item) => sum + BigInt(item.retailUnitPrice) * BigInt(item.quantity), 0n);
  const wholesaleSubtotal = components.reduce((sum, item) => sum + BigInt(item.wholesaleUnitPrice) * BigInt(item.quantity), 0n);
  const safePrice = (subtotal, rows) => {
    if (subtotal <= 0n) return { subtotal:0n, discount:0n, total:0n };
    try { return calculateComboLineAllocations({ components: rows, discountType: basket.discountType, discountValue: basket.discountValue }); }
    catch { return { subtotal, discount:subtotal, total:0n }; }
  };
  const retail = safePrice(retailSubtotal, components.map(x => ({ id:x.variantId, quantity:x.quantity, unitPrice:x.retailUnitPrice })));
  const wholesale = safePrice(wholesaleSubtotal, components.map(x => ({ id:x.variantId, quantity:x.quantity, unitPrice:x.wholesaleUnitPrice })));
  const availableQuantity = calculateComboAvailability(basket.items);
  const selected = pricingType === "WHOLESALE_CASH" || pricingType === "WHOLESALE_CHEQUE" ? wholesale : retail;
  return {
    id: basket.id, title: basket.title, description: basket.description,
    imageUrl: basket.imageUrl, status: basket.status,
    folderId: basket.folderId || null,
    collectionKey: basket.collectionKey || null,
    folder: basket.folder ? { id: basket.folder.id, slug: basket.folder.slug, name: basket.folder.name, icon: basket.folder.icon, parentId: basket.folder.parentId } : null,
    discountType: basket.discountType, discountValue: String(basket.discountValue),
    startsAt: basket.startsAt, endsAt: basket.endsAt, sortOrder: basket.sortOrder,
    availableQuantity, subtotal: String(selected.subtotal), discountAmount: String(selected.discount),
    finalPrice: String(selected.total), retailFinalPrice: String(retail.total), wholesaleFinalPrice: String(wholesale.total),
    retailSubtotal: String(retail.subtotal), wholesaleSubtotal: String(wholesale.subtotal), items: components
  };
}

function serializeCustomerComboBasket(basket, pricingType = "RETAIL", settings = null, chequeMonths = 1) {
  const data = serializeComboBasket(basket, pricingType, settings, chequeMonths);
  const wholesale = pricingType === "WHOLESALE_CASH" || pricingType === "WHOLESALE_CHEQUE";
  return {
    id: data.id, title: data.title, description: data.description, imageUrl: data.imageUrl,
    status: data.status, discountType: data.discountType, discountValue: data.discountValue,
    startsAt: data.startsAt, endsAt: data.endsAt, sortOrder: data.sortOrder,
    folderId: data.folderId, folder: data.folder, collectionKey: data.collectionKey,
    availableQuantity: data.availableQuantity, subtotal: data.subtotal,
    discountAmount: data.discountAmount, finalPrice: data.finalPrice,
    items: data.items.map(item => ({
      variantId: item.variantId, quantity: item.quantity, productName: item.productName,
      variantTitle: item.variantTitle, imageUrl: item.imageUrl,
      unitPrice: wholesale ? item.wholesaleUnitPrice : item.retailUnitPrice
    }))
  };
}

const comboBasketInclude = {
  folder: { select: { id: true, slug: true, name: true, icon: true, parentId: true } },
  items: {
    orderBy: { id: "asc" },
    include: { variant: { include: { product: { select: { name: true, imageUrl: true, images: true, isActive: true } } } } }
  }
};

async function addComboBasketSelections(tx, selections = [], quantities) {
  if (!selections.length) return [];
  const ids = selections.map(x => x.basketId);
  if (new Set(ids).size !== ids.length) throw Object.assign(new Error("تعداد یک سبد را افزایش بده؛ همان سبد را دوبار اضافه نکن."), { status: 400 });
  const baskets = await tx.comboBasket.findMany({ where: { id: { in: ids } }, include: comboBasketInclude });
  if (baskets.length !== ids.length) throw Object.assign(new Error("یکی از سبدهای ترکیبی دیگر در دسترس نیست."), { status: 409 });
  const byId = new Map(baskets.map(b => [b.id, b]));
  const used = new Set(quantities.keys()); const result = [];
  for (const selection of selections) {
    const basket = byId.get(selection.basketId);
    if (basket.status !== "ACTIVE" || !validateComboWindow(basket) || basket.items.length < 2 || basket.items.some(i => !i.variant.isActive || !i.variant.product.isActive)) throw Object.assign(new Error(`سبد «${basket.title}» فعال یا قابل عرضه نیست.`), { status: 409 });
    if (calculateComboAvailability(basket.items) < selection.quantity) throw Object.assign(new Error(`موجودی اجزای سبد «${basket.title}» کافی نیست.`), { status: 409 });
    for (const item of basket.items) {
      if (used.has(item.variantId)) throw Object.assign(new Error("یک کالا را هم‌زمان تکی و در چند سبد ترکیبی انتخاب نکن."), { status: 400 });
      used.add(item.variantId); quantities.set(item.variantId, item.quantity * selection.quantity);
    }
    result.push({ basket, quantity: selection.quantity });
  }
  return result;
}
function buildComboLinePricing(entries, variantsById, settings, pricingType, chequeMonths = null, loyaltyBps = 0) {
  const map = new Map();
  for (const entry of entries) {
    const parts = entry.basket.items.map(item => {
      const variant = variantsById.get(item.variantId); const quantity = item.quantity * entry.quantity;
      const type = pricingType === "RETAIL_CREDIT" ? "RETAIL" : pricingType;
      const raw = resolveUnitPrice(calculateVariantPrices(variant, settings), type, quantity, pricingType === "WHOLESALE_CHEQUE" ? chequeMonths : null);
      const unitPrice = applyLoyaltyDiscount(raw, loyaltyBps);
      return { id: item.variantId, quantity, unitPrice };
    });
    let allocation;
    try { allocation = calculateComboLineAllocations({ components: parts, discountType: entry.basket.discountType, discountValue: entry.basket.discountValue }); }
    catch (error) { throw Object.assign(new Error(`قیمت سبد «${entry.basket.title}» معتبر نیست: ${error.message}`), { status: 409 }); }
    for (const part of allocation.components) {
      map.set(part.id, { comboBasketId: entry.basket.id, comboBasketTitle: entry.basket.title, lineTotal: part.lineTotal, unitPrice: part.unitPrice });
    }
  }
  return map;
}

app.get("/public/combo-basket-folders", asyncRoute(async (_req, res) => {
  const folders = await prisma.comboBasketFolder.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, slug: true, name: true, icon: true, parentId: true, sortOrder: true }
  });
  res.set("Cache-Control", "public, max-age=60");
  res.json(folders);
}));

app.get("/public/combo-baskets", asyncRoute(async (_req, res) => {
  const now = new Date();
  const settings = await getPricingSettings(prisma);
  const baskets = await prisma.comboBasket.findMany({
    where: { status: "ACTIVE", AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
    include: comboBasketInclude,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
  });
  const visible = baskets.filter(b => b.items.every(i => i.variant.isActive && i.variant.product.isActive));
  res.json(visible.map(b => serializeCustomerComboBasket(b, "RETAIL", settings)).filter(b => b.availableQuantity > 0 && BigInt(b.finalPrice) > 0n));
}));

app.get("/customer/combo-baskets", requireCustomerAuth, asyncRoute(async (req, res) => {
  const [cash, cheque] = await Promise.all([
    prisma.wholesaleApplication.findFirst({ where: { customerId: req.customer.id, type: "CASH", status: "APPROVED" }, select: { id: true } }),
    prisma.wholesaleApplication.findFirst({ where: { customerId: req.customer.id, type: "CREDIT", status: "APPROVED", creditCheckStatus: "VERIFIED" }, select: { id: true } })
  ]);
  const requestedMethod = req.query.paymentMethod === "CHEQUE" ? "CHEQUE" : "STANDARD";
  const chequeMonths = Number(req.query.chequeMonths || 1);
  if (requestedMethod === "CHEQUE" && ![1, 2, 3].includes(chequeMonths)) {
    return res.status(400).json({ message: "مدت چک باید یک، دو یا سه ماه باشد." });
  }
  if (requestedMethod === "CHEQUE" && !cheque) {
    return res.status(403).json({ message: "مجوز خرید عمده چکی و اعتبارسنجی موفق برای حساب شما ثبت نشده است." });
  }
  const pricingType = requestedMethod === "CHEQUE" || (!cash && cheque)
    ? "WHOLESALE_CHEQUE"
    : cash ? "WHOLESALE_CASH" : "RETAIL";
  const settings = await getPricingSettings(prisma);
  const now = new Date();
  const baskets = await prisma.comboBasket.findMany({
    where: { status: "ACTIVE", AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
    include: comboBasketInclude, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
  });
  const visible = baskets.filter(b => b.items.every(i => i.variant.isActive && i.variant.product.isActive));
  res.json({ pricingType, chequeMonths: pricingType === "WHOLESALE_CHEQUE" ? chequeMonths : null, baskets: visible.map(b => serializeCustomerComboBasket(b, pricingType, settings, chequeMonths)).filter(b => b.availableQuantity > 0 && BigInt(b.finalPrice) > 0n) });
}));

app.get("/admin/combo-basket-folders", requireAuth, allowRoles("OWNER"), asyncRoute(async (_req, res) => {
  const folders = await prisma.comboBasketFolder.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { baskets: true } } }
  });
  res.json(folders.map(folder => ({ id: folder.id, slug: folder.slug, name: folder.name, icon: folder.icon, parentId: folder.parentId, isActive: folder.isActive, sortOrder: folder.sortOrder, basketCount: folder._count.baskets })));
}));

app.get("/admin/combo-baskets", requireAuth, allowRoles("OWNER"), asyncRoute(async (_req, res) => {
  const [baskets, settings] = await Promise.all([prisma.comboBasket.findMany({ include: comboBasketInclude, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }), getPricingSettings(prisma)]);
  res.json(baskets.map(b => ({ ...serializeComboBasket(b, "RETAIL", settings), status: b.status, createdAt: b.createdAt, updatedAt: b.updatedAt })));
}));

app.post("/admin/combo-baskets", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const data = comboBasketInputSchema().parse(req.body);
  if (data.folderId) {
    const folder = await prisma.comboBasketFolder.findFirst({ where: { id: data.folderId, isActive: true }, select: { id: true } });
    if (!folder) return res.status(400).json({ message: "پوشه انتخاب‌شده معتبر یا فعال نیست." });
  }
  const variants = await prisma.productVariant.findMany({ where: { id: { in: data.items.map(x => x.variantId) }, isActive: true, product: { isActive: true } }, select: { id: true } });
  if (variants.length !== data.items.length) return res.status(400).json({ message: "همه اجزای سبد باید کالاهای فعال باشند." });
  const basket = await prisma.comboBasket.create({ data: {
    title: data.title, description: data.description || null, imageUrl: data.imageUrl || null,
    folderId: data.folderId || null,
    collectionKey: data.collectionKey || null,
    status: data.status || "DRAFT", discountType: data.discountType, discountValue: data.discountValue,
    startsAt: data.startsAt || null, endsAt: data.endsAt || null, sortOrder: data.sortOrder || 0,
    items: { create: data.items }
  }, include: comboBasketInclude });
  res.status(201).json(serializeComboBasket(basket, "RETAIL", await getPricingSettings(prisma)));
}));

app.patch("/admin/combo-baskets/:id", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const data = comboBasketInputSchema().parse(req.body);
  if (data.folderId) {
    const folder = await prisma.comboBasketFolder.findFirst({ where: { id: data.folderId, isActive: true }, select: { id: true } });
    if (!folder) return res.status(400).json({ message: "پوشه انتخاب‌شده معتبر یا فعال نیست." });
  }
  const variants = await prisma.productVariant.findMany({ where: { id: { in: data.items.map(x => x.variantId) }, isActive: true, product: { isActive: true } }, select: { id: true } });
  if (variants.length !== data.items.length) return res.status(400).json({ message: "همه اجزای سبد باید کالاهای فعال باشند." });
  const basket = await prisma.$transaction(async tx => {
    const current = await tx.comboBasket.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!current) throw Object.assign(new Error("سبد ترکیبی پیدا نشد."), { status: 404 });
    await tx.comboBasketItem.deleteMany({ where: { basketId: current.id } });
    return tx.comboBasket.update({ where: { id: current.id }, data: {
      title: data.title, description: data.description || null, imageUrl: data.imageUrl || null,
      folderId: data.folderId || null,
      collectionKey: data.collectionKey || null,
      status: data.status || "DRAFT", discountType: data.discountType, discountValue: data.discountValue,
      startsAt: data.startsAt || null, endsAt: data.endsAt || null, sortOrder: data.sortOrder || 0,
      items: { create: data.items }
    }, include: comboBasketInclude });
  });
  res.json(serializeComboBasket(basket, "RETAIL", await getPricingSettings(prisma)));
}));


const pricingSettingsPatchSchema = z.object({
  monthlyChequeRateBps: z.number().int().min(0).max(10000).optional(),
  cashTier1DiscountBps: z.number().int().min(0).max(10000).optional(),
  cashTier2DiscountBps: z.number().int().min(0).max(10000).optional(),
  cashTier3DiscountBps: z.number().int().min(0).max(10000).optional(),

  retailDiscountEnabled: z.boolean().optional(),
  retailDiscountType: z.enum(["PERCENT", "AMOUNT"]).optional(),
  retailDiscountValue: z.string()
    .regex(/^\d{1,18}$/, "مقدار تخفیف نامعتبر است")
    .transform(value => BigInt(value))
    .optional(),

  wholesaleDiscountEnabled: z.boolean().optional(),
  wholesaleDiscountType: z.enum(["PERCENT", "AMOUNT"]).optional(),
  wholesaleDiscountValue: z.string()
    .regex(/^\d{1,18}$/, "مقدار تخفیف نامعتبر است")
    .transform(value => BigInt(value))
    .optional(),
  customBasketEnabled: z.boolean().optional(),
  customBasketProfitShareBps: z.number().int().min(0).max(10000).optional()
}).strict().refine(
  value => Object.keys(value).length > 0,
  { message: "حداقل یک تنظیم باید ارسال شود." }
);

function serializePricingSettings(settings) {
  return {
    ...settings,
    retailDiscountValue: String(settings.retailDiscountValue ?? 0),
    wholesaleDiscountValue: String(settings.wholesaleDiscountValue ?? 0)
  };
}

app.get("/public/custom-basket-settings", asyncRoute(async (_req, res) => {
  const settings = await getPricingSettings(prisma);
  res.set("Cache-Control", "no-store");
  res.json({ enabled: settings.customBasketEnabled !== false, minDistinctProducts: 5, maxQuantityPerProduct: 10 });
}));

app.get("/admin/pricing-settings", requireAuth, allowRoles("OWNER"), asyncRoute(async (_req, res) => {
  const settings = await getPricingSettings(prisma);
  res.json(serializePricingSettings(settings));
}));

app.patch("/admin/pricing-settings", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const data = pricingSettingsPatchSchema.parse(req.body);

  const settings = await prisma.pricingSettings.upsert({
    where: { id: "global" },
    create: {
      id: "global",
      ...DEFAULT_SETTINGS,
      ...data
    },
    update: data
  });

  res.json({
    message: "تنظیمات قیمت‌گذاری ذخیره شد.",
    settings: serializePricingSettings(settings)
  });
}));


app.get("/admin/products", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (_req, res) => {
  const products = await prisma.product.findMany({
    include: { category: true, variants: { orderBy: { createdAt: "asc" } } },
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }, { id: "asc" }]
  });
  res.json(products.map(p => ({
    ...p,
    variants: p.variants.map(v => ({
      ...v,
      retailPrice: v.retailPrice.toString(),
      wholesalePrice: v.wholesalePrice.toString(),
      purchasePrice: v.purchasePrice.toString(),
      ...serializeCalculatedPriceFields(v)
    }))
  })));
}));



app.post("/admin/products/reorder", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({ productId: z.string().min(1), direction: z.enum(["UP", "DOWN"]) }).strict().parse(req.body);
  const result = await prisma.$transaction(async tx => {
    const current = await tx.product.findUnique({ where: { id: body.productId }, select: { id: true, categoryId: true } });
    if (!current) throw Object.assign(new Error("محصول پیدا نشد."), { status: 404 });
    const siblings = await tx.product.findMany({
      where: { categoryId: current.categoryId },
      orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }, { id: "asc" }],
      select: { id: true }
    });
    const from = siblings.findIndex(item => item.id === current.id);
    const to = from + (body.direction === "UP" ? -1 : 1);
    if (from < 0 || to < 0 || to >= siblings.length) return { moved: false };
    [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
    await Promise.all(siblings.map((item, index) => tx.product.update({ where: { id: item.id }, data: { sortOrder: index } })));
    return { moved: true };
  });
  res.json({ success: true, ...result });
}));

app.post("/admin/products", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = productSchema.parse(req.body);
  const settings = await getPricingSettings(prisma);

  const product = await prisma.product.create({
    data: {
      name: body.name,
      brand: body.brand,
      description: body.description,
      imageUrl: body.imageUrl,
      images: body.images || [],
      categoryId: body.categoryId || null,
      variants: {
        create: body.variants.map(v => ({
          ...v,
          sku: v.sku || null,
          barcode: v.barcode || null,
          retailPrice: BigInt(v.retailPrice),
          wholesalePrice: BigInt(v.wholesalePrice),
          purchasePrice: BigInt(v.purchasePrice),
          ...buildCalculatedPriceFields({
            retailPrice: BigInt(v.retailPrice),
            wholesalePrice: BigInt(v.wholesalePrice)
          }, settings)
        }))
      }
    },
    include: { variants: true, category: true }
  });

  res.status(201).json({
    id: product.id,
    name: product.name,
    variantsCount: product.variants.length
  });
}));app.delete("/admin/products/:id/images", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const { url } = z.object({
    url: z.string().trim().url().max(2000)
  }).strict().parse(req.body);

  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    select: { id: true, imageUrl: true, images: true }
  });

  if (!product) return res.status(404).json({ message: "محصول پیدا نشد." });

  const currentImages = [...new Set([
    product.imageUrl,
    ...(Array.isArray(product.images) ? product.images : [])
  ].filter(Boolean))];

  if (!currentImages.includes(url)) {
    return res.status(404).json({ message: "این عکس در تصاویر همین محصول ثبت نشده است." });
  }

  const wasMainImage = product.imageUrl === url;
  const remainingSideImages = [
    ...new Set((Array.isArray(product.images) ? product.images : []).filter(Boolean))
  ].filter(image => image !== url);

  const imageUrl = wasMainImage
    ? (remainingSideImages.shift() || null)
    : product.imageUrl;

  const images = remainingSideImages;

  await prisma.product.update({
    where: { id: product.id },
    data: { imageUrl, images }
  });

  const sharedCount = await prisma.product.count({
    where: {
      id: { not: product.id },
      OR: [{ imageUrl: url }, { images: { has: url } }]
    }
  });

  if (sharedCount > 0) {
    return res.json({
      ok: true,
      fileDeleted: false,
      imageUrl,
      images,
      message: "عکس از این محصول جدا شد؛ چون محصول دیگری هم از آن استفاده می‌کند، فایل اصلی محفوظ ماند."
    });
  }

  const neonStorageKey = getProductImageObjectKeyFromPublicUrl(url);
  if (neonStorageKey) {
    try {
      await deleteProductImageObject(neonStorageKey);
      return res.json({
        ok: true,
        fileDeleted: true,
        imageUrl,
        images,
        message: "عکس با موفقیت از محصول و فضای ذخیره‌سازی رادین حذف شد."
      });
    } catch (error) {
      console.error(
        "Radin product image object cleanup failed:",
        error?.status || error?.name || "StorageError"
      );
      return res.json({
        ok: true,
        fileDeleted: false,
        imageUrl,
        images,
        message: "عکس از محصول جدا شد، اما حذف فایل از فضای ذخیره‌سازی انجام نشد."
      });
    }
  }

  const match = /^https:\/\/radin-store\.pages\.dev\/assets\/products\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|png|webp)$/i.exec(url);

  if (!match) {
    return res.json({
      ok: true,
      fileDeleted: false,
      imageUrl,
      images,
      message: "عکس از محصول جدا شد؛ فایل خارج از پوشه اختصاصی تصاویر رادین بود و حذف نشد."
    });
  }

  return res.json({
    ok: true,
    fileDeleted: false,
    imageUrl,
    images,
    message: "عکس از محصول جدا شد؛ فایل قدیمی در مخزن ثابت سایت باقی می‌ماند تا حذف آن باعث انتشار مجدد سایت نشود."
  });
}));

app.patch("/admin/products/:id", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(1).max(180).optional(),
    brand: z.string().trim().max(120).nullable().optional(),
    description: z.string().max(4000).nullable().optional(),
      imageUrl: z.string().trim().url().max(2000).nullable().optional(),
    images: z.array(z.string().trim().url().max(2000)).max(4).optional(),
    categoryId: z.string().nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional()
  }).strict().parse(req.body);
  const current = await prisma.product.findUnique({
    where: { id: req.params.id },
    select: { id: true, categoryId: true }
  });
  if (!current) return res.status(404).json({ message: "محصول پیدا نشد." });
  const data = { ...body };
  if (body.categoryId !== undefined && body.categoryId !== current.categoryId && body.sortOrder === undefined) {
    const lastSibling = await prisma.product.findFirst({
      where: { categoryId: body.categoryId ?? null, id: { not: current.id } },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true }
    });
    data.sortOrder = (lastSibling?.sortOrder ?? -1) + 1;
  }
  const updated = await prisma.product.update({ where: { id: current.id }, data });
  res.json({ id: updated.id, name: updated.name, isActive: updated.isActive });
}));

app.post("/admin/products/:productId/variants", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = variantSchema.parse(req.body);
  const settings = await getPricingSettings(prisma);

  const variant = await prisma.productVariant.create({
    data: {
      productId: req.params.productId,
      ...body,
      sku: body.sku || null,
      barcode: body.barcode || null,
      retailPrice: BigInt(body.retailPrice),
      wholesalePrice: BigInt(body.wholesalePrice),
      purchasePrice: BigInt(body.purchasePrice),
      ...buildCalculatedPriceFields({
        retailPrice: BigInt(body.retailPrice),
        wholesalePrice: BigInt(body.wholesalePrice)
      }, settings)
    }
  });

  res.status(201).json({ id: variant.id, title: variant.title });
}));app.patch("/admin/variants/:id", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = variantSchema.partial()
    .extend({ isActive: z.boolean().optional() })
    .strict()
    .parse(req.body);

  const data = { ...body };

  for (const key of ["retailPrice", "wholesalePrice", "purchasePrice"]) {
    if (data[key] !== undefined) data[key] = BigInt(data[key]);
  }

  if (data.retailPrice !== undefined || data.wholesalePrice !== undefined) {
    const current = await prisma.productVariant.findUnique({
      where: { id: req.params.id },
      select: { id: true, retailPrice: true, wholesalePrice: true }
    });

    if (!current) {
      return res.status(404).json({ message: "تنوع کالا پیدا نشد." });
    }

    const settings = await getPricingSettings(prisma);

    Object.assign(data, buildCalculatedPriceFields({
      retailPrice: data.retailPrice ?? current.retailPrice,
      wholesalePrice: data.wholesalePrice ?? current.wholesalePrice
    }, settings));
  }

  const variant = await prisma.productVariant.update({
    where: { id: req.params.id },
    data
  });

  res.json({
    id: variant.id,
    title: variant.title,
    isActive: variant.isActive
  });
}));
// تخصیص اتمی تعداد و بهای واقعی از یک محموله FIFO
async function consumeRadinLotCost(tx, lot, quantity) {
  const { takeRemainingLandedCost } = await import("./landed-cost.js");
  const remainingQty = lot.remainingQuantity;
  const remainingCost = lot.remainingLandedCost == null
    ? BigInt(lot.unitCost) * BigInt(remainingQty)
    : BigInt(lot.remainingLandedCost);

  const allocation = takeRemainingLandedCost(
    remainingCost, remainingQty, quantity
  );

  const data = { remainingQuantity: { decrement: quantity } };
  if (lot.remainingLandedCost != null) {
    data.remainingLandedCost = { decrement: allocation.portionCost };
  }

  const changed = await tx.supplierInvoiceItem.updateMany({
    where: {
      id: lot.id,
      remainingQuantity: { gte: quantity },
      remainingLandedCost: lot.remainingLandedCost
    },
    data
  });

  if (changed.count !== 1) {
    throw Object.assign(
      new Error("موجودی یا بهای محموله هم‌زمان تغییر کرده است؛ دوباره تلاش کنید."),
      { status: 409 }
    );
  }
  return allocation.portionCost;
}

// FIFO allocation from posted supplier purchase lots.
async function allocateRadinStockLots(tx, variantId, quantity) {
  let remaining = quantity;
  const portions = [];

  const lots = await tx.supplierInvoiceItem.findMany({
    where: {
      variantId,
      remainingQuantity: { gt: 0 },
      invoice: { status: "POSTED" }
    },
    orderBy: [
      { invoice: { postedAt: "asc" } },
      { createdAt: "asc" }
    ]
  });

  for (const lot of lots) {
    if (remaining <= 0) break;
    const take = Math.min(lot.remainingQuantity || 0, remaining);
    if (!take) continue;

    const cost = await consumeRadinLotCost(tx, lot, take);
    portions.push({ lot, quantity: take, cost });
    remaining -= take;
  }

  if (remaining > 0) {
    portions.push({ lot: null, quantity: remaining });
  }

  return portions;
}

app.get("/admin/variants/:id/stock-movements", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const take = Math.min(100, Math.max(1, Number.parseInt(req.query.take || "50", 10) || 50));
  const variant = await prisma.productVariant.findUnique({
    where: { id: req.params.id },
    select: { id: true }
  });
  if (!variant) throw Object.assign(new Error("تنوع کالا پیدا نشد."), { status: 404 });

  const movements = await prisma.stockMovement.findMany({
    where: { variantId: variant.id },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, type: true, quantity: true, reason: true, createdAt: true }
  });
  res.json({ movements });
}));

app.post("/admin/variants/:id/stock-movements", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
    quantity: z.coerce.number().int().min(0),
    reason: z.string().trim().min(3).max(300)
  }).parse(req.body);
  if (body.type !== "ADJUSTMENT" && body.quantity < 1) {
    throw Object.assign(new Error("تعداد ورود و خروج باید حداقل یک باشد."), { status: 400 });
  }

  const result = await prisma.$transaction(async tx => {
    const variant = await tx.productVariant.findUnique({ where: { id: req.params.id }, select: { id: true, stockQuantity: true } });
    if (!variant) throw Object.assign(new Error("تنوع کالا پیدا نشد."), { status: 404 });

    let updated;
    if (body.type === "IN") {
      updated = await tx.productVariant.update({ where: { id: variant.id }, data: { stockQuantity: { increment: body.quantity } }, select: { stockQuantity: true } });
    } else if (body.type === "OUT") {
      await allocateRadinStockLots(tx, variant.id, body.quantity);
      // Conditional decrement prevents two simultaneous sales from overselling stock.
      const changed = await tx.productVariant.updateMany({
        where: { id: variant.id, stockQuantity: { gte: body.quantity } },
        data: { stockQuantity: { decrement: body.quantity } }
      });
      if (changed.count !== 1) throw Object.assign(new Error("موجودی کافی نیست."), { status: 409 });
      updated = await tx.productVariant.findUnique({ where: { id: variant.id }, select: { stockQuantity: true } });
    } else {
      // ADJUSTMENT.quantity is the absolute target stock.
      if (body.quantity < variant.stockQuantity) {
        await allocateRadinStockLots(
          tx, variant.id, variant.stockQuantity - body.quantity
        );
      }
      updated = await tx.productVariant.update({
        where: { id: variant.id },
        data: { stockQuantity: body.quantity },
        select: { stockQuantity: true }
      });
    }
    const movement = await tx.stockMovement.create({
      data: { variantId: variant.id, type: body.type, quantity: body.quantity, reason: body.reason }
    });
    return { previousStockQuantity: variant.stockQuantity, stockQuantity: updated.stockQuantity, movementId: movement.id };
  });
  res.status(201).json(result);
}));



// گزارش ارزش موجودی بر اساس مانده واقعی محموله‌های خرید

app.get("/admin/inventory-movement", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const dateRange = parseIsoDateRange(req.query.from, req.query.to);
  if (!dateRange) {
    return res.status(400).json({ error: "بازه تاریخ گزارش معتبر نیست." });
  }
  const { from, toExclusive } = dateRange;
  const range = {};
  if (from) range.gte = from;
  if (toExclusive) range.lt = toExclusive;
  const dated = from || toExclusive ? range : undefined;

  const [purchases, sales, supplierReturns, customerReturns] = await Promise.all([
    prisma.supplierInvoice.findMany({
      where: { status: "POSTED", ...(dated ? { postedAt: dated } : {}) },
      select: { postedAt: true, items: { select: { quantity: true, landedTotalCost: true, lineTotal: true } } }
    }),
    prisma.order.findMany({
      where: { status: "DELIVERED", ...(dated ? { deliveredAt: dated } : {}) },
      select: { deliveredAt: true, items: { select: { quantity: true, totalCostSnapshot: true, unitCostSnapshot: true } } }
    }),
    prisma.supplierReturn.findMany({
      where: { status: "POSTED", ...(dated ? { postedAt: dated } : {}) },
      select: { postedAt: true, items: { select: { quantity: true, returnedLandedCost: true, returnedCostEstimated: true, lineTotal: true } } }
    }),
    prisma.customerReturn.findMany({
      where: { status: "COMPLETED", ...(dated ? { completedAt: dated } : {}) },
      select: {
        completedAt: true,
        items: {
          select: {
            quantity: true, disposition: true,
            restockedCostSnapshot: true, restockedCostEstimated: true,
            orderItem: { select: { quantity: true, totalCostSnapshot: true, unitCostSnapshot: true } }
          }
        }
      }
    })
  ]);

  const bucket = () => ({ quantity: 0, exact: 0n, estimated: 0n, unknownQuantity: 0 });
  const add = (target, quantity, cost, kind) => {
    const qty = Number(quantity || 0);
    if (!Number.isSafeInteger(qty) || qty <= 0) return;
    target.quantity += qty;
    if (cost === null || cost === undefined) {
      target.unknownQuantity += qty;
    } else if (kind === "EXACT") {
      target.exact += BigInt(cost);
    } else {
      target.estimated += BigInt(cost);
    }
  };

  const result = {
    purchases: bucket(),
    sales: bucket(),
    supplierReturns: bucket(),
    customerReturnsRestocked: bucket()
  };

  for (const invoice of purchases) for (const item of invoice.items) {
    add(result.purchases, item.quantity,
      item.landedTotalCost ?? item.lineTotal,
      item.landedTotalCost !== null ? "EXACT" : "ESTIMATED");
  }

  for (const order of sales) for (const item of order.items) {
    const cost = item.totalCostSnapshot !== null
      ? item.totalCostSnapshot
      : item.unitCostSnapshot !== null
        ? BigInt(item.unitCostSnapshot) * BigInt(item.quantity)
        : null;
    add(result.sales, item.quantity, cost,
      item.totalCostSnapshot !== null ? "EXACT" : "ESTIMATED");
  }

  for (const row of supplierReturns) for (const item of row.items) {
    const cost = item.returnedLandedCost ?? item.lineTotal;
    const kind = item.returnedLandedCost !== null && !item.returnedCostEstimated
      ? "EXACT" : "ESTIMATED";
    add(result.supplierReturns, item.quantity, cost, kind);
  }

  for (const row of customerReturns) for (const item of row.items) {
    if (item.disposition !== "RESTOCK") continue;
    const source = item.orderItem;
    let cost = item.restockedCostSnapshot ?? null;
    let kind = item.restockedCostEstimated ? "ESTIMATED" : "EXACT";
    if (cost === null && source?.totalCostSnapshot !== null &&
        source?.totalCostSnapshot !== undefined && Number(source.quantity) > 0) {
      cost = (BigInt(source.totalCostSnapshot) * BigInt(item.quantity)) / BigInt(source.quantity);
      kind = "ESTIMATED";
    } else if (cost === null && source?.unitCostSnapshot !== null &&
        source?.unitCostSnapshot !== undefined) {
      cost = BigInt(source.unitCostSnapshot) * BigInt(item.quantity);
      kind = "ESTIMATED";
    }
    add(result.customerReturnsRestocked, item.quantity, cost, kind);
  }

  const exactNet =
    result.purchases.exact - result.sales.exact -
    result.supplierReturns.exact + result.customerReturnsRestocked.exact;
  const estimatedNet =
    result.purchases.estimated - result.sales.estimated -
    result.supplierReturns.estimated + result.customerReturnsRestocked.estimated;

  const serialize = value => ({
    quantity: value.quantity,
    exact: value.exact.toString(),
    estimated: value.estimated.toString(),
    known: (value.exact + value.estimated).toString(),
    unknownQuantity: value.unknownQuantity
  });

  res.json({
    from: req.query.from || null,
    to: req.query.to || null,
    purchases: serialize(result.purchases),
    sales: serialize(result.sales),
    supplierReturns: serialize(result.supplierReturns),
    customerReturnsRestocked: serialize(result.customerReturnsRestocked),
    net: {
      exact: exactNet.toString(),
      estimated: estimatedNet.toString(),
      known: (exactNet + estimatedNet).toString()
    }
  });
}));

app.get("/admin/inventory-value", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const [variants, allVariants, movementGroups] = await Promise.all([
    prisma.productVariant.findMany({
    where: { stockQuantity: { gt: 0 } },
    include: {
      product: { select: { name: true, brand: true } },
      supplierInvoiceItems: {
        where: {
          remainingQuantity: { gt: 0 },
          invoice: { status: "POSTED" }
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          quantity: true,
          remainingQuantity: true,
          unitCost: true,
          landedTotalCost: true,
          remainingLandedCost: true,
          invoice: {
            select: { invoiceNumber: true, invoiceDate: true }
          }
        }
      }
    },
    orderBy: { updatedAt: "desc" }
    }),
    prisma.productVariant.findMany({
      select: {
        id: true, stockQuantity: true, title: true, sku: true, barcode: true,
        product: { select: { name: true, brand: true } }
      }
    }),
    prisma.stockMovement.findMany({
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        variantId: true,
        type: true,
        quantity: true,
        createdAt: true
      }
    })
  ]);

  const movementReconciliation = calculateInventoryMovementReconciliation(
    allVariants.map(variant => ({ variantId: variant.id, stockQuantity: variant.stockQuantity })),
    movementGroups
  );
  const movementByVariant = new Map(
    movementReconciliation.rows.map(row => [row.variantId, row])
  );
  const allVariantsById = new Map(allVariants.map(variant => [variant.id, variant]));
  const movementDiscrepancies = movementReconciliation.rows
    .filter(row => row.unreconciledQuantity !== 0)
    .map(row => {
      const variant = allVariantsById.get(row.variantId);
      return {
        variantId: row.variantId,
        productName: variant?.product?.name || "کالای بدون نام",
        brand: variant?.product?.brand || "",
        variantTitle: variant?.title || "",
        sku: variant?.sku || "",
        barcode: variant?.barcode || "",
        stockQuantity: Number(variant?.stockQuantity || 0),
        movementNetQuantity: row.movementNetQuantity,
        unreconciledQuantity: row.unreconciledQuantity
      };
    });

  let exactValue = 0n;
  let estimatedValue = 0n;
  let exactQuantity = 0;
  let estimatedQuantity = 0;
  let unknownQuantity = 0;
  let mismatchCount = 0;
  const rows = [];

  for (const variant of variants) {
    const stock = Number(variant.stockQuantity);
    const movementStatus = movementByVariant.get(variant.id);
    let lotQuantity = 0;
    let exact = 0n;
    let estimated = 0n;
    let exactQty = 0;
    let estimatedQty = 0;
    const lots = [];

    for (const lot of variant.supplierInvoiceItems) {
      const qty = Number(lot.remainingQuantity || 0);
      if (!Number.isSafeInteger(qty) || qty <= 0) continue;
      lotQuantity += qty;

      let cost;
      let kind;
      if (lot.remainingLandedCost !== null) {
        cost = BigInt(lot.remainingLandedCost);
        exact += cost;
        exactQty += qty;
        kind = "EXACT";
      } else {
        const baseCost = lot.landedTotalCost != null
          ? BigInt(lot.landedTotalCost)
          : BigInt(lot.unitCost) * BigInt(lot.quantity);
        cost = lot.quantity > 0
          ? (baseCost * BigInt(qty)) / BigInt(lot.quantity)
          : 0n;
        estimated += cost;
        estimatedQty += qty;
        kind = "ESTIMATED";
      }

      lots.push({
        quantity: qty,
        cost: cost.toString(),
        kind,
        invoiceNumber: lot.invoice?.invoiceNumber || "—",
        invoiceDate: lot.invoice?.invoiceDate || null
      });
    }

    const untracked = Math.max(0, stock - lotQuantity);
    let unknown = 0;

    if (untracked > 0) {
      const purchasePrice = BigInt(variant.purchasePrice || 0);
      if (purchasePrice > 0n) {
        const cost = purchasePrice * BigInt(untracked);
        estimated += cost;
        estimatedQty += untracked;
        lots.push({
          quantity: untracked,
          cost: cost.toString(),
          kind: "ESTIMATED",
          invoiceNumber: "قیمت ثبت‌شده کالا",
          invoiceDate: null
        });
      } else {
        unknown = untracked;
        unknownQuantity += unknown;
      }
    }

    const mismatch = lotQuantity > stock;
    if (mismatch) {
      mismatchCount++;
      unknown = stock;
      unknownQuantity += stock;
      exact = 0n;
      estimated = 0n;
      exactQty = 0;
      estimatedQty = 0;
      lots.length = 0;
    } else {
      exactQuantity += exactQty;
      estimatedQuantity += estimatedQty;
    }

    exactValue += exact;
    estimatedValue += estimated;

    rows.push({
      variantId: variant.id,
      productName: variant.product?.name || "کالای بدون نام",
      brand: variant.product?.brand || "",
      variantTitle: variant.title,
      sku: variant.sku,
      barcode: variant.barcode,
      stockQuantity: stock,
      movementNetQuantity: movementStatus?.movementNetQuantity ?? 0,
      unreconciledQuantity: movementStatus?.unreconciledQuantity ?? stock,
      trackedLotQuantity: lotQuantity,
      exactValue: exact.toString(),
      estimatedValue: estimated.toString(),
      unknownQuantity: unknown,
      mismatch,
      lots
    });
  }

  res.json({
    summary: {
      exactValue: exactValue.toString(),
      estimatedValue: estimatedValue.toString(),
      knownValue: (exactValue + estimatedValue).toString(),
      exactQuantity,
      estimatedQuantity,
      unknownQuantity,
      mismatchCount,
      movementUnreconciledQuantity: movementReconciliation.summary.unreconciledQuantity,
      movementExcessQuantity: movementReconciliation.summary.excessQuantity,
      movementMismatchVariantCount: movementReconciliation.rows.filter(row => row.unreconciledQuantity !== 0).length,
      productCount: rows.length
    },
    movementDiscrepancies,
    rows
  });
}));

app.get("/admin/inventory-counts", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const counts = await prisma.inventoryCount.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      items: {
        include: {
          variant: {
            select: {
              title: true, sku: true, barcode: true, serialTrackingEnabled: true,
              product: { select: { name: true } }
            }
          }
        }
      }
    }
  });
  res.json({ counts });
}));

app.post("/admin/inventory-counts", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    note: z.string().trim().max(500).optional().nullable()
  }).parse(req.body || {});

  const count = await prisma.$transaction(async tx => {
    const active = await tx.inventoryCount.findFirst({
      where: { status: { in: ["DRAFT", "IN_PROGRESS"] } },
      select: { id: true }
    });
    if (active) throw Object.assign(new Error("یک دوره انبارگردانی باز وجود دارد؛ ابتدا آن را تکمیل یا لغو کنید."), { status: 409 });

    const variants = await tx.productVariant.findMany({
      where: {
        OR: [
          { isActive: true, product: { isActive: true } },
          { stockQuantity: { gt: 0 } },
          { movements: { some: {} } }
        ]
      },
      select: { id: true, stockQuantity: true }
    });
    if (!variants.length) throw Object.assign(new Error("کالای فعالی برای انبارگردانی وجود ندارد."), { status: 400 });

    const created = await tx.inventoryCount.create({
      data: {
        countNumber: `ANB-${Date.now()}`,
        status: "DRAFT",
        note: body.note || null,
        createdById: req.user.id
      }
    });
    await tx.inventoryCountItem.createMany({
      data: variants.map(v => ({
        countId: created.id,
        variantId: v.id,
        snapshotQuantity: v.stockQuantity
      }))
    });
    return tx.inventoryCount.findUnique({
      where: { id: created.id },
      include: { items: true }
    });
  });
  res.status(201).json({ count });
}));

app.post("/admin/inventory-counts/:id/items/:itemId/devices-snapshot", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const result = await prisma.$transaction(async tx => {
    const count = await tx.inventoryCount.findUnique({
      where: { id: req.params.id },
      select: { id: true, status: true }
    });
    if (!count || !["DRAFT", "IN_PROGRESS"].includes(count.status)) {
      throw Object.assign(new Error("دوره انبارگردانی باز نیست."), { status: 409 });
    }

    const item = await tx.inventoryCountItem.findFirst({
      where: { id: req.params.itemId, countId: count.id },
      include: { variant: { select: { stockQuantity: true, serialTrackingEnabled: true } } }
    });
    if (!item) throw Object.assign(new Error("ردیف شمارش پیدا نشد."), { status: 404 });
    if (!item.variant.serialTrackingEnabled) {
      throw Object.assign(new Error("این کالا ردیابی دستگاه ندارد."), { status: 400 });
    }

    const units = await tx.inventoryUnit.findMany({
      where: { variantId: item.variantId, status: "IN_STOCK" },
      select: { id: true, radinUnitCode: true, serialNumber: true, imei1: true, imei2: true }
    });
    if (units.length !== item.variant.stockQuantity) {
      throw Object.assign(new Error("تعداد دستگاه‌های ثبت‌شده با موجودی سیستمی برابر نیست؛ ابتدا مغایرت سوابق گوشی‌ها باید بررسی شود."), { status: 409 });
    }

    return tx.inventoryCountItem.update({
      where: { id: item.id },
      data: {
        deviceSnapshot: units,
        foundDeviceIds: [],
        systemQuantityAtCount: item.variant.stockQuantity,
        countedQuantity: null,
        difference: null,
        countedAt: null
      }
    });
  });
  res.json({ item: result });
}));

app.post("/admin/inventory-counts/:id/items/:itemId", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    countedQuantity: z.coerce.number().int().min(0).max(2000000000),
    foundDeviceIds: z.array(z.string().min(1).max(128)).max(200000).optional()
  }).parse(req.body);

  const result = await prisma.$transaction(async tx => {
    const count = await tx.inventoryCount.findUnique({
      where: { id: req.params.id },
      select: { id: true, status: true }
    });
    if (!count) throw Object.assign(new Error("دوره انبارگردانی پیدا نشد."), { status: 404 });
    if (!["DRAFT", "IN_PROGRESS"].includes(count.status)) {
      throw Object.assign(new Error("این دوره قابل ویرایش نیست."), { status: 409 });
    }

    const item = await tx.inventoryCountItem.findFirst({
      where: { id: req.params.itemId, countId: count.id },
      include: { variant: { select: { stockQuantity: true, serialTrackingEnabled: true } } }
    });
    if (!item) throw Object.assign(new Error("ردیف کالا در این دوره پیدا نشد."), { status: 404 });

    let baseline = item.variant.stockQuantity;
    let foundIds = undefined;
    if (item.variant.serialTrackingEnabled) {
      const snapshot = Array.isArray(item.deviceSnapshot) ? item.deviceSnapshot : [];
      if (!item.deviceSnapshot) {
        throw Object.assign(new Error("ابتدا فهرست دستگاه‌های گوشی را آماده کنید."), { status: 409 });
      }
      foundIds = body.foundDeviceIds || [];
      const allowed = new Set(snapshot.map(x => x.id));
      if (new Set(foundIds).size !== foundIds.length || foundIds.some(id => !allowed.has(id))) {
        throw Object.assign(new Error("فهرست دستگاه‌های انتخاب‌شده معتبر نیست."), { status: 400 });
      }
      baseline = item.systemQuantityAtCount;
    }
    const updated = await tx.inventoryCountItem.update({
      where: { id: item.id },
      data: {
        countedQuantity: body.countedQuantity,
        systemQuantityAtCount: baseline,
        difference: body.countedQuantity - baseline,
        ...(foundIds !== undefined ? { foundDeviceIds: foundIds } : {}),
        countedAt: new Date()
      }
    });
    await tx.inventoryCount.update({
      where: { id: count.id },
      data: { status: "IN_PROGRESS" }
    });
    return updated;
  });
  res.json({ item: result });
}));

app.post("/admin/inventory-counts/:id/finalize", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const result = await prisma.$transaction(async tx => {
    const count = await tx.inventoryCount.findUnique({
      where: { id: req.params.id },
      include: { items: true }
    });
    if (!count) throw Object.assign(new Error("دوره انبارگردانی پیدا نشد."), { status: 404 });
    if (count.status !== "IN_PROGRESS") {
      throw Object.assign(new Error("دوره باید در حال شمارش باشد تا تأیید شود."), { status: 409 });
    }
    if (!count.items.length || count.items.some(item => item.countedQuantity === null)) {
      throw Object.assign(new Error("ابتدا باید شمارش تمام کالاها ثبت شود."), { status: 400 });
    }

    const locked = await tx.inventoryCount.updateMany({
      where: { id: count.id, status: "IN_PROGRESS" },
      data: { status: "COMPLETED", completedAt: new Date() }
    });
    if (locked.count !== 1) {
      throw Object.assign(new Error("این دوره قبلاً تغییر کرده است؛ صفحه را تازه‌سازی کنید."), { status: 409 });
    }

    for (const item of count.items) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
        select: { id: true, stockQuantity: true, reservedQuantity: true, serialTrackingEnabled: true }
      });
      if (!variant) throw Object.assign(new Error("یکی از کالاهای دوره دیگر موجود نیست."), { status: 409 });

      if (variant.serialTrackingEnabled) {
        const snapshot = Array.isArray(item.deviceSnapshot) ? item.deviceSnapshot : [];
        const found = Array.isArray(item.foundDeviceIds) ? item.foundDeviceIds : [];
        if (!item.deviceSnapshot || found.length !== item.countedQuantity) {
          throw Object.assign(new Error("تعداد گوشی‌ها با دستگاه‌های پیدا‌شده تطبیق ندارد؛ ابتدا شمارش و شناسه‌ها را اصلاح کنید."), { status: 409 });
        }
        const foundSet = new Set(found);
        const missingIds = snapshot.filter(x => !foundSet.has(x.id)).map(x => x.id);
        if (missingIds.length) {
          const missingUnits = await tx.inventoryUnit.findMany({
            where: { id: { in: missingIds }, status: "IN_STOCK" },
            select: { id: true }
          });
          if (missingUnits.length) {
            const ids = missingUnits.map(x => x.id);
            const changed = await tx.inventoryUnit.updateMany({
              where: { id: { in: ids }, status: "IN_STOCK" },
              data: { status: "QUARANTINED" }
            });
            if (changed.count !== ids.length) {
              throw Object.assign(new Error("وضعیت یکی از گوشی‌ها هم‌زمان تغییر کرده؛ دوباره بررسی کنید."), { status: 409 });
            }
            await tx.inventoryUnitHistory.createMany({
              data: ids.map(inventoryUnitId => ({
                inventoryUnitId,
                action: "QUARANTINED",
                fromStatus: "IN_STOCK",
                toStatus: "QUARANTINED",
                actorType: "STAFF",
                actorId: req.user.id,
                details: { reason: "INVENTORY_COUNT_MISSING", countId: count.id }
              }))
            });
          }
        }
      }

      if (item.systemQuantityAtCount === null || item.systemQuantityAtCount === undefined) {
        throw Object.assign(new Error("موجودی مبنای زمان شمارش ثبت نشده است؛ شمارش را دوباره ذخیره کنید."), { status: 409 });
      }
      const difference = item.countedQuantity - item.systemQuantityAtCount;
      const target = variant.stockQuantity + difference;
      if (target < variant.reservedQuantity || target < 0) {
        throw Object.assign(new Error("تعدیل یکی از کالاها با موجودی رزروشده سازگار نیست؛ دوره تأیید نشد."), { status: 409 });
      }

      if (difference !== 0) {
        const stockLock = await tx.productVariant.updateMany({
          where: {
            id: variant.id,
            stockQuantity: variant.stockQuantity,
            reservedQuantity: variant.reservedQuantity
          },
          data: { stockQuantity: target }
        });
        if (stockLock.count !== 1) {
          throw Object.assign(new Error("موجودی کالا هم‌زمان تغییر کرده است؛ دوره را دوباره بررسی کنید."), { status: 409 });
        }
        await tx.stockMovement.create({
          data: {
            variantId: variant.id,
            type: "ADJUSTMENT",
            quantity: target,
            reason: `انبارگردانی ${count.countNumber}؛ اختلاف شمارش ${difference}`
          }
        });
      }
      await tx.inventoryCountItem.update({
        where: { id: item.id },
        data: { appliedStockQuantity: target, difference }
      });
    }
    return { countNumber: count.countNumber, itemCount: count.items.length };
  });
  res.json({ success: true, ...result });
}));

app.post("/admin/inventory-counts/:id/cancel", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const changed = await prisma.inventoryCount.updateMany({
    where: { id: req.params.id, status: { in: ["DRAFT", "IN_PROGRESS"] } },
    data: { status: "CANCELLED" }
  });
  if (changed.count !== 1) {
    throw Object.assign(new Error("دوره پیدا نشد یا قبلاً بسته شده است."), { status: 409 });
  }
  res.json({ success: true });
}));

app.post("/admin/categories", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(2).max(100),
    parentId: z.string().nullable().optional()
  }).parse(req.body);

  if (body.parentId) {
    const parent = await prisma.category.findUnique({
      where: { id: body.parentId }
    });

    if (!parent || !parent.isActive) {
      return res.status(400).json({ message: "دسته اصلی معتبر نیست." });
    }

  }

  const lastSibling = await prisma.category.findFirst({
    where: { parentId: body.parentId || null },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true }
  });
  const category = await prisma.category.create({
    data: {
      name: body.name,
      parentId: body.parentId || null,
      sortOrder: (lastSibling?.sortOrder ?? -1) + 1
    }
  });

  res.status(201).json(category);
}));


app.get("/admin/categories", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (_req, res) => {
  const categories = await prisma.category.findMany({
    select: {
      id: true,
      name: true,
      parentId: true,
      isActive: true,
      sortOrder: true
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }]
  });
  res.json(categories);
}));

app.post("/admin/categories/reorder", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({ categoryId: z.string().min(1), direction: z.enum(["UP", "DOWN"]) }).strict().parse(req.body);
  const result = await prisma.$transaction(async tx => {
    const current = await tx.category.findUnique({ where: { id: body.categoryId }, select: { id: true, parentId: true } });
    if (!current) throw Object.assign(new Error("دسته‌بندی پیدا نشد."), { status: 404 });
    const siblings = await tx.category.findMany({
      where: { parentId: current.parentId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
      select: { id: true }
    });
    const from = siblings.findIndex(item => item.id === current.id);
    const to = from + (body.direction === "UP" ? -1 : 1);
    if (from < 0 || to < 0 || to >= siblings.length) return { moved: false };
    [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
    await Promise.all(siblings.map((item, index) => tx.category.update({ where: { id: item.id }, data: { sortOrder: index } })));
    return { moved: true };
  });
  res.json({ success: true, ...result });
}));

app.patch("/admin/categories/:id", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    parentId: z.string().nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).optional()
  }).strict().parse(req.body);

  if (Object.keys(body).length === 0) {
    return res.status(400).json({ message: "هیچ تغییری ارسال نشده است." });
  }

  const current = await prisma.category.findUnique({
    where: { id: req.params.id }
  });

  if (!current) {
    return res.status(404).json({ message: "دسته‌بندی پیدا نشد." });
  }

  if (body.parentId !== undefined && body.parentId !== null) {
    const all = await prisma.category.findMany({
      select: { id: true, parentId: true, isActive: true }
    });

    const parent = all.find(c => c.id === body.parentId);
    if (!parent || !parent.isActive) {
      return res.status(400).json({ message: "دسته مادر معتبر یا فعال نیست." });
    }

    const descendants = new Set();
    let frontier = [current.id];

    while (frontier.length) {
      const next = all
        .filter(c => frontier.includes(c.parentId))
        .map(c => c.id)
        .filter(id => !descendants.has(id));

      next.forEach(id => descendants.add(id));
      frontier = next;
    }

    if (body.parentId === current.id || descendants.has(body.parentId)) {
      return res.status(400).json({ message: "انتقال به خود دسته یا زیرمجموعه آن مجاز نیست." });
    }
  }

  if (body.isActive === false && current.isActive) {
    const allCategories = await prisma.category.findMany({
      select: { id: true, parentId: true, isActive: true }
    });

    const checked = new Set([current.id]);
    let frontier = [current.id];
    let hasActiveDescendant = false;

    while (frontier.length) {
      const children = allCategories.filter(
        c => frontier.includes(c.parentId) && !checked.has(c.id)
      );

      for (const child of children) {
        checked.add(child.id);
        if (child.isActive) hasActiveDescendant = true;
      }

      frontier = children.map(c => c.id);
    }

    if (hasActiveDescendant) {
      return res.status(400).json({ message: "ابتدا زیرمجموعه‌های فعال را جابه‌جا یا غیرفعال کنید." });
    }
  }

  const data = { ...body };
  if (body.parentId !== undefined && body.parentId !== current.parentId && body.sortOrder === undefined) {
    const lastSibling = await prisma.category.findFirst({
      where: { parentId: body.parentId ?? null, id: { not: current.id } },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true }
    });
    data.sortOrder = (lastSibling?.sortOrder ?? -1) + 1;
  }
  const updated = await prisma.category.update({
    where: { id: current.id },
    data
  });

  res.json(updated);
}));

app.get("/public/categories", asyncRoute(async (_req, res) => {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      parentId: true,
      sortOrder: true
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }]
  });

  res.json(categories);
}));

app.post("/public/wholesale-applications", wholesaleApplicationLimiter, requireCustomerAuth, asyncRoute(async (req, res) => {
  const body = z.object({
    mobile: z.string().trim().regex(/^09[0-9]{9}$/).optional(),
    fullName: z.string().trim().min(2).max(120).optional(),
    type: z.enum(["CASH", "CREDIT"]).default("CASH"),
    businessName: z.string().trim().min(2).max(160),
    city: z.string().trim().min(2).max(100),
    address: z.string().trim().max(1000).optional().nullable()
  }).strict().parse(req.body);

  const result = await prisma.$transaction(async (tx) => {
      // Serialize applications for the same customer and application type.
      await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtext(${req.customer.id}), hashtext(${body.type}))) AS lock`;

      const existing = await tx.wholesaleApplication.findFirst({
        where: {
          OR: [
            { customerId: req.customer.id },
            { customerId: null, mobile: req.customer.mobile }
          ],
          type: body.type,
          status: { in: ["PENDING", "APPROVED"] }
        },
        select: { id: true }
      });

      if (existing) return { duplicate: true };

      const now = new Date();
      const application = await tx.wholesaleApplication.create({
        data: {
          mobile: req.customer.mobile,
          fullName: req.customer.fullName,
          customerId: req.customer.id,
          type: body.type,
          creditCheckStatus: body.type === "CREDIT" ? "PENDING" : "NOT_REQUIRED",
          businessName: body.businessName,
          city: body.city,
          address: body.address || null,
          nextReminderAt: new Date(now.getTime() + 15 * 60 * 1000)
        },
        select: {
          id: true,
          mobile: true,
          fullName: true,
          type: true,
          businessName: true,
          city: true,
          status: true,
          creditCheckStatus: true,
          creditCheckedAt: true,
          creditCheckNote: true,
          createdAt: true
        }
      });

      return { duplicate: false, application };
    });

    if (result.duplicate) {
      return res.status(409).json({
        message: "برای این نوع همکاری قبلاً درخواست ثبت شده یا تأیید شده است."
      });
    }

    const application = result.application;

    const notificationSent = await notifyAdminAboutPartnership(application);

  if (notificationSent) {
    try {
      await prisma.wholesaleApplication.updateMany({
        where: {
          id: application.id,
          status: "PENDING"
        },
        data: {
          lastReminderSentAt: new Date(),
          nextReminderAt: new Date(Date.now() + 6 * 60 * 60 * 1000)
        }
      });
    } catch (error) {
      console.error("خطای ثبت زمان پیامک درخواست همکاری:", error);
    }
  }

  return res.status(201).json({
    message: "درخواست همکاری شما ثبت شد و پس از بررسی مدیریت اطلاع‌رسانی می‌شود.",
    application
  });
}));


// Customer checkout: prices are always read from the database, never trusted from the browser.
// Orders are created unpaid and pending store review; no payment is claimed or collected here.
app.post("/public/orders", orderLimiter, requireCustomerAuth, asyncRoute(async (req, res) => {
  const body = orderSchema.parse(req.body);
  const idempotencyKey = req.get("Idempotency-Key");

  if (typeof idempotencyKey !== "string" ||
      !/^[a-zA-Z0-9-]{20,80}$/.test(idempotencyKey)) {
    return res.status(400).json({
      message: "شناسه ثبت سفارش معتبر نیست؛ صفحه را تازه‌سازی کنید."
    });
  }

  const previousOrder = await prisma.order.findUnique({
    where: {
      customerId_idempotencyKey: {
        customerId: req.customer.id,
        idempotencyKey
      }
    }
  });

  if (previousOrder) {
    return res.status(200).json({
      orderNumber: previousOrder.orderNumber,
      status: previousOrder.status,
      paymentStatus: previousOrder.paymentStatus,
      pricingType: previousOrder.pricingType,
      creditStatus: previousOrder.creditStatus,
      totalAmount: previousOrder.totalAmount.toString(),
      loyaltyDiscountBps: previousOrder.loyaltyDiscountBps,
      loyaltyDiscountAmount: String(previousOrder.loyaltyDiscountAmount || 0n),
      loyaltyPurchaseCount: previousOrder.loyaltyPurchaseCount,
        storeCreditApplied:String(previousOrder.storeCreditApplied||0n),
      referralCreditApplied:String(previousOrder.referralCreditApplied||0n),
      downPaymentAmount: previousOrder.downPaymentAmount.toString(),
      chequeAmount: previousOrder.chequeAmount.toString(),
      isWholesaleOrder: previousOrder.isWholesaleOrder,
      shippingBenefit: previousOrder.shippingBenefit,
      shippingPaymentType: previousOrder.shippingPaymentType,
      shippingMethod: previousOrder.shippingMethod,
      shippingTrackingCode: previousOrder.shippingTrackingCode,
      message: "این سفارش قبلاً ثبت شده است."
    });
  }

  const quantities = new Map();
  for (const item of body.items) {
    quantities.set(
      item.variantId,
      (quantities.get(item.variantId) || 0) + item.quantity
    );
  }
  const customBasketVariantIds = new Set();
  for (const item of body.customBasketItems) {
    if (quantities.has(item.variantId)) {
      throw Object.assign(new Error("یک کالا را هم‌زمان به‌صورت عادی و در سبد انتخابی ثبت نکنید."), { status: 400 });
    }
    customBasketVariantIds.add(item.variantId);
    quantities.set(item.variantId, item.quantity);
  }

  if ([...quantities.values()].some(q => q > 50)) {
    return res.status(400).json({
      message: "تعداد یک تنوع کالا بیش از حد مجاز است."
    });
  }

  let order;

  try {
    order = await prisma.$transaction(async tx => {
      const [cashPermission, creditPermission, customer] = await Promise.all([
        tx.wholesaleApplication.findFirst({
          where: {
            customerId: req.customer.id,
            type: "CASH",
            status: "APPROVED"
          },
          select: { id: true }
        }),
        tx.wholesaleApplication.findFirst({
          where: {
            customerId: req.customer.id,
            type: "CREDIT",
            status: "APPROVED",
            creditCheckStatus: "VERIFIED"
          },
          select: { id: true }
        }),
        tx.customer.findUnique({
          where: { id: req.customer.id },
          select: { retailCreditStatus: true }
        })
      ]);

      if (!customer) {
        throw Object.assign(new Error("حساب مشتری پیدا نشد."), { status: 404 });
      }

      let pricingType = body.pricingType;

      if (!pricingType) {
        if (body.paymentMethod === "CHEQUE") {
          pricingType = creditPermission
            ? "WHOLESALE_CHEQUE"
            : "RETAIL_CREDIT";
        } else {
          pricingType = cashPermission
            ? "WHOLESALE_CASH"
            : "RETAIL";
        }
      }

      const isWholesaleOrder =
        pricingType === "WHOLESALE_CASH" ||
        pricingType === "WHOLESALE_CHEQUE";

      if (pricingType === "WHOLESALE_CASH" && !cashPermission) {
        throw Object.assign(
          new Error("مجوز خرید عمده نقدی برای حساب شما فعال نیست."),
          { status: 403 }
        );
      }

      if (pricingType === "WHOLESALE_CHEQUE" && !creditPermission) {
        throw Object.assign(
          new Error("مجوز خرید عمده چکی و اعتبارسنجی موفق برای حساب شما ثبت نشده است."),
          { status: 403 }
        );
      }

      if (pricingType === "RETAIL_CREDIT" &&
          customer.retailCreditStatus !== "APPROVED") {
        throw Object.assign(
          new Error("اعتبار خرید چکی خرده‌فروشی برای حساب شما فعال نیست."),
          { status: 403 }
        );
      }

      if (pricingType === "WHOLESALE_CHEQUE" &&
          ![1, 2, 3].includes(body.chequeMonths)) {
        throw Object.assign(
          new Error("سررسید خرید عمده چکی باید یک، دو یا سه ماه باشد."),
          { status: 400 }
        );
      }

      let paymentMethod =
        pricingType === "RETAIL_CREDIT" ||
        pricingType === "WHOLESALE_CHEQUE"
          ? "CHEQUE"
          : "STANDARD";

      if (body.paymentMethod && body.paymentMethod !== paymentMethod) {
        throw Object.assign(
          new Error("روش پرداخت با مجوز و نوع خرید انتخاب‌شده همخوانی ندارد."),
          { status: 400 }
        );
      }

      const comboEntries = await addComboBasketSelections(tx, body.comboBaskets, quantities);
      if ([...quantities.values()].some(q => q > 50)) throw Object.assign(new Error("تعداد یک تنوع کالا بیش از حد مجاز است."), { status: 400 });
      const ids = [...quantities.keys()].sort();
      const variants = await tx.productVariant.findMany({
        where: {
          id: { in: ids },
          isActive: true,
          product: { isActive: true }
        },
        include: { product: { select: { name: true } } }
      });

      if (variants.length !== ids.length) {
        throw Object.assign(
          new Error("یکی از کالاهای انتخاب‌شده دیگر فعال نیست."),
          { status: 409 }
        );
      }

      const settings = await getPricingSettings(tx);
      if (customBasketVariantIds.size && settings.customBasketEnabled === false) {
        throw Object.assign(new Error("سبد انتخابی مشتری در حال حاضر غیرفعال است."), { status: 409 });
      }
      if (customBasketVariantIds.size && customBasketVariantIds.size < 5) {
        throw Object.assign(new Error("برای ساخت سبد انتخابی حداقل ۵ تنوع کالای متفاوت لازم است."), { status: 400 });
      }
      const customBasketProfitShareBps = customBasketVariantIds.size
        ? Number(settings.customBasketProfitShareBps ?? 1750)
        : 0;
      const byId = new Map(variants.map(v => [v.id, v]));
      const loyaltyPurchaseCount = await tx.order.count({
        where: {
          customerId: req.customer.id,
          status: "DELIVERED",
          isWholesaleOrder,
          customerReturns: { none: { status: "COMPLETED" } }
        }
      });
      const loyalty = loyaltyBenefits(loyaltyPurchaseCount, isWholesaleOrder);
      const loyaltyDiscountBps = loyalty.discountBps;
      let loyaltyDiscountAmount = 0n;
      const comboLinePricing = buildComboLinePricing(comboEntries, byId, settings, pricingType, body.chequeMonths, loyaltyDiscountBps);

      let total = 0n;
      const lines = [];

      for (const [variantId, quantity] of quantities) {
        const v = byId.get(variantId);

        if (v.stockQuantity < quantity) {
          throw Object.assign(
            new Error(`موجودی «${v.product.name} - ${v.title}» کافی نیست.`),
            { status: 409 }
          );
        }

        const calculatedPrices = calculateVariantPrices(v, settings);
        const priceType = pricingType === "RETAIL_CREDIT"
          ? "RETAIL"
          : pricingType;

        const baseUnitPrice = resolveUnitPrice(
            calculatedPrices,
            priceType,
            quantity,
            pricingType === "WHOLESALE_CHEQUE" ? body.chequeMonths : null
          );
          const isCustomBasketItem = customBasketVariantIds.has(variantId);
        const unitPrice = isCustomBasketItem
          ? baseUnitPrice
          : applyLoyaltyDiscount(baseUnitPrice, loyaltyDiscountBps);
        if (!isCustomBasketItem) {
          loyaltyDiscountAmount += (baseUnitPrice - unitPrice) * BigInt(quantity);
        }

        if (typeof unitPrice !== "bigint" || unitPrice <= 0n) {
          throw Object.assign(
            new Error(`قیمت معتبر «${v.product.name} - ${v.title}» ثبت نشده است.`),
            { status: 409 }
          );
        }

        const comboMeta = comboLinePricing.get(variantId);
        const finalUnitPrice = comboMeta ? comboMeta.unitPrice : unitPrice;
        let customBasketDiscountAmount = 0n;
        let lineTotal = comboMeta ? comboMeta.lineTotal : finalUnitPrice * BigInt(quantity);
        if (isCustomBasketItem) {
          const lots = await tx.supplierInvoiceItem.findMany({
            where: { variantId, remainingQuantity: { gt: 0 }, invoice: { status: "POSTED" } },
            orderBy: [{ invoice: { postedAt: "asc" } }, { createdAt: "asc" }]
          });
          const totalCost = estimateCustomBasketFifoCost(lots, quantity, v.purchasePrice);
          const calculation = calculateCustomBasketProfitDiscount({
            unitPrice: baseUnitPrice, quantity, totalCost: totalCost ?? (baseUnitPrice * BigInt(quantity)),
            profitShareBps: customBasketProfitShareBps
          });
          customBasketDiscountAmount = totalCost == null ? 0n : calculation.discountAmount;
          lineTotal = calculation.salesTotal - customBasketDiscountAmount;
        }
        total += lineTotal;

        lines.push({
          variantId,
          productTitle: v.product.name,
          variantTitle: v.title,
          warrantyEnabled: Boolean(v.warrantyEnabled),
          warrantyMonths: v.warrantyEnabled ? (v.warrantyMonths ?? null) : null,
          warrantyTerms: v.warrantyEnabled ? (v.warrantyTerms ?? null) : null,
          warrantyStartAt: null,
          warrantyEndAt: null,
          unitPrice: finalUnitPrice,
          quantity,
          lineTotal,
          isCustomBasketItem,
          customBasketDiscountAmount,
          customBasketProfitShareBps: isCustomBasketItem ? customBasketProfitShareBps : 0,
          customBasketFallbackUnitCost: isCustomBasketItem && BigInt(v.purchasePrice || 0) > 0n ? BigInt(v.purchasePrice) : null,
          legacyFallbackUnitCost: !isCustomBasketItem && BigInt(v.purchasePrice || 0) > 0n ? BigInt(v.purchasePrice) : null,
          comboBasketId: comboMeta?.comboBasketId || null,
          comboBasketTitle: comboMeta?.comboBasketTitle || null,
          serialTrackingEnabled: Boolean(v.serialTrackingEnabled)
        });
      }

      if (body.useStoreCredit || body.useReferralCredit) await lockCustomerStoreCredit(tx, req.customer.id);
      const creditRows = body.useStoreCredit ? await tx.customerCreditEntry.findMany({
        where:{customerId:req.customer.id},select:{entryType:true,amount:true}
      }) : [];
      const {storeCreditApplied}=calculateStoreCreditApplication({
        entries:creditRows,orderTotal:total,useStoreCredit:body.useStoreCredit
      });
      const referralData = body.useReferralCredit ? await Promise.all([
        tx.clubReferralCreditEntry.findMany({where:{customerId:req.customer.id},select:{type:true,amount:true}}),
        tx.clubReferralCreditUsage.findMany({where:{customerId:req.customer.id},select:{reservedAmount:true,spentAmount:true,returnedAmount:true,status:true}})
      ]) : [[],[]];
      const referralBalance = calculateReferralCreditBalance({entries:referralData[0],usages:referralData[1]});
      const referralCreditApplied = calculateReferralCreditReservation(
        referralBalance.available, total - storeCreditApplied, body.useReferralCredit
      );
      const payableTotal = total - storeCreditApplied - referralCreditApplied;
      if(payableTotal===0n) paymentMethod="STANDARD";
    const downPaymentAmount=pricingType==="RETAIL_CREDIT"&&payableTotal>0n?(payableTotal*33n+50n)/100n:0n;
    const chequeAmount=paymentMethod==="CHEQUE"?payableTotal-downPaymentAmount:0n;

      let chequeDueDate = null;
      if (pricingType === "WHOLESALE_CHEQUE") {
        chequeDueDate = new Date();
        chequeDueDate.setMonth(
          chequeDueDate.getMonth() + body.chequeMonths
        );
      }

      const creditStatus=payableTotal===0n?"NOT_REQUIRED":pricingType==="RETAIL_CREDIT"?"PENDING_REVIEW":pricingType==="WHOLESALE_CHEQUE"?"APPROVED":"NOT_REQUIRED";

      // Carrier charges are collected directly by the carrier from the recipient; Radin never charges or books them.

      const deliveryAddress = body.addressId
        ? await tx.customerAddress.findFirst({
            where: {
              id: body.addressId,
              customerId: req.customer.id
            }
          })
        : null;

      if (body.addressId && !deliveryAddress) {
        throw Object.assign(
          new Error("نشانی انتخاب‌شده متعلق به حساب شما نیست یا حذف شده است."),
          { status: 404 }
        );
      }

      const orderNumber =
        `RD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;


      const orderItemCreates = [];

      for (const line of lines) {
        const { serialTrackingEnabled, customBasketFallbackUnitCost, legacyFallbackUnitCost, ...orderLine } = line;
        let portions = [];

        if (serialTrackingEnabled) {
          let remaining = line.quantity;
          const lots = await tx.supplierInvoiceItem.findMany({
            where: {
              variantId: line.variantId,
              remainingQuantity: { gt: 0 },
              invoice: { status: "POSTED" }
            },
            orderBy: [
              { invoice: { postedAt: "asc" } },
              { createdAt: "asc" }
            ]
          });

          for (const lot of lots) {
            if (remaining <= 0) break;

            const units = await tx.inventoryUnit.findMany({
              where: {
                supplierInvoiceItemId: lot.id,
                variantId: line.variantId,
                status: "IN_STOCK"
              },
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
              take: remaining,
              select: { id: true }
            });

            const qty = Math.min(
              remaining,
              lot.remainingQuantity || 0,
              units.length
            );
            if (!qty) continue;

            const selected = units.slice(0, qty);
            const ids = selected.map(unit => unit.id);

            const lotCost = await consumeRadinLotCost(tx, lot, qty);

            const reserved = await tx.inventoryUnit.updateMany({
              where: { id: { in: ids }, status: "IN_STOCK" },
              data: { status: "RESERVED" }
            });
            if (reserved.count !== qty) {
              throw Object.assign(
                new Error("رزرو دستگاه‌ها هم‌زمان تغییر کرده است؛ سفارش ثبت نشد."),
                { status: 409 }
              );
            }

            await tx.inventoryUnitHistory.createMany({
              data: ids.map(inventoryUnitId => ({
                inventoryUnitId,
                action: "RESERVED",
                fromStatus: "IN_STOCK",
                toStatus: "RESERVED",
                actorType: "CUSTOMER",
                actorId: req.customer.id,
                details: { orderNumber, variantId: line.variantId }
              }))
            });

            portions.push({ lot, quantity: qty, cost: lotCost, inventoryUnitIds: ids });
            remaining -= qty;
          }

          if (remaining > 0) {
            throw Object.assign(
              new Error("تعداد دستگاه‌های دارای سریال و آماده فروش کافی نیست؛ سفارش ثبت نشد."),
              { status: 409 }
            );
          }
        } else {
          portions = await allocateRadinStockLots(
            tx, line.variantId, line.quantity
          );
        }

        let remainingLineTotal = line.lineTotal;
        let remainingCustomBasketDiscount = line.customBasketDiscountAmount || 0n;
        let remainingLineQuantity = line.quantity;
        for (const portion of portions) {
          const lot = portion.lot;
          const qty = portion.quantity;
          const isLastPortion = qty === remainingLineQuantity;
          const portionLineTotal = isLastPortion
            ? remainingLineTotal
            : line.lineTotal * BigInt(qty) / BigInt(line.quantity);
          const portionCustomBasketDiscount = isLastPortion
            ? remainingCustomBasketDiscount
            : (line.customBasketDiscountAmount || 0n) * BigInt(qty) / BigInt(line.quantity);
          remainingLineTotal -= portionLineTotal;
          remainingCustomBasketDiscount -= portionCustomBasketDiscount;
          remainingLineQuantity -= qty;

          const costSnapshot = lot
            ? buildOrderCostSnapshot({ quantity: qty, lotCost: portion.cost })
            : line.isCustomBasketItem && customBasketFallbackUnitCost != null
              ? { unitCostSnapshot: customBasketFallbackUnitCost, totalCostSnapshot: customBasketFallbackUnitCost * BigInt(qty) }
              : buildOrderCostSnapshot({ quantity: qty, fallbackUnitCost: legacyFallbackUnitCost });

          orderItemCreates.push({
            ...orderLine,
            quantity: qty,
            lineTotal: portionLineTotal,
            customBasketDiscountAmount: portionCustomBasketDiscount,
            comboBasketId: line.comboBasketId || null,
            comboBasketTitle: line.comboBasketTitle || null,
            ...costSnapshot,
            supplierInvoiceItemId: lot ? lot.id : null,
            warrantyEnabled: lot
              ? Boolean(lot.warrantyEnabled ?? line.warrantyEnabled)
              : Boolean(line.warrantyEnabled),
            warrantyMonths: lot
              ? (lot.warrantyMonths ?? line.warrantyMonths ?? null)
              : (line.warrantyMonths ?? null),
            warrantyTerms: lot
              ? (lot.warrantyTerms ?? line.warrantyTerms ?? null)
              : (line.warrantyTerms ?? null),
            warrantyStartAt: null,
            warrantyEndAt: null,
            ...(portion.inventoryUnitIds?.length ? {
              inventoryUnits: {
                connect: portion.inventoryUnitIds.map(id => ({ id }))
              }
            } : {})
          });
        }
      }

      const created = await tx.order.create({
        data: {
          orderNumber,
          idempotencyKey,
          customerId: req.customer.id,
          customerName: req.customer.fullName,
          mobile: req.customer.mobile,
          city: deliveryAddress?.city || body.city,
          address: deliveryAddress?.address || body.address,
          postalCode: deliveryAddress?.postalCode || body.postalCode || null,
          recipientName: deliveryAddress?.recipientName || req.customer.fullName,
          recipientMobile: deliveryAddress?.recipientMobile || req.customer.mobile,
          province: deliveryAddress?.province || null,
          addressTitle: deliveryAddress?.title || null,
          plaque: deliveryAddress?.plaque || null,
          unit: deliveryAddress?.unit || null,
          sourceAddressId: deliveryAddress?.id || null,
          notes: body.notes || null,
          paymentMethod,
          paymentStatus: payableTotal === 0n ? "PAID" : "UNPAID",
          pricingType,
          creditStatus,
          chequeMonths: pricingType === "WHOLESALE_CHEQUE"
            ? body.chequeMonths
            : null,
          downPaymentAmount,
          chequeAmount,
          chequeDueDate,
          isWholesaleOrder,
          shippingBenefit: false,
          shippingPaymentType: "POSTPAID",
          shippingActualCost: null,
          shippingMethod: body.shippingMethod,
          shippingTrackingCode: null,
          totalAmount: total,
          loyaltyDiscountBps,
          loyaltyDiscountAmount,
          customBasketDiscountAmount: lines.reduce((sum, line) => sum + (line.customBasketDiscountAmount || 0n), 0n),
          customBasketProfitShareBps,
          loyaltyPurchaseCount,
        storeCreditApplied,
        referralCreditApplied,
          items: { create: orderItemCreates }
        },
        include: { items: true }
      });

      if(storeCreditApplied>0n) await tx.customerCreditEntry.create({data:{
      customerId:req.customer.id,entryType:"DEBIT",amount:storeCreditApplied,
      description:`رزرو اعتبار برای سفارش ${orderNumber}`,
      sourceType:"ORDER_CREDIT_RESERVATION",sourceId:created.id
    }});
    if(referralCreditApplied>0n) await tx.clubReferralCreditUsage.create({data:{
      customerId:req.customer.id,orderId:created.id,reservedAmount:referralCreditApplied,status:"RESERVED"
    }});
    for (const line of lines) {
        const changed = await tx.productVariant.updateMany({
          where: {
            id: line.variantId,
            isActive: true,
            stockQuantity: { gte: line.quantity }
          },
          data: { stockQuantity: { decrement: line.quantity } }
        });

        if (changed.count !== 1) {
          throw Object.assign(
            new Error("موجودی یکی از کالاها هم‌زمان تغییر کرد؛ سفارش ثبت نشد. سبد را تازه‌سازی کنید."),
            { status: 409 }
          );
        }

        await tx.stockMovement.create({
          data: {
            variantId: line.variantId,
            type: "OUT",
            quantity: line.quantity,
            reason: `رزرو سفارش ${orderNumber}`
          }
        });
      }

      return created;
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error?.code === "P2034") {
      return res.status(409).json({
        message: "هم‌زمان موجودی تغییر کرده است؛ لطفاً چند لحظه بعد سفارش را دوباره ثبت کنید."
      });
    }

    if (error?.code === "P2002") {
      const existing = await prisma.order.findUnique({
        where: {
          customerId_idempotencyKey: {
            customerId: req.customer.id,
            idempotencyKey
          }
        }
      });

      if (existing) {
        return res.status(200).json({
          orderNumber: existing.orderNumber,
          status: existing.status,
          paymentStatus: existing.paymentStatus,
          pricingType: existing.pricingType,
          creditStatus: existing.creditStatus,
          totalAmount: existing.totalAmount.toString(),
          customBasketDiscountAmount: String(existing.customBasketDiscountAmount || 0n),
          storeCreditApplied: String(existing.storeCreditApplied || 0n),
          referralCreditApplied: String(existing.referralCreditApplied || 0n),
          downPaymentAmount: existing.downPaymentAmount.toString(),
          chequeAmount: existing.chequeAmount.toString(),
          isWholesaleOrder: existing.isWholesaleOrder,
          shippingBenefit: existing.shippingBenefit,
          shippingPaymentType: existing.shippingPaymentType,
          shippingMethod: existing.shippingMethod,
          shippingTrackingCode: existing.shippingTrackingCode,
          message: "این سفارش قبلاً ثبت شده است."
        });
      }
    }
    throw error;
  }

  res.status(201).json({
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    pricingType: order.pricingType,
    creditStatus: order.creditStatus,
    totalAmount: order.totalAmount.toString(),
    customBasketDiscountAmount: String(order.customBasketDiscountAmount || 0n),
      storeCreditApplied:String(order.storeCreditApplied||0n),
      referralCreditApplied:String(order.referralCreditApplied||0n),
    downPaymentAmount: order.downPaymentAmount.toString(),
    chequeAmount: order.chequeAmount.toString(),
    chequeDueDate: order.chequeDueDate,
    isWholesaleOrder: order.isWholesaleOrder,
    shippingBenefit: order.shippingBenefit,
    shippingPaymentType: order.shippingPaymentType,
    shippingMethod: order.shippingMethod,
    shippingTrackingCode: order.shippingTrackingCode,
    shippingMessage: "هزینه حمل مستقیماً توسط شرکت حمل‌ونقل از گیرنده دریافت می‌شود و در مبلغ سفارش رادین محاسبه نشده است.",
    message: "درخواست سفارش ثبت شد. فروشگاه برای تأیید نهایی با شما تماس می‌گیرد."
  });
}));

// RADIN POS: in-store retail sales
app.get("/admin/pos/products", requireAuth, allowRoles("OWNER", "SELLER"), asyncRoute(async (_req, res) => {
  const settings = await getPricingSettings(prisma);
  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      variants: { some: { isActive: true, stockQuantity: { gt: 0 } } }
    },
    include: {
      variants: {
        where: { isActive: true, stockQuantity: { gt: 0 } },
        orderBy: { createdAt: "asc" }
      }
    },
    orderBy: { name: "asc" }
  });

  res.json(products.map(p => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    imageUrl: p.imageUrl,
    variants: p.variants.map(v => ({
      id: v.id,
      title: v.title,
      sku: v.sku,
      barcode: v.barcode,
      stockQuantity: v.stockQuantity,
      serialTrackingEnabled: Boolean(v.serialTrackingEnabled),
      retailPrice: resolveUnitPrice(
        calculateVariantPrices(v, settings), "RETAIL", 1, null
      ).toString()
    }))
  })));
}));

app.get("/admin/pos/sales/:orderNumber", requireAuth, allowRoles("OWNER", "SELLER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const order = await prisma.order.findUnique({
    where: { orderNumber: req.params.orderNumber.trim() },
    include: {
      items: {
        include: {
          inventoryUnits: {
            select: {
              radinUnitCode: true, serialNumber: true,
              imei1: true, imei2: true,
              warrantyStartAt: true, warrantyEndAt: true
            }
          }
        }
      },
      payments: {
        select: { method: true, status: true, amount: true, receivedAt: true }
      },
      cheques: {
        select: { chequeNumber: true, bankName: true, amount: true, dueDate: true, status: true }
      }
    }
  });

  if (!order || order.channel !== "IN_STORE") {
    return res.status(404).json({ message: "فاکتور حضوری پیدا نشد." });
  }

  res.json(JSON.parse(JSON.stringify(order, (_key, value) =>
    typeof value === "bigint" ? value.toString() : value
  )));
}));

app.post("/admin/pos/sales", requireAuth, allowRoles("OWNER", "SELLER"), asyncRoute(async (req, res) => {
  const body = z.object({
    idempotencyKey: z.string().trim().min(16).max(100),
    items: z.array(z.object({ variantId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(50) }).strict()).max(100).default([]),
    comboBaskets: z.array(z.object({ basketId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(10) }).strict()).max(20).default([]),
    method: z.enum(["CASH", "BANK_TRANSFER", "CARD_TO_CARD", "CHEQUE"]),
    chequeNumber: z.string().trim().min(1).max(80).optional(),
    bankName: z.string().trim().min(1).max(100).optional(),
    issuerName: z.string().trim().max(120).optional(),
    chequeDueDate: z.coerce.date().optional()
  }).strict().superRefine((data, ctx) => {
    if (!data.items.length && !data.comboBaskets.length) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["items"], message: "سبد فروش خالی است." });
    if (data.method === "CHEQUE") {
      if (!data.chequeNumber || !data.bankName || !data.chequeDueDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["chequeNumber"],
          message: "شماره چک، نام بانک و تاریخ سررسید الزامی است."
        });
      }
      if (data.chequeDueDate && data.chequeDueDate <= new Date()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["chequeDueDate"],
          message: "تاریخ سررسید چک باید در آینده باشد."
        });
      }
    }
  }).parse(req.body);

  const quantities = new Map();
  for (const item of body.items) {
    quantities.set(item.variantId, (quantities.get(item.variantId) || 0) + item.quantity);
  }
  if ([...quantities.values()].some(q => q > 50)) {
    return res.status(400).json({ message: "تعداد هر تنوع کالا نمی‌تواند بیشتر از ۵۰ باشد." });
  }

  const result = await prisma.$transaction(async tx => {
    const existing = await tx.order.findUnique({
      where: { idempotencyKey: body.idempotencyKey },
      include: {
        items: { include: { inventoryUnits: { select: {
          radinUnitCode: true, serialNumber: true, imei1: true, imei2: true
        } } } },
        cheques: { select: { status: true } }
      }
    });
    if (existing) {
      if (existing.channel !== "IN_STORE") {
        throw Object.assign(new Error("کلید درخواست قبلاً برای سفارش دیگری استفاده شده است."), { status: 409 });
      }
      return { order: existing, cheque: existing.cheques[0] || null, duplicate: true };
    }
    const comboEntries = await addComboBasketSelections(tx, body.comboBaskets, quantities);
    if ([...quantities.values()].some(q => q > 50)) throw Object.assign(new Error("تعداد هر تنوع کالا نمی‌تواند بیشتر از ۵۰ باشد."), { status: 400 });
    const ids = [...quantities.keys()].sort();
    const variants = await tx.productVariant.findMany({
      where: {
        id: { in: ids },
        isActive: true,
        product: { isActive: true }
      },
      include: { product: { select: { name: true } } }
    });

    if (variants.length !== ids.length) {
      throw Object.assign(new Error("یکی از کالاهای انتخاب‌شده دیگر فعال نیست."), { status: 409 });
    }

    const settings = await getPricingSettings(tx);
    const byId = new Map(variants.map(v => [v.id, v]));
    const comboLinePricing = buildComboLinePricing(comboEntries, byId, settings, "RETAIL");
    const lines = [];
    let total = 0n;

    for (const [variantId, quantity] of quantities) {
      const v = byId.get(variantId);
      if (v.stockQuantity < quantity) {
        throw Object.assign(
          new Error(`موجودی «${v.product.name} - ${v.title}» کافی نیست.`),
          { status: 409 }
        );
      }

      const unitPrice = resolveUnitPrice(
        calculateVariantPrices(v, settings), "RETAIL", quantity, null
      );
      if (typeof unitPrice !== "bigint" || unitPrice <= 0n) {
        throw Object.assign(
          new Error(`قیمت معتبر «${v.product.name} - ${v.title}» ثبت نشده است.`),
          { status: 409 }
        );
      }

      const comboMeta = comboLinePricing.get(variantId);
      const finalUnitPrice = comboMeta ? comboMeta.unitPrice : unitPrice;
      const lineTotal = comboMeta ? comboMeta.lineTotal : finalUnitPrice * BigInt(quantity);
      total += lineTotal;
      lines.push({
        variantId,
        productTitle: v.product.name,
        variantTitle: v.title,
        quantity,
        unitPrice: finalUnitPrice,
        lineTotal,
        comboBasketId: comboMeta?.comboBasketId || null,
        comboBasketTitle: comboMeta?.comboBasketTitle || null,
        warrantyEnabled: Boolean(v.warrantyEnabled),
        warrantyMonths: v.warrantyEnabled ? (v.warrantyMonths ?? null) : null,
        warrantyTerms: v.warrantyEnabled ? (v.warrantyTerms ?? null) : null,
        serialTrackingEnabled: Boolean(v.serialTrackingEnabled),
        legacyFallbackUnitCost: BigInt(v.purchasePrice || 0) > 0n ? BigInt(v.purchasePrice) : null
      });
    }

    const now = new Date();
    const orderNumber = `RD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const orderItemCreates = [];

    for (const line of lines) {
      let portions = [];

      if (line.serialTrackingEnabled) {
        let remaining = line.quantity;
        const lots = await tx.supplierInvoiceItem.findMany({
          where: {
            variantId: line.variantId,
            remainingQuantity: { gt: 0 },
            invoice: { status: "POSTED" }
          },
          orderBy: [{ invoice: { postedAt: "asc" } }, { createdAt: "asc" }]
        });

        for (const lot of lots) {
          if (remaining <= 0) break;

          const units = await tx.inventoryUnit.findMany({
            where: {
              supplierInvoiceItemId: lot.id,
              variantId: line.variantId,
              status: "IN_STOCK"
            },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            take: remaining,
            select: { id: true }
          });

          const qty = Math.min(remaining, lot.remainingQuantity || 0, units.length);
          if (!qty) continue;

          const unitIds = units.slice(0, qty).map(u => u.id);
          const lotCost = await consumeRadinLotCost(tx, lot, qty);

          const changed = await tx.inventoryUnit.updateMany({
            where: { id: { in: unitIds }, status: "IN_STOCK" },
            data: { status: "SOLD" }
          });
          if (changed.count !== qty) {
            throw Object.assign(new Error("وضعیت سریال گوشی هم‌زمان تغییر کرد؛ فروش ثبت نشد."), { status: 409 });
          }

          await tx.inventoryUnitHistory.createMany({
            data: unitIds.map(inventoryUnitId => ({
              inventoryUnitId,
              action: "SOLD",
              fromStatus: "IN_STOCK",
              toStatus: "SOLD",
              actorType: "STAFF",
              actorId: req.staff.id,
              details: { orderNumber, variantId: line.variantId, channel: "IN_STORE" }
            }))
          });

          portions.push({ lot, quantity: qty, cost: lotCost, inventoryUnitIds: unitIds });
          remaining -= qty;
        }

        if (remaining > 0) {
          throw Object.assign(
            new Error("تعداد گوشی‌های دارای سریال و آماده فروش کافی نیست؛ فروش ثبت نشد."),
            { status: 409 }
          );
        }
      } else {
        portions = await allocateRadinStockLots(tx, line.variantId, line.quantity);
      }

      let remainingLineTotal = line.lineTotal;
      let remainingLineQuantity = line.quantity;
      for (const portion of portions) {
        const lot = portion.lot;
        const qty = portion.quantity;
        const portionLineTotal = qty === remainingLineQuantity
          ? remainingLineTotal
          : line.lineTotal * BigInt(qty) / BigInt(line.quantity);
        remainingLineTotal -= portionLineTotal;
        remainingLineQuantity -= qty;
        const warrantyEnabled = Boolean(lot?.warrantyEnabled ?? line.warrantyEnabled);
        const warrantyMonths = lot?.warrantyMonths ?? line.warrantyMonths ?? null;
        const warrantyTerms = lot?.warrantyTerms ?? line.warrantyTerms ?? null;
        const warrantyStartAt = warrantyEnabled ? now : null;
        let warrantyEndAt = null;

        if (warrantyEnabled && warrantyMonths) {
          warrantyEndAt = addCalendarMonthsClamped(now, warrantyMonths);
        }

        const costSnapshot = lot
          ? buildOrderCostSnapshot({ quantity: qty, lotCost: portion.cost })
          : buildOrderCostSnapshot({ quantity: qty, fallbackUnitCost: line.legacyFallbackUnitCost });

        orderItemCreates.push({
          variantId: line.variantId,
          productTitle: line.productTitle,
          variantTitle: line.variantTitle,
          quantity: qty,
          unitPrice: line.unitPrice,
          lineTotal: portionLineTotal,
          comboBasketId: line.comboBasketId || null,
          comboBasketTitle: line.comboBasketTitle || null,
          ...costSnapshot,
          supplierInvoiceItemId: lot ? lot.id : null,
          warrantyEnabled,
          warrantyMonths,
          warrantyTerms,
          warrantyStartAt,
          warrantyEndAt,
          ...(portion.inventoryUnitIds?.length ? {
            inventoryUnits: {
              connect: portion.inventoryUnitIds.map(id => ({ id }))
            }
          } : {})
        });

        if (portion.inventoryUnitIds?.length) {
          await tx.inventoryUnit.updateMany({
            where: { id: { in: portion.inventoryUnitIds }, status: "SOLD" },
            data: {
              warrantyStartAt,
              warrantyEndAt
            }
          });
        }

        if (portion.inventoryUnitIds?.length && warrantyEnabled) {
          await tx.inventoryUnitHistory.createMany({
            data: portion.inventoryUnitIds.map(inventoryUnitId => ({
              inventoryUnitId,
              action: "WARRANTY_STARTED",
              fromStatus: "SOLD",
              toStatus: "SOLD",
              actorType: "STAFF",
              actorId: req.staff.id,
              details: {
                orderNumber,
                warrantyStartAt: now.toISOString(),
                warrantyEndAt: warrantyEndAt?.toISOString() || null
              }
            }))
          });
        }
      }
    }

    const order = await tx.order.create({
      data: {
        orderNumber,
        idempotencyKey: body.idempotencyKey,
        channel: "IN_STORE",
        status: "DELIVERED",
        deliveredAt: now,
        customerId: null,
        customerName: "مشتری حضوری",
        mobile: "",
        city: "",
        address: "",
        recipientName: "مشتری حضوری",
        recipientMobile: null,
        notes: "ثبت‌شده از صندوق حضوری رادین",
        paymentMethod: body.method === "CHEQUE" ? "CHEQUE" : "STANDARD",
        pricingType: "RETAIL",
        creditStatus: "NOT_REQUIRED",
        downPaymentAmount: 0n,
        chequeAmount: body.method === "CHEQUE" ? total : 0n,
        isWholesaleOrder: false,
        shippingBenefit: false,
        shippingPaymentType: "POSTPAID",
        shippingActualCost: null,
        paymentStatus: body.method === "CHEQUE" ? "UNPAID" : "PAID",
        totalAmount: total,
        items: { create: orderItemCreates }
      },
      include: {
        items: {
          include: {
            inventoryUnits: {
              select: { radinUnitCode: true, serialNumber: true, imei1: true, imei2: true }
            }
          }
        }
      }
    });

    for (const line of lines) {
      const changed = await tx.productVariant.updateMany({
        where: {
          id: line.variantId,
          isActive: true,
          stockQuantity: { gte: line.quantity }
        },
        data: { stockQuantity: { decrement: line.quantity } }
      });

      if (changed.count !== 1) {
        throw Object.assign(new Error("موجودی کالا هم‌زمان تغییر کرد؛ فروش ثبت نشد."), { status: 409 });
      }

      await tx.stockMovement.create({
        data: {
          variantId: line.variantId,
          type: "OUT",
          quantity: line.quantity,
          reason: `فروش حضوری ${orderNumber}`
        }
      });
    }


    // ثبت سند دوطرفه فروش حضوری؛ مستقل از روش دریافت وجه
    await ensureChartOfAccounts(tx);
    const debitCode = body.method === "CHEQUE" ? "1030" : null;
    const posCashAccountId = body.method === "CHEQUE"
      ? null
      : await cashAccountForMethod(tx, body.method);
    const requiredCodes = [...(debitCode ? [debitCode] : []), "4010", "5010", "1200"];
    const accounts = await tx.chartAccount.findMany({
      where: { code: { in: requiredCodes }, isActive: true },
      select: { id: true, code: true }
    });
    const accountByCode = new Map(accounts.map(a => [a.code, a.id]));

    for (const code of requiredCodes) {
      if (!accountByCode.has(code)) {
        throw Object.assign(
          new Error(`حساب پایه ${code} در کدینگ حساب‌ها فعال نیست.`),
          { status: 409 }
        );
      }
    }

    const journalLines = [
      {
        accountId: debitCode ? accountByCode.get(debitCode) : await linkedCashChartId(tx, posCashAccountId),
        debit: total,
        credit: 0n,
        description: "دریافت فروش حضوری"
      },
      {
        accountId: accountByCode.get("4010"),
        debit: 0n,
        credit: total,
        description: "درآمد فروش کالا"
      }
    ];

    const knownCost = order.items.reduce(
      (sum, item) => sum + (item.totalCostSnapshot == null ? 0n : BigInt(item.totalCostSnapshot)),
      0n
    );

    if (knownCost > 0n) {
      journalLines.push(
        {
          accountId: accountByCode.get("5010"),
          debit: knownCost,
          credit: 0n,
          description: "بهای تمام‌شده کالای فروش‌رفته"
        },
        {
          accountId: accountByCode.get("1200"),
          debit: 0n,
          credit: knownCost,
          description: "کاهش موجودی کالا"
        }
      );
    }

    await createJournalEntry(tx, {
      sourceType: "ORDER_SALE",
      sourceId: order.id,
      occurredAt: now,
      description: `ثبت فروش حضوری ${orderNumber}`,
      recordedById: req.staff.id,
      lines: journalLines
    });

    if (body.method === "CHEQUE") {
      const duplicate = await tx.chequeRecord.findFirst({
        where: {
          chequeNumber: body.chequeNumber.trim(),
          bankName: body.bankName.trim()
        },
        select: { id: true }
      });
      if (duplicate) {
        throw Object.assign(new Error("این شماره چک برای این بانک قبلاً ثبت شده است."), { status: 409 });
      }

      const cheque = await tx.chequeRecord.create({
        data: {
          customerId: null,
          orderId: order.id,
          chequeNumber: body.chequeNumber.trim(),
          bankName: body.bankName.trim(),
          issuerName: body.issuerName?.trim() || "ارائه‌دهنده چک",
          amount: total,
          dueDate: body.chequeDueDate,
          status: "REGISTERED",
          note: `چک فروش حضوری ${orderNumber}`,
          recordedById: req.staff.id,
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "REGISTERED",
              note: "ثبت چک در صندوق حضوری",
              changedById: req.staff.id
            }
          }
        }
      });

      return { order, cheque };
    }

    const accountId = posCashAccountId;
    const payment = await tx.paymentRecord.create({
      data: {
        customerId: null,
        orderId: order.id,
        type: "ORDER_PAYMENT",
        method: body.method,
        status: "CONFIRMED",
        amount: total,
        reference: orderNumber,
        note: `تسویه فروش حضوری ${orderNumber}`,
        receivedAt: now,
        confirmedAt: now,
        recordedById: req.staff.id,
        confirmedById: req.staff.id
      }
    });

    await recordCashLedgerOnce(tx, {
      accountId,
      entryType: "SALE_RECEIPT",
      amount: total,
      occurredAt: now,
      description: `دریافت فروش حضوری ${orderNumber}`,
      reference: orderNumber,
      sourceType: "PAYMENT_RECORD",
      sourceId: payment.id,
      recordedById: req.staff.id
    });

    return { order, payment };
  }, { isolationLevel: "Serializable" });

  res.status(result.duplicate ? 200 : 201).json({
    orderNumber: result.order.orderNumber,
    status: result.order.status,
    paymentStatus: result.order.paymentStatus,
    method: body.method,
    totalAmount: result.order.totalAmount.toString(),
    chequeStatus: result.cheque?.status || null,
    items: result.order.items.map(item => ({
      productTitle: item.productTitle,
      variantTitle: item.variantTitle,
      quantity: item.quantity,
      unitPrice: item.unitPrice.toString(),
      lineTotal: item.lineTotal.toString(),
      devices: item.inventoryUnits.map(unit => ({
        radinUnitCode: unit.radinUnitCode,
        serialNumber: unit.serialNumber,
        imei1: unit.imei1,
        imei2: unit.imei2
      }))
    }))
  });
}));
app.get("/admin/orders", requireAuth, allowRoles("OWNER", "SELLER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  // Keep the original array response for older clients. New clients opt into
  // bounded pagination by sending ?page=1&pageSize=25.
  const paginationRequested = req.query.page !== undefined || req.query.pageSize !== undefined;
  const parsePositiveInteger = (value, fallback) => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value)) {
      throw Object.assign(new Error("شماره صفحه یا اندازه صفحه معتبر نیست."), { status: 400 });
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw Object.assign(new Error("شماره صفحه یا اندازه صفحه معتبر نیست."), { status: 400 });
    }
    return parsed;
  };
  const page = parsePositiveInteger(req.query.page, 1);
  const pageSize = Math.min(100, parsePositiveInteger(req.query.pageSize, 25));
  const pagination = paginationRequested
    ? { skip: (page - 1) * pageSize, take: pageSize }
    : { take: 100 };
  if (paginationRequested && !Number.isSafeInteger(pagination.skip)) {
    throw Object.assign(new Error("شماره صفحه بیش از حد مجاز است."), { status: 400 });
  }
  const include = {
    items: {
      include: {
        variant: { select: { serialTrackingEnabled: true } },
        inventoryUnits: {
          where: { status: "SOLD" },
          select: {
            id: true, radinUnitCode: true, serialNumber: true,
            imei1: true, imei2: true, status: true
          }
        }
      }
    },
    payments: { orderBy: { createdAt: "asc" } }
  };
  const [orders, total, statusGroups] = paginationRequested
    ? await Promise.all([
        prisma.order.findMany({
          include,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          ...pagination
        }),
        prisma.order.count(),
        prisma.order.groupBy({
          by: ["status"],
          _count: { _all: true }
        })
      ])
    : [await prisma.order.findMany({
        include,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...pagination
      }), null, []];
  const items = orders.map(o => ({
    ...o,
    totalAmount: o.totalAmount.toString(),
    downPaymentAmount: (o.downPaymentAmount ?? 0n).toString(),
    chequeAmount: (o.chequeAmount ?? 0n).toString(),
    payments: (o.payments || []).map(payment => ({
      ...payment,
      amount: payment.amount.toString()
    })),
    items: o.items.map(i => ({
      ...i,
      unitPrice: i.unitPrice.toString(),
      lineTotal: i.lineTotal.toString()
    }))
  }));
  if (!paginationRequested) return res.json(items);
  res.json({
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
      statusCounts: Object.fromEntries(statusGroups.map(group => [group.status, group._count._all])),
      hasPreviousPage: page > 1,
      hasNextPage: page * pageSize < total
    }
  });
}));


app.post("/admin/orders/:id/payments",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = z.object({
      amount: z.string().regex(/^[1-9]\d{0,17}$/),
      method: z.enum(["CASH", "BANK_TRANSFER", "CARD_TO_CARD"]),
      reference: z.string().trim().max(120).optional().nullable(),
      note: z.string().trim().max(1000).optional().nullable()
    }).strict().parse(req.body);

    const result = await prisma.$transaction(async tx => {
      const order = await tx.order.findUnique({
        where: { id: req.params.id }
      });

      if (!order) {
        throw Object.assign(new Error("سفارش پیدا نشد."), { status: 404 });
      }

      if (order.pricingType !== "RETAIL_CREDIT" ||
          order.paymentMethod !== "CHEQUE" ||
          order.status !== "PENDING_REVIEW" ||
          order.creditStatus !== "PENDING_REVIEW") {
        throw Object.assign(
          new Error("ثبت پیش‌پرداخت فقط برای سفارش اعتباری در انتظار بررسی مجاز است."),
          { status: 409 }
        );
      }

      const amount = BigInt(body.amount);
      const existing = await tx.paymentRecord.aggregate({
        where: {
          orderId: order.id,
          type: "DOWN_PAYMENT",
          status: { in: ["PENDING", "CONFIRMED"] }
        },
        _sum: { amount: true }
      });

      const reserved = existing._sum.amount ?? 0n;

      if (reserved + amount > order.downPaymentAmount) {
        throw Object.assign(
          new Error("مجموع دریافت‌های ثبت‌شده و در انتظار تأیید از پیش‌پرداخت موردنیاز بیشتر می‌شود."),
          { status: 409 }
        );
      }

      const payment = await tx.paymentRecord.create({
        data: {
          customerId: order.customerId,
          orderId: order.id,
          type: "DOWN_PAYMENT",
          method: body.method,
          status: "PENDING",
          amount,
          reference: body.reference || null,
          note: body.note || null,
          recordedById: req.staff.id
        }
      });

      return {
        id: payment.id,
        orderId: payment.orderId,
        type: payment.type,
        method: payment.method,
        status: payment.status,
        amount: payment.amount.toString(),
        reference: payment.reference,
        createdAt: payment.createdAt
      };
    }, { isolationLevel: "Serializable" });

    res.status(201).json(result);
  })
);

app.patch("/admin/orders/:id/payments/:paymentId/review",
  requireAuth,
  allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = z.object({
      decision: z.enum(["CONFIRMED", "REJECTED"]),
      note: z.string().trim().max(1000).optional().nullable()
    }).strict().parse(req.body);

    const result = await prisma.$transaction(async tx => {
      const payment = await tx.paymentRecord.findUnique({
        where: { id: req.params.paymentId }
      });

      if (!payment || payment.orderId !== req.params.id) {
        throw Object.assign(new Error("دریافت وجه پیدا نشد."), { status: 404 });
      }

      if (payment.type !== "DOWN_PAYMENT" || payment.status !== "PENDING") {
        throw Object.assign(
          new Error("این دریافت قبلاً بررسی شده یا قابل بررسی نیست."),
          { status: 409 }
        );
      }

      const order = await tx.order.findUnique({
        where: { id: req.params.id }
      });

      if (!order ||
          order.status !== "PENDING_REVIEW" ||
          order.creditStatus !== "PENDING_REVIEW") {
        throw Object.assign(
          new Error("وضعیت سفارش اجازه بررسی این دریافت را نمی‌دهد."),
          { status: 409 }
        );
      }

      if (body.decision === "CONFIRMED") {
        const totals = await tx.paymentRecord.aggregate({
          where: {
            orderId: order.id,
            type: "DOWN_PAYMENT",
            status: "CONFIRMED"
          },
          _sum: { amount: true }
        });

        const confirmed = totals._sum.amount ?? 0n;

        if (confirmed + payment.amount > order.downPaymentAmount) {
          throw Object.assign(
            new Error("تأیید این دریافت باعث عبور مجموع پیش‌پرداخت از مبلغ مجاز می‌شود."),
            { status: 409 }
          );
        }
      }

      const changed = await tx.paymentRecord.updateMany({
        where: {
          id: payment.id,
          orderId: order.id,
          status: "PENDING"
        },
        data: {
          status: body.decision,
          confirmedAt: body.decision === "CONFIRMED" ? new Date() : null,
          receivedAt: body.decision === "CONFIRMED" ? new Date() : null,
          confirmedById: req.staff.id,
          note: body.note || payment.note
        }
      });

      if (changed.count !== 1) {
        throw Object.assign(
          new Error("این دریافت هم‌زمان توسط کاربر دیگری بررسی شده است."),
          { status: 409 }
        );
      }

      if (body.decision === "CONFIRMED") {
        const accountId = await cashAccountForMethod(tx, payment.method);
        await recordCashLedgerOnce(tx, {
          accountId,
          entryType: "CUSTOMER_PAYMENT",
          amount: payment.amount,
          description: "دریافت پیش‌پرداخت سفارش " + order.id,
          reference: payment.reference || payment.id,
          sourceType: "PAYMENT_RECORD",
          sourceId: payment.id,
          recordedById: req.staff.id
        });

        await ensureChartOfAccounts(tx);
        const accounts = await tx.chartAccount.findMany({
          where: { code: "2020", isActive: true },
          select: { id: true, code: true }
        });
        const byCode = new Map(accounts.map(a => [a.code, a.id]));
        if (!byCode.has("2020")) {
          throw Object.assign(new Error("حساب صندوق/بانک یا پیش‌دریافت مشتری فعال نیست."), { status: 409 });
        }
        await createJournalEntry(tx, {
          sourceType: "DOWN_PAYMENT_RECEIPT",
          sourceId: payment.id,
          occurredAt: new Date(),
          description: `دریافت پیش‌پرداخت سفارش ${order.id}`,
          recordedById: req.staff.id,
          lines: [
            { accountId: await linkedCashChartId(tx, accountId), debit: payment.amount, credit: 0n, description: "دریافت پیش‌پرداخت" },
            { accountId: byCode.get("2020"), debit: 0n, credit: payment.amount, description: "پیش‌دریافت مشتری" }
          ]
        });

      }


      return {
        id: payment.id,
        orderId: order.id,
        status: body.decision,
        amount: payment.amount.toString(),
        confirmedAt: body.decision === "CONFIRMED" ? new Date() : null
      };
    }, { isolationLevel: "Serializable" });

    res.json(result);
  })
);


// RADIN CHEQUE LEDGER

// مدیریت هزینه‌های جانبی چک

app.get("/admin/cheque-expenses/summary", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), async (req, res) => {
  try {
    const allowedStatuses = ["PENDING", "PAID", "RECOVERED", "WAIVED", "CANCELLED"];
    const allowedPayers = ["STORE", "CUSTOMER", "OTHER"];
    const allowedCategories = ["BANK_FEE", "RETURN_PENALTY", "LEGAL_FEE", "FOLLOW_UP", "OTHER"];

    const status = String(req.query.status || "").trim();
    const payer = String(req.query.payer || "").trim();
    const category = String(req.query.category || "").trim();
    const fromInput = String(req.query.from || "").trim();
    const toInput = String(req.query.to || "").trim();
    const dateRange = parseIsoDateRange(fromInput, toInput);
    if (!dateRange) {
      return res.status(400).json({ error: "بازه تاریخ معتبر نیست." });
    }
    const { from, toExclusive } = dateRange;

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ error: "وضعیت هزینه معتبر نیست." });
    }
    if (payer && !allowedPayers.includes(payer)) {
      return res.status(400).json({ error: "پرداخت‌کننده معتبر نیست." });
    }
    if (category && !allowedCategories.includes(category)) {
      return res.status(400).json({ error: "دسته هزینه معتبر نیست." });
    }

    const createdAt = {};
    if (from) createdAt.gte = from;
    if (toExclusive) createdAt.lt = toExclusive;

    const where = {};
    if (status) where.status = status;
    if (payer) where.payer = payer;
    if (category) where.category = category;
    if (Object.keys(createdAt).length) where.createdAt = createdAt;

    const aggregate = async by => {
      const rows = await prisma.chequeExpense.groupBy({
        by,
        where,
        _count: { _all: true },
        _sum: { amount: true }
      });
      return rows.map(row => ({
        ...Object.fromEntries(by.map(key => [key, row[key]])),
        count: row._count._all,
        amount: (row._sum.amount || 0n).toString()
      }));
    };

    const [total, byStatus, byPayer, byCategory] = await Promise.all([
      prisma.chequeExpense.aggregate({
        where,
        _count: { _all: true },
        _sum: { amount: true }
      }),
      aggregate(["status"]),
      aggregate(["payer"]),
      aggregate(["category"])
    ]);

    const sumStatus = key =>
      byStatus.find(row => row.status === key)?.amount || "0";

    return res.json({
      filters: { status: status || null, payer: payer || null, category: category || null, from: fromInput || null, to: toInput || null },
      total: {
        count: total._count._all,
        amount: (total._sum.amount || 0n).toString()
      },
      statusTotals: {
        PENDING: sumStatus("PENDING"),
        PAID: sumStatus("PAID"),
        RECOVERED: sumStatus("RECOVERED"),
        WAIVED: sumStatus("WAIVED"),
        CANCELLED: sumStatus("CANCELLED")
      },
      byStatus,
      byPayer,
      byCategory
    });
  } catch (error) {
    console.error("GET /admin/cheque-expenses/summary error:", error);
    return res.status(500).json({ error: "گزارش تجمیعی هزینه‌های چک دریافت نشد." });
  }
});

app.get("/admin/cheques/:id/expenses",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const cheque = await prisma.chequeRecord.findUnique({
      where: { id: req.params.id },
      select: { id: true }
    });
    if (!cheque) {
      throw Object.assign(new Error("چک پیدا نشد."), { status: 404 });
    }

    const expenses = await prisma.chequeExpense.findMany({
      where: { chequeId: cheque.id },
      include: {
        recoveryPayment: { select: { id: true, amount: true, method: true, status: true, reference: true, receivedAt: true, confirmedAt: true } },
        statusHistory: {
          orderBy: { createdAt: "desc" },
          include: { changedBy: { select: { id: true, name: true } } }
        },
        recordedBy: { select: { id: true, name: true } },
        reviewedBy: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: "desc" }
    });

    return res.json({
      expenses: expenses.map(item => ({
        ...item,
        amount: item.amount.toString(),
            recoveryPayment: item.recoveryPayment ? {
              id: item.recoveryPayment.id,
              amount: item.recoveryPayment.amount.toString(),
              method: item.recoveryPayment.method,
              status: item.recoveryPayment.status,
              reference: item.recoveryPayment.reference,
              receivedAt: item.recoveryPayment.receivedAt,
              confirmedAt: item.recoveryPayment.confirmedAt
            } : null
      }))
    });
  })
);

app.post("/admin/cheques/:id/expenses",
  requireAuth,
  allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = z.object({
      category: z.enum(["BANK_FEE", "RETURN_PENALTY", "LEGAL_FEE", "FOLLOW_UP", "OTHER"]),
      title: z.string().trim().min(2).max(160),
      amount: z.string().regex(/^[1-9]\d{0,17}$/),
      payer: z.enum(["STORE", "CUSTOMER", "OTHER"]),
      note: z.string().trim().max(1000).optional().nullable()
    }).strict().parse(req.body);

    const result = await prisma.$transaction(async tx => {
      const cheque = await tx.chequeRecord.findUnique({
        where: { id: req.params.id },
        select: { id: true }
      });
      if (!cheque) {
        throw Object.assign(new Error("چک پیدا نشد."), { status: 404 });
      }

      const expense = await tx.chequeExpense.create({
        data: {
          chequeId: cheque.id,
          category: body.category,
          title: body.title,
          amount: BigInt(body.amount),
          payer: body.payer,
          status: "PENDING",
          note: body.note || null,
          recordedById: req.staff.id
        }
      });

      await tx.chequeExpenseStatusHistory.create({
        data: {
          expenseId: expense.id,
          fromStatus: null,
          toStatus: "PENDING",
          note: "ثبت اولیه هزینه",
          changedById: req.staff.id
        }
      });
      return expense;
    }, { isolationLevel: "Serializable" });

    return res.status(201).json({
      expense: { ...result, amount: result.amount.toString() }
    });
  })
);


app.post("/admin/cheques/:id/expenses/:expenseId/recover", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), async (req, res) => {
  try {
    const chequeId = String(req.params.id || "").trim();
    const expenseId = String(req.params.expenseId || "").trim();
    const method = String(req.body?.method || "").trim();
    const note = String(req.body?.note || "").trim();

    if (!["CASH", "BANK_TRANSFER", "CARD_TO_CARD"].includes(method)) {
      return res.status(400).json({ error: "روش دریافت معتبر نیست." });
    }

    if (note.length > 1000) {
      return res.status(400).json({ error: "توضیحات بیش از حد مجاز است." });
    }

    const result = await prisma.$transaction(async tx => {
      const expense = await tx.chequeExpense.findUnique({
        where: { id: expenseId },
        include: {
          cheque: {
            select: { id: true, customerId: true, orderId: true, chequeNumber: true }
          },
          recoveryPayment: { select: { id: true } }
        }
      });

      if (!expense || expense.chequeId !== chequeId) {
        const error = new Error("هزینه مربوط به این چک پیدا نشد.");
        error.statusCode = 404;
        throw error;
      }

      if (expense.payer !== "STORE") {
        const error = new Error("فقط هزینه‌ای که پرداخت‌کننده آن فروشگاه است، قابل دریافت از مشتری است.");
        error.statusCode = 409;
        throw error;
      }

      if (expense.status !== "PENDING" || expense.recoveryPayment) {
        const error = new Error("این هزینه در وضعیت قابل دریافت نیست یا قبلاً سند دریافت دارد.");
        error.statusCode = 409;
        throw error;
      }

      const now = new Date();
      const payment = await tx.paymentRecord.create({
        data: {
          customerId: expense.cheque.customerId,
          orderId: expense.cheque.orderId || null,
          chequeExpenseId: expense.id,
          type: "ACCOUNT_SETTLEMENT",
          method,
          status: "CONFIRMED",
          amount: expense.amount,
          reference: "بازیافت هزینه چک " + expense.cheque.chequeNumber,
          note: note || expense.title,
          receivedAt: now,
          confirmedAt: now,
          recordedById: req.staff.id,
          confirmedById: req.staff.id
        }
      });


      const recoveryAccountId = await cashAccountForMethod(tx, method);
      await recordCashLedgerOnce(tx, {
        accountId: recoveryAccountId,
        entryType: "CHEQUE_EXPENSE_RECOVERY",
        amount: expense.amount,
        occurredAt: now,
        description: "بازیافت هزینه چک " + expense.cheque.chequeNumber + " - " + expense.title,
        reference: payment.id,
        sourceType: "CHEQUE_EXPENSE_RECOVERY",
        sourceId: expense.id,
        recordedById: req.staff.id
      });
      await ensureChartOfAccounts(tx);
      const recoveryExpenseAccount = await tx.chartAccount.findFirst({
        where: { code: "6070", isActive: true },
        select: { id: true }
      });
      if (!recoveryExpenseAccount) throw Object.assign(new Error("حساب هزینه‌های متفرقه فعال نیست."), { status: 409 });
      await createJournalEntry(tx, {
        sourceType: "CHEQUE_EXPENSE_RECOVERY_ACCOUNTING",
        sourceId: expense.id,
        occurredAt: now,
        description: "بازیافت هزینه چک " + expense.cheque.chequeNumber,
        recordedById: req.staff.id,
        lines: [
          { accountId: await linkedCashChartId(tx, recoveryAccountId), debit: expense.amount, credit: 0n },
          { accountId: recoveryExpenseAccount.id, debit: 0n, credit: expense.amount }
        ]
      });

      await tx.chequeExpense.update({
        where: { id: expense.id },
        data: {
          status: "RECOVERED",
          settledAt: now,
          reviewedById: req.staff.id
        }
      });

      await tx.chequeExpenseStatusHistory.create({
        data: {
          expenseId: expense.id,
          fromStatus: "PENDING",
          toStatus: "RECOVERED",
          note: note || "دریافت از مشتری و ثبت سند مالی " + payment.id,
          changedById: req.staff.id
        }
      });

      return {
        payment: {
          id: payment.id,
          amount: payment.amount.toString(),
          method: payment.method,
          status: payment.status,
          receivedAt: payment.receivedAt
        },
        expenseId: expense.id,
        expenseStatus: "RECOVERED"
      };
    }, { isolationLevel: "Serializable" });

    return res.status(201).json({
      message: "دریافت هزینه ثبت و به سند مالی متصل شد.",
      ...result
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("POST /admin/cheques/:id/expenses/:expenseId/recover error:", error);
    return res.status(500).json({ error: "ثبت دریافت هزینه ناموفق بود." });
  }
});

app.patch("/admin/cheques/:id/expenses/:expenseId/status",
  requireAuth,
  allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = z.object({
      status: z.enum(["PAID", "WAIVED", "CANCELLED"]),
      note: z.string().trim().max(1000).optional().nullable(),
      method: z.enum(["CASH", "BANK_TRANSFER", "CARD_TO_CARD"]).optional()
    }).strict().parse(req.body);

    const result = await prisma.$transaction(async tx => {
      const expense = await tx.chequeExpense.findFirst({
        where: { id: req.params.expenseId, chequeId: req.params.id }
      });
      if (!expense) {
        throw Object.assign(new Error("هزینه پیدا نشد."), { status: 404 });
      }
      if (expense.status !== "PENDING") {
        throw Object.assign(new Error("این هزینه قبلاً تعیین تکلیف شده است."), { status: 409 });
      }

      let expenseCashAccountId = null;

      if (body.status === "PAID" && expense.payer === "STORE") {
        if (!body.method) {
          throw Object.assign(
            new Error("برای پرداخت فروشگاه، روش پرداخت را انتخاب کنید."),
            { status: 400 }
          );
        }
        expenseCashAccountId = await cashAccountForMethod(tx, body.method);
      } else if (body.method) {
        throw Object.assign(
          new Error("روش پرداخت فقط برای هزینه پرداختی فروشگاه مجاز است."),
          { status: 400 }
        );
      }

      const settledAt = body.status === "PAID" ? new Date() : null;
      const changed = await tx.chequeExpense.updateMany({
        where: { id: expense.id, status: "PENDING" },
        data: {
          status: body.status,
          settledAt,
          reviewedById: req.staff.id
        }
      });
      if (changed.count !== 1) {
        throw Object.assign(new Error("وضعیت هزینه هم‌زمان تغییر کرده است."), { status: 409 });
      }

      await tx.chequeExpenseStatusHistory.create({
        data: {
          expenseId: expense.id,
          fromStatus: "PENDING",
          toStatus: body.status,
          note: body.note || null,
          changedById: req.staff.id
        }
      });

      if (body.status === "PAID" && expense.payer === "STORE") {
        await recordCashLedgerOnce(tx, {
          accountId: expenseCashAccountId,
          direction: "OUT",
          entryType: "CHEQUE_EXPENSE",
          amount: expense.amount,
          occurredAt: settledAt,
          description: "پرداخت هزینه چک " + req.params.id + " - " + expense.title,
          reference: expense.id,
          sourceType: "CHEQUE_EXPENSE_PAYMENT",
          sourceId: expense.id,
          recordedById: req.staff.id
        });
        await ensureChartOfAccounts(tx);
        const expenseAccount = await tx.chartAccount.findFirst({
          where: { code: "6070", isActive: true },
          select: { id: true }
        });
        if (!expenseAccount) throw Object.assign(new Error("حساب هزینه‌های متفرقه فعال نیست."), { status: 409 });
        await createJournalEntry(tx, {
          sourceType: "CHEQUE_EXPENSE_ACCOUNTING",
          sourceId: expense.id,
          occurredAt: settledAt,
          description: "ثبت هزینه پرداختی چک " + req.params.id,
          recordedById: req.staff.id,
          lines: [
            { accountId: expenseAccount.id, debit: expense.amount, credit: 0n },
            { accountId: await linkedCashChartId(tx, expenseCashAccountId), debit: 0n, credit: expense.amount }
          ]
        });
      }

      return tx.chequeExpense.findUnique({ where: { id: expense.id } });
    }, { isolationLevel: "Serializable" });

    return res.json({
      expense: { ...result, amount: result.amount.toString() }
    });
  })
);

app.get("/admin/cheques/summary",
  requireAuth,
  allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const now = new Date();

    const grouped = await prisma.chequeRecord.groupBy({
      by: ["status"],
      _count: { _all: true },
      _sum: { amount: true }
    });

    const overdue = await prisma.chequeRecord.aggregate({
      where: {
        status: { in: ["REGISTERED", "PRESENTED"] },
        dueDate: { lt: now }
      },
      _count: { _all: true },
      _sum: { amount: true }
    });

    const dueSoon = await prisma.chequeRecord.aggregate({
      where: {
        status: { in: ["REGISTERED", "PRESENTED"] },
        dueDate: {
          gte: now,
          lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
        }
      },
      _count: { _all: true },
      _sum: { amount: true }
    });

    const summary = {
      total: { count: 0, amount: 0n },
      DUE_SOON: {
        count: dueSoon._count._all,
        amount: dueSoon._sum.amount ?? 0n
      },
      REGISTERED: { count: 0, amount: 0n },
      PRESENTED: { count: 0, amount: 0n },
      CLEARED: { count: 0, amount: 0n },
      BOUNCED: { count: 0, amount: 0n },
      REPLACED: { count: 0, amount: 0n },
      CANCELLED: { count: 0, amount: 0n },
      OVERDUE: {
        count: overdue._count._all,
        amount: overdue._sum.amount ?? 0n
      }
    };

    for (const item of grouped) {
      const count = item._count._all;
      const amount = item._sum.amount ?? 0n;

      summary.total.count += count;
      summary.total.amount += amount;

      summary[item.status] = { count, amount };
    }

    const serialize = value => ({
      count: value.count,
      amount: value.amount.toString()
    });

    const output = {};
    for (const [key, value] of Object.entries(summary)) {
      output[key] = serialize(value);
    }

    res.json({
      generatedAt: now,
      summary: output
    });
  })
);


app.get("/admin/cheques/follow-up",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const now = new Date();
    const nextSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const activeStatuses = ["REGISTERED", "PRESENTED"];

    const include = {
      customer: { select: { id: true, fullName: true, mobile: true } },
      order: { select: { id: true, orderNumber: true } }
    };

    const [overdue, dueSoon] = await Promise.all([
      prisma.chequeRecord.findMany({
        where: { status: { in: activeStatuses }, dueDate: { lt: now } },
        include,
        orderBy: { dueDate: "asc" }
      }),
      prisma.chequeRecord.findMany({
        where: {
          status: { in: activeStatuses },
          dueDate: { gte: now, lte: nextSevenDays }
        },
        include,
        orderBy: { dueDate: "asc" }
      })
    ]);

    const serialize = rows => rows.map(cheque => ({
      id: cheque.id,
      chequeNumber: cheque.chequeNumber,
      bankName: cheque.bankName,
      amount: cheque.amount.toString(),
      dueDate: cheque.dueDate,
      status: cheque.status,
      customer: cheque.customer,
      order: cheque.order
    }));

    res.json({
      overdue: serialize(overdue),
      dueSoon: serialize(dueSoon)
    });
  })
);


// Cheque follow-up history

// Cheque follow-up tasks: overdue and today (Iran time)

// Mark a cheque follow-up task as completed
app.patch("/admin/cheques/follow-ups/:id/complete",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const result = await prisma.chequeFollowUp.updateMany({
      where: {
        id: req.params.id,
        completedAt: null
      },
      data: {
        completedAt: new Date(),
        completedById: req.staff.id
      }
    });

    if (result.count !== 1) {
      const existing = await prisma.chequeFollowUp.findUnique({
        where: { id: req.params.id },
        select: { id: true, completedAt: true }
      });

      if (!existing) {
        throw Object.assign(new Error("یادآوری پیگیری پیدا نشد."), {
          status: 404
        });
      }

      throw Object.assign(new Error("این یادآوری قبلاً تکمیل شده است."), {
        status: 409
      });
    }

    const row = await prisma.chequeFollowUp.findUnique({
      where: { id: req.params.id },
      include: {
        completedBy: { select: { id: true, name: true } }
      }
    });

    res.json({
      ...row,
      completedBy: row.completedBy
        ? { id: row.completedBy.id, name: row.completedBy.name }
        : null
    });
  })
);


// Automatic cheque due-date alerts
app.get("/admin/cheques/due-alerts",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());

    const getPart = type => parts.find(x => x.type === type)?.value;
    const todayKey = `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
    const today = new Date(todayKey + "T00:00:00.000Z");
    const end = new Date(today);
    end.setUTCDate(end.getUTCDate() + 8);

    const rows = await prisma.chequeRecord.findMany({
      where: {
        status: { in: ["REGISTERED", "PRESENTED"] },
        dueDate: { lt: end }
      },
      include: {
        customer: { select: { id: true, fullName: true, mobile: true } },
        order: { select: { id: true, orderNumber: true } }
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }]
    });

    const alerts = {
      OVERDUE: [],
      TODAY: [],
      DAYS_1_3: [],
      DAYS_4_7: []
    };

    for (const cheque of rows) {
      const dueKey = new Date(cheque.dueDate).toISOString().slice(0, 10);
      const due = new Date(dueKey + "T00:00:00.000Z");
      const days = Math.round((due - today) / 86400000);

      let bucket = null;
      if (days < 0) bucket = "OVERDUE";
      else if (days === 0) bucket = "TODAY";
      else if (days <= 3) bucket = "DAYS_1_3";
      else if (days <= 7) bucket = "DAYS_4_7";

      if (bucket) {
        alerts[bucket].push({
          ...cheque,
          amount: cheque.amount.toString(),
          dueDate: dueKey
        });
      }
    }

    res.json({
      today: todayKey,
      alerts,
      total: Object.values(alerts).reduce((sum, items) => sum + items.length, 0)
    });
  })
);

app.get("/admin/cheques/follow-ups/tasks",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date());

    const datePart = type => parts.find(p => p.type === type)?.value;
    const today = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;

    const start = new Date(`${today}T00:00:00+03:30`);
    const tomorrow = new Date(start.getTime() + 24 * 60 * 60 * 1000);

    const rows = await prisma.chequeFollowUp.findMany({
      where: {
        nextActionAt: { not: null, lt: tomorrow },
        completedAt: null,
        cheque: {
          status: { in: ["REGISTERED", "PRESENTED", "BOUNCED"] }
        }
      },
      include: {
        cheque: {
          include: {
            customer: { select: { id: true, fullName: true, mobile: true } },
            order: { select: { id: true, orderNumber: true } }
          }
        },
        recordedBy: { select: { id: true, name: true } }
      },
      orderBy: [{ nextActionAt: "asc" }, { createdAt: "desc" }]
    });

    const overdue = [];
    const todayTasks = [];

    for (const row of rows) {
      const item = {
        ...row,
        cheque: row.cheque ? {
          ...row.cheque,
          amount: row.cheque.amount.toString(),
          customer: row.cheque.customer,
          order: row.cheque.order
        } : null,
        recordedBy: row.recordedBy
          ? { id: row.recordedBy.id, name: row.recordedBy.name }
          : null
      };

      if (row.nextActionAt < start) overdue.push(item);
      else todayTasks.push(item);
    }

    res.json({
      timezone: "Asia/Tehran",
      today,
      overdue,
      todayTasks
    });
  })
);

app.get("/admin/cheques/:id/follow-ups",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const cheque = await prisma.chequeRecord.findUnique({
      where: { id: req.params.id },
      select: { id: true }
    });

    if (!cheque) {
      throw Object.assign(new Error("چک پیدا نشد."), { status: 404 });
    }

    const rows = await prisma.chequeFollowUp.findMany({
      where: { chequeId: cheque.id },
      include: {
        recordedBy: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: "desc" }
    });

    res.json(rows.map(row => ({
      ...row,
      recordedBy: row.recordedBy
        ? { id: row.recordedBy.id, name: row.recordedBy.name }
        : null
    })));
  })
);

app.post("/admin/cheques/:id/follow-ups",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const bodySchema = z.object({
      method: z.enum(["CALL", "IN_PERSON", "MESSAGE", "OTHER"]),
      result: z.enum([
        "REACHED", "NO_ANSWER", "PROMISED",
        "PAYMENT_MADE", "DISPUTE", "OTHER"
      ]),
      note: z.string().trim().min(1).max(2000),
      nextActionAt: z.string().datetime().nullable().optional()
    }).strict();

    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw Object.assign(new Error("اطلاعات پیگیری معتبر نیست."), {
        status: 400
      });
    }

    const cheque = await prisma.chequeRecord.findUnique({
      where: { id: req.params.id },
      select: { id: true }
    });

    if (!cheque) {
      throw Object.assign(new Error("چک پیدا نشد."), { status: 404 });
    }

    const nextActionAt = parsed.data.nextActionAt
      ? new Date(parsed.data.nextActionAt)
      : null;

    if (nextActionAt && Number.isNaN(nextActionAt.getTime())) {
      throw Object.assign(new Error("تاریخ اقدام بعدی معتبر نیست."), {
        status: 400
      });
    }

    const row = await prisma.chequeFollowUp.create({
      data: {
        chequeId: cheque.id,
        method: parsed.data.method,
        result: parsed.data.result,
        note: parsed.data.note,
        nextActionAt,
        recordedById: req.staff.id
      },
      include: {
        recordedBy: { select: { id: true, name: true } }
      }
    });

    res.status(201).json({
      ...row,
      recordedBy: row.recordedBy
        ? { id: row.recordedBy.id, name: row.recordedBy.name }
        : null
    });
  })
);


// Unified customer account activity: payments and cheque instruments.

// Admin customer directory with name/mobile search.
app.get("/admin/customers", requireAuth, allowRoles("OWNER", "SELLER", "ORDER_MANAGER"), async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().slice(0, 100);

    const where = q ? {
      OR: [
        { name: { contains: q } },
        { mobile: { contains: q } }
      ]
    } : {};

    const customers = await prisma.customer.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        mobile: true,
        createdAt: true
      },
      orderBy: { createdAt: "desc" },
      take: 100
    });

    return res.json({
      customers,
      count: customers.length,
      limit: 100,
      search: q || null
    });
  } catch (error) {
    console.error("admin customer directory error:", error);
    return res.status(500).json({ error: "دریافت فهرست مشتریان ناموفق بود." });
  }
});

app.get("/admin/customers/:id/statement", requireAuth, allowRoles("OWNER", "SELLER", "ORDER_MANAGER"), async (req, res) => {
  try {
    const customerId = String(req.params.id || "").trim();
    if (!customerId) {
      return res.status(400).json({ error: "شناسه مشتری معتبر نیست." });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, fullName: true, mobile: true }
    });

    if (!customer) {
      return res.status(404).json({ error: "مشتری پیدا نشد." });
    }

    const [payments, cheques, orders] = await Promise.all([
      prisma.paymentRecord.findMany({
        where: { customerId },
        include: {
          order: { select: { id: true, orderNumber: true } },
          cheque: { select: { id: true, chequeNumber: true, status: true } },
          chequeExpense: {
            select: {
              id: true, title: true, category: true,
              amount: true, status: true, chequeId: true
            }
          }
        },
        orderBy: { createdAt: "desc" }
      }),
      prisma.chequeRecord.findMany({
        where: { customerId },
        include: {
          order: { select: { id: true, orderNumber: true } },
          paymentRecord: { select: { id: true, status: true, amount: true } },
          replacementOf: { select: { id: true, chequeNumber: true } },
          expenses: {
            include: {
              recoveryPayment: {
                select: {
                  id: true, amount: true, method: true, status: true,
                  reference: true, receivedAt: true, confirmedAt: true
                }
              }
            }
          }
        },
        orderBy: { createdAt: "desc" }
      })
    ,
        prisma.order.findMany({
          where: { customerId },
          select: {
            id: true,
            orderNumber: true,
            status: true,
            paymentStatus: true,
            paymentMethod: true,
            pricingType: true,
            creditStatus: true,
            chequeMonths: true,
            downPaymentAmount: true,
            chequeAmount: true,
            chequeDueDate: true,
            totalAmount: true,
            createdAt: true
          },
          orderBy: { createdAt: "desc" },
          take: 100
        })
]);

    const paymentEvents = payments.map(item => ({
      id: item.id,
      kind: "PAYMENT",
      type: item.type,
      method: item.method,
      status: item.status,
      amount: item.amount.toString(),
      reference: item.reference || null,
      note: item.note || null,
      createdAt: item.createdAt,
      receivedAt: item.receivedAt,
      confirmedAt: item.confirmedAt,
      order: item.order || null,
      cheque: item.cheque || null,
      chequeExpense: item.chequeExpense ? {
        id: item.chequeExpense.id,
        title: item.chequeExpense.title,
        category: item.chequeExpense.category,
        amount: item.chequeExpense.amount.toString(),
        status: item.chequeExpense.status,
        chequeId: item.chequeExpense.chequeId
      } : null,
      countsAsConfirmedReceipt: item.status === "CONFIRMED" && item.type !== "REFUND" && !item.chequeExpenseId
    }));

    const chequeEvents = cheques.map(item => ({
      id: item.id,
      kind: "CHEQUE",
      chequeNumber: item.chequeNumber,
      bankName: item.bankName,
      issuerName: item.issuerName,
      status: item.status,
      amount: item.amount.toString(),
      dueDate: item.dueDate,
      note: item.note || null,
      createdAt: item.createdAt,
      order: item.order || null,
      replacementOf: item.replacementOf || null,
      linkedPayment: item.paymentRecord ? {
        id: item.paymentRecord.id,
        status: item.paymentRecord.status,
        amount: item.paymentRecord.amount.toString()
      } : null,
      recoveredExpenses: (item.expenses || []).map(expense => ({
        id: expense.id,
        title: expense.title,
        category: expense.category,
        amount: expense.amount.toString(),
        status: expense.status,
        recoveryPayment: expense.recoveryPayment ? {
          id: expense.recoveryPayment.id,
          amount: expense.recoveryPayment.amount.toString(),
          method: expense.recoveryPayment.method,
          status: expense.recoveryPayment.status,
          reference: expense.recoveryPayment.reference,
          receivedAt: expense.recoveryPayment.receivedAt,
          confirmedAt: expense.recoveryPayment.confirmedAt
        } : null
      })),
      countsAsConfirmedReceipt: false
    }));

    const [completedReturns, creditEntries] = await Promise.all([
      prisma.customerReturn.findMany({
        where: { customerId: customer.id, status: "COMPLETED" },
        select: {
          id: true, returnNumber: true, orderId: true,
          status: true, decision: true, reason: true, note: true,
          refundAmount: true, storeCreditAmount: true,
          createdAt: true, completedAt: true,
          order: { select: { orderNumber: true } }
        }
      }),
      prisma.customerCreditEntry.findMany({
        where: { customerId: customer.id },
        select: {
          id: true, entryType: true, amount: true,
          description: true, sourceType: true, sourceId: true, createdAt: true
        }
      })
    ]);

    const { calculateCustomerOrderBalance } =
      await import("./customer-order-balance.js");

    const accountBalance = calculateCustomerOrderBalance({
      orders,
      payments,
      returns: completedReturns,
      creditEntries
    });

    const events = [...paymentEvents, ...chequeEvents].sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return res.json({
      accountBalance,
      returns: completedReturns.map(item => ({
        ...item,
        refundAmount: item.refundAmount.toString(),
        storeCreditAmount: item.storeCreditAmount.toString()
      })),
      creditEntries: creditEntries.map(item => ({
        ...item,
        amount: item.amount.toString()
      })),
      customer,
      totals: {
        paymentRecords: payments.length,
        chequeRecords: cheques.length,
        confirmedReceipts: payments.filter(item => item.status === "CONFIRMED" && item.type !== "REFUND" && !item.chequeExpenseId)
          .reduce((sum, item) => sum + item.amount, 0n).toString(),
        confirmedRefunds: payments
          .filter(item => item.status === "CONFIRMED" && item.type === "REFUND")
          .reduce((sum, item) => sum + item.amount, 0n).toString()
      },
      orders: orders.map(item => ({
        ...item,
        totalAmount: item.totalAmount.toString(),
        downPaymentAmount: item.downPaymentAmount.toString(),
        chequeAmount: item.chequeAmount.toString()
      })),
      openCheques: chequeEvents.filter(item =>
        ["REGISTERED", "PRESENTED", "BOUNCED"].includes(item.status)
      ),
      events
    });
  } catch (error) {
    console.error("customer statement error:", error);
    return res.status(500).json({ error: "دریافت صورتحساب مشتری ناموفق بود." });
  }
});

app.get("/admin/cheques",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const where = {};
    if (req.query.status) {
      const parsed = z.enum([
        "REGISTERED", "PRESENTED", "CLEARED",
        "BOUNCED", "REPLACED", "CANCELLED"
      ]).safeParse(req.query.status);
      if (!parsed.success) {
        throw Object.assign(new Error("وضعیت چک معتبر نیست."), { status: 400 });
      }
      where.status = parsed.data;
    }
    if (req.query.customerId) where.customerId = String(req.query.customerId);

    const rows = await prisma.chequeRecord.findMany({
      where,
      include: {
        customer: true,
        order: { select: { id: true, orderNumber: true } },
        replacementOf: { select: { id: true, chequeNumber: true, status: true } },
        replacements: { select: { id: true, chequeNumber: true, status: true } },
        statusHistory: {
          orderBy: { createdAt: "desc" },
          include: { changedBy: { select: { id: true, name: true } } }
        }
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }]
    });

    res.json(rows.map(c => ({
      ...c,
      amount: c.amount.toString(),
      customer: c.customer ? {
        id: c.customer.id,
        name: c.customer.name,
        mobile: c.customer.mobile
      } : null,
      statusHistory: c.statusHistory.map(h => ({
        ...h,
        changedBy: h.changedBy ? {
          id: h.changedBy.id,
          name: h.changedBy.name
        } : null
      }))
    })));
  })
);

app.post("/admin/cheques",
  requireAuth,
  allowRoles("OWNER", "SELLER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = z.object({
      customerId: z.string().min(1),
      orderId: z.string().min(1).optional().nullable(),
      chequeNumber: z.string().trim().min(1).max(80),
      bankName: z.string().trim().min(1).max(120),
      issuerName: z.string().trim().min(1).max(160),
      amount: z.string().regex(/^[1-9]\d{0,17}$/),
      dueDate: z.coerce.date(),
      note: z.string().trim().max(1000).optional().nullable(),
      replacementOfId: z.string().min(1).optional().nullable()
    }).strict().parse(req.body);

    const result = await prisma.$transaction(async tx => {
      const customer = await tx.customer.findUnique({
        where: { id: body.customerId },
        select: { id: true }
      });

      if (!customer) {
        throw Object.assign(new Error("مشتری پیدا نشد."), { status: 404 });
      }

      let order = null;

      if (body.orderId) {
        order = await tx.order.findUnique({
          where: { id: body.orderId }
        });

        if (!order || order.customerId !== body.customerId) {
          throw Object.assign(
            new Error("سفارش با مشتری انتخاب‌شده مطابقت ندارد."),
            { status: 400 }
          );
        }

        if (
          order.paymentMethod !== "CHEQUE" ||
          !order.chequeAmount ||
          order.chequeAmount <= 0n
        ) {
          throw Object.assign(
            new Error("این سفارش مبلغ چک معتبر و روش پرداخت چکی ندارد."),
            { status: 409 }
          );
        }

        if (order.creditStatus !== "APPROVED") {
          throw Object.assign(
            new Error("ثبت چک فقط برای سفارش دارای تأیید نهایی اعتبار مجاز است."),
            { status: 409 }
          );
        }

        if (BigInt(body.amount) !== order.chequeAmount) {
          throw Object.assign(
            new Error("مبلغ چک باید دقیقاً برابر مبلغ چک مصوب سفارش باشد."),
            { status: 409 }
          );
        }

        if (!order.chequeDueDate) {
          throw Object.assign(
            new Error("تاریخ سررسید مصوب سفارش ثبت نشده است."),
            { status: 409 }
          );
        }

        const approvedDate = new Date(order.chequeDueDate);
        const submittedDate = new Date(body.dueDate);

        const sameDay =
          approvedDate.getUTCFullYear() === submittedDate.getUTCFullYear() &&
          approvedDate.getUTCMonth() === submittedDate.getUTCMonth() &&
          approvedDate.getUTCDate() === submittedDate.getUTCDate();

        if (!sameDay) {
          throw Object.assign(
            new Error("تاریخ چک باید با سررسید مصوب سفارش یکسان باشد."),
            { status: 409 }
          );
        }
      }


      // جلوگیری از ثبت دوباره شماره چک در همان بانک
      const normalizeChequeNumber = value =>
        String(value || "")
          .normalize("NFKC")
          .replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
          .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
          .replace(/[\s-]+/g, "")
          .trim();

      const normalizeBankName = value =>
        String(value || "")
          .normalize("NFKC")
          .trim()
          .replace(/\s+/g, " ")
          .toLocaleLowerCase();

      const submittedNumber = normalizeChequeNumber(body.chequeNumber);
      const submittedBank = normalizeBankName(body.bankName);

      const existingIdentities = await tx.chequeRecord.findMany({
        select: {
          id: true,
          chequeNumber: true,
          bankName: true
        }
      });

      const duplicateCheque = existingIdentities.find(item =>
        normalizeChequeNumber(item.chequeNumber) === submittedNumber &&
        normalizeBankName(item.bankName) === submittedBank
      );

      if (duplicateCheque) {
        throw Object.assign(
          new Error("شماره و بانک این چک قبلاً ثبت شده است؛ برای حفظ سوابق، ثبت مجدد آن مجاز نیست."),
          { status: 409 }
        );
      }

      let replacedCheque = null;

      if (body.replacementOfId) {
        replacedCheque = await tx.chequeRecord.findUnique({
          where: { id: body.replacementOfId }
        });

        if (
          !replacedCheque ||
          replacedCheque.customerId !== body.customerId ||
          replacedCheque.status !== "BOUNCED" ||
          (replacedCheque.orderId || null) !== (body.orderId || null)
        ) {
          throw Object.assign(
            new Error("چک جایگزین باید مربوط به چک برگشتی همان مشتری و همان سفارش باشد."),
            { status: 409 }
          );
        }

        if (BigInt(body.amount) !== replacedCheque.amount) {
          throw Object.assign(
            new Error("مبلغ چک جایگزین باید دقیقاً برابر مبلغ چک برگشتی قبلی باشد."),
            { status: 409 }
          );
        }

        const alreadyReplaced = await tx.chequeRecord.findFirst({
          where: { replacementOfId: replacedCheque.id }
        });

        if (alreadyReplaced) {
          throw Object.assign(
            new Error("برای این چک قبلاً چک جایگزین ثبت شده است."),
            { status: 409 }
          );
        }
      }

      if (order) {
        const existingCount = await tx.chequeRecord.count({
          where: {
            orderId: order.id,
            status: {
              in: ["REGISTERED", "PRESENTED", "CLEARED", "BOUNCED"]
            },
            ...(replacedCheque ? { id: { not: replacedCheque.id } } : {})
          }
        });

        if (existingCount > 0) {
          throw Object.assign(
            new Error("برای این سفارش قبلاً چک ثبت شده است؛ فقط مسیر جایگزینی چک برگشتی مجاز است."),
            { status: 409 }
          );
        }
      }

      const cheque = await tx.chequeRecord.create({
        data: {
          customerId: body.customerId,
          orderId: body.orderId || null,
          chequeNumber: body.chequeNumber,
          bankName: body.bankName,
          issuerName: body.issuerName,
          amount: BigInt(body.amount),
          dueDate: body.dueDate,
          status: "REGISTERED",
          note: body.note || null,
          replacementOfId: body.replacementOfId || null,
          recordedById: req.staff.id
        }
      });

      await tx.chequeStatusHistory.create({
        data: {
          chequeId: cheque.id,
          fromStatus: null,
          toStatus: "REGISTERED",
          note: body.replacementOfId
            ? "ثبت چک جایگزین"
            : "ثبت اولیه چک",
          changedById: req.staff.id
        }
      });

      if (!order && !replacedCheque && cheque.customerId) {
        await ensureChartOfAccounts(tx);
        const accounts = await tx.chartAccount.findMany({
          where: { code: { in: ["1030", "1100"] }, isActive: true },
          select: { id: true, code: true }
        });
        const byCode = new Map(accounts.map(x => [x.code, x.id]));
        if (!byCode.has("1030") || !byCode.has("1100")) {
          throw Object.assign(new Error("حساب چک دریافتنی یا مطالبات مشتری فعال نیست."), { status: 409 });
        }
        await createJournalEntry(tx, {
          sourceType: "CHEQUE_RECEIPT",
          sourceId: cheque.id,
          occurredAt: new Date(),
          description: `دریافت چک بابت تسویه حساب مشتری ${cheque.chequeNumber}`,
          recordedById: req.staff.id,
          lines: [
            { accountId: byCode.get("1030"), debit: cheque.amount, credit: 0n,
              description: "چک دریافتنی" },
            { accountId: byCode.get("1100"), debit: 0n, credit: cheque.amount,
              description: "کاهش مطالبات مشتری" }
          ]
        });
      }

      if (replacedCheque) {
        await ensureChartOfAccounts(tx);
        const accounts = await tx.chartAccount.findMany({
          where: { code: { in: ["1030", "1040"] }, isActive: true },
          select: { id: true, code: true }
        });
        const byCode = new Map(accounts.map(x => [x.code, x.id]));
        if (!byCode.has("1030") || !byCode.has("1040")) {
          throw Object.assign(new Error("حساب چک دریافتنی یا چک برگشتی فعال نیست."), { status: 409 });
        }
        await createJournalEntry(tx, {
          sourceType: "CHEQUE_REPLACEMENT",
          sourceId: cheque.id,
          occurredAt: new Date(),
          description: `ثبت چک جایگزین ${cheque.chequeNumber}`,
          recordedById: req.staff.id,
          lines: [
            { accountId: byCode.get("1030"), debit: cheque.amount, credit: 0n,
              description: "دریافت چک جایگزین" },
            { accountId: byCode.get("1040"), debit: 0n, credit: cheque.amount,
              description: "تسویه مانده چک برگشتی قبلی" }
          ]
        });
      }

      if (replacedCheque) {
        const changed = await tx.chequeRecord.updateMany({
          where: { id: replacedCheque.id, status: "BOUNCED" },
          data: {
            status: "REPLACED",
            reviewedById: req.staff.id
          }
        });

        if (changed.count !== 1) {
          throw Object.assign(
            new Error("چک قبلی هم‌زمان تغییر کرده است؛ عملیات لغو شد."),
            { status: 409 }
          );
        }

        await tx.chequeStatusHistory.create({
          data: {
            chequeId: replacedCheque.id,
            fromStatus: "BOUNCED",
            toStatus: "REPLACED",
            note: "ثبت چک جایگزین: " + cheque.id,
            changedById: req.staff.id
          }
        });
      }

      return {
        id: cheque.id,
        chequeNumber: cheque.chequeNumber,
        amount: cheque.amount.toString(),
        dueDate: cheque.dueDate,
        status: cheque.status,
        replacementOfId: cheque.replacementOfId
      };
    }, { isolationLevel: "Serializable" });

    res.status(201).json(result);
  })
);

app.patch("/admin/cheques/:id/status",
  requireAuth,
  allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = z.object({
      status: z.enum([
        "PRESENTED", "CLEARED", "BOUNCED", "CANCELLED"
      ]),
      note: z.string().trim().max(1000).optional().nullable()
    }).strict().parse(req.body);

    const result = await prisma.$transaction(async tx => {
      const cheque = await tx.chequeRecord.findUnique({
        where: { id: req.params.id }
      });
      if (!cheque) {
        throw Object.assign(new Error("چک پیدا نشد."), { status: 404 });
      }

      const allowed = {
        REGISTERED: ["PRESENTED", "CANCELLED"],
        PRESENTED: ["CLEARED", "BOUNCED", "CANCELLED"],
        BOUNCED: ["CANCELLED"],
        CLEARED: [],
        REPLACED: [],
        CANCELLED: []
      };

      if (!allowed[cheque.status]?.includes(body.status)) {
        throw Object.assign(
          new Error("تغییر وضعیت انتخاب‌شده مجاز نیست یا چک وضعیت نهایی دارد."),
          { status: 409 }
        );
      }

      const now = new Date();
      const changed = await tx.chequeRecord.updateMany({
        where: { id: cheque.id, status: cheque.status },
        data: {
          status: body.status,
          presentedAt: body.status === "PRESENTED" ? now : cheque.presentedAt,
          clearedAt: body.status === "CLEARED" ? now : cheque.clearedAt,
          bouncedAt: body.status === "BOUNCED" ? now : cheque.bouncedAt,
          reviewedById: req.staff.id,
          note: body.note || cheque.note
        }
      });

      if (changed.count !== 1) {
        throw Object.assign(
          new Error("وضعیت چک هم‌زمان توسط کاربر دیگری تغییر کرده است."),
          { status: 409 }
        );
      }

      await tx.chequeStatusHistory.create({
        data: {
          chequeId: cheque.id,
          fromStatus: cheque.status,
          toStatus: body.status,
          note: body.note || null,
          changedById: req.staff.id
        }
      });

      if (body.status === "BOUNCED") {
        await ensureChartOfAccounts(tx);
        const accounts = await tx.chartAccount.findMany({
          where: { code: { in: ["1030", "1040"] }, isActive: true },
          select: { id: true, code: true }
        });
        const byCode = new Map(accounts.map(x => [x.code, x.id]));
        if (!byCode.has("1030") || !byCode.has("1040")) {
          throw Object.assign(new Error("حساب چک دریافتنی یا چک برگشتی فعال نیست."), { status: 409 });
        }
        await createJournalEntry(tx, {
          sourceType: "CHEQUE_BOUNCED",
          sourceId: cheque.id,
          occurredAt: now,
          description: `برگشت چک شماره ${cheque.chequeNumber}`,
          recordedById: req.staff.id,
          lines: [
            { accountId: byCode.get("1040"), debit: cheque.amount, credit: 0n,
              description: "انتقال به مطالبات چک برگشتی" },
            { accountId: byCode.get("1030"), debit: 0n, credit: cheque.amount,
              description: "خروج از چک‌های دریافتنی" }
          ]
        });
      }

      if (body.status === "CANCELLED") {
        const linkedOrder = cheque.orderId
          ? await tx.order.findUnique({
              where: { id: cheque.orderId },
              select: { status: true }
            })
          : null;

        let debitCode = null;
        let creditCode = null;

        if (cheque.replacementOfId) {
          debitCode = "1040";
          creditCode = "1030";
        } else if (cheque.status === "BOUNCED") {
          debitCode = "1100";
          creditCode = "1040";
        } else if (
          linkedOrder?.status === "DELIVERED" ||
          (!cheque.orderId && cheque.customerId)
        ) {
          debitCode = "1100";
          creditCode = "1030";
        }

        if (debitCode && creditCode) {
          await ensureChartOfAccounts(tx);
          await createJournalEntry(tx, {
            sourceType: "CHEQUE_CANCELLED",
            sourceId: cheque.id,
            occurredAt: now,
            description: `لغو چک ${cheque.chequeNumber}`,
            recordedById: req.staff.id,
            lines: [
              {
                accountCode: debitCode,
                debit: cheque.amount,
                credit: 0n,
                description: "بازگشت مانده به حساب مربوط"
              },
              {
                accountCode: creditCode,
                debit: 0n,
                credit: cheque.amount,
                description: "خروج از حساب چک"
              }
            ]
          });
        }
      }

      if (body.status === "CLEARED") {
        await tx.paymentRecord.create({
          data: {
            customerId: cheque.customerId,
            orderId: cheque.orderId || null,
            chequeId: cheque.id,
            type: cheque.orderId ? "ORDER_PAYMENT" : "ACCOUNT_SETTLEMENT",
            method: "CHEQUE",
            status: "CONFIRMED",
            amount: cheque.amount,
            reference: cheque.chequeNumber,
            note: body.note || ("وصول قطعی چک شماره " + cheque.chequeNumber),
            receivedAt: now,
            confirmedAt: now,
            recordedById: req.staff.id,
            confirmedById: req.staff.id
          }
        });

          const bankAccountId = await cashAccountForMethod(tx, "CHEQUE");
          await recordCashLedgerOnce(tx, {
            accountId: bankAccountId,
            entryType: "CHEQUE_CLEARANCE",
            amount: cheque.amount,
            occurredAt: now,
            description: "وصول قطعی چک شماره " + cheque.chequeNumber,
            reference: cheque.chequeNumber,
            sourceType: "CHEQUE_RECORD",
            sourceId: cheque.id,
        recordedById: req.staff.id
      });

          await ensureChartOfAccounts(tx);
          const accounts = await tx.chartAccount.findMany({
            where: { code: "1030", isActive: true },
            select: { id: true, code: true }
          });
          const byCode = new Map(accounts.map(a => [a.code, a.id]));
          if (!byCode.has("1030")) {
            throw Object.assign(
              new Error("حساب چک‌های دریافتنی در کدینگ فعال نیست."),
              { status: 409 }
            );
          }

          await createJournalEntry(tx, {
            sourceType: "CHEQUE_CLEARANCE",
            sourceId: cheque.id,
            occurredAt: now,
            description: `وصول چک شماره ${cheque.chequeNumber}`,
            recordedById: req.staff.id,
            lines: [
              {
                accountId: await linkedCashChartId(tx, bankAccountId),
                debit: cheque.amount,
                credit: 0n,
                description: "وصول چک به حساب بانکی"
              },
              {
                accountId: byCode.get("1030"),
                debit: 0n,
                credit: cheque.amount,
                description: "خروج از چک‌های دریافتنی"
              }
            ]
          });

      if (cheque.orderId) {
        const linkedOrder = await tx.order.findUnique({
          where: { id: cheque.orderId },
          select: { id: true, channel: true, totalAmount: true }
        });
        if (linkedOrder?.channel === "IN_STORE") {
          const paid = await tx.paymentRecord.aggregate({
            where: { orderId: linkedOrder.id, status: "CONFIRMED" },
            _sum: { amount: true }
          });
          if ((paid._sum.amount ?? 0n) >= linkedOrder.totalAmount) {
            await tx.order.updateMany({
              where: {
                id: linkedOrder.id,
                channel: "IN_STORE",
                paymentStatus: "UNPAID"
              },
              data: { paymentStatus: "PAID" }
            });
          }
        }
      }
    }
    return {
      id: cheque.id,
        fromStatus: cheque.status,
        status: body.status,
        amount: cheque.amount.toString(),
        updatedAt: now
      };
    }, { isolationLevel: "Serializable" });

    res.json(result);
  })
);

app.patch("/admin/orders/:id/credit-review",
  requireAuth,
  allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = z.object({
      decision: z.enum(["APPROVED", "REJECTED"]),
      chequeDueDate: z.coerce.date().optional().nullable(),
      note: z.string().trim().max(1000).optional().nullable()
    }).strict().superRefine((data, ctx) => {
      if (data.decision === "APPROVED" &&
          (!(data.chequeDueDate instanceof Date) ||
           Number.isNaN(data.chequeDueDate.getTime()) ||
           data.chequeDueDate <= new Date())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["chequeDueDate"],
          message: "برای تأیید اعتبار، تاریخ سررسید معتبر و آینده لازم است."
        });
      }
    }).parse(req.body);

    const result = await prisma.$transaction(async tx => {
      const order = await tx.order.findUnique({
        where: { id: req.params.id },
        include: {
          items: {
            include: {
              inventoryUnits: { select: { id: true, status: true } }
            }
          }
        }
      });

      if (!order) {
        throw Object.assign(new Error("سفارش پیدا نشد."), { status: 404 });
      }

      if (order.pricingType !== "RETAIL_CREDIT" ||
          order.paymentMethod !== "CHEQUE") {
        throw Object.assign(
          new Error("این مسیر فقط برای سفارش اعتباری خرده‌فروشی است."),
          { status: 409 }
        );
      }

      if (order.creditStatus !== "PENDING_REVIEW") {
        throw Object.assign(
          new Error("این پرونده قبلاً بررسی شده یا دیگر در انتظار بررسی نیست."),
          { status: 409 }
        );
      }

      if (order.status !== "PENDING_REVIEW") {
        throw Object.assign(
          new Error("فقط سفارش در انتظار بررسی اعتبار قابل تصمیم‌گیری است."),
          { status: 409 }
        );
      }

      if (body.decision === "REJECTED" &&
          order.paymentStatus !== "UNPAID") {
        throw Object.assign(
          new Error("برای رد این سفارش ابتدا باید وضعیت پرداخت و بازپرداخت آن بررسی شود."),
          { status: 409 }
        );
      }

      if (body.decision === "REJECTED") {
        const confirmedDeposits = await tx.paymentRecord.aggregate({
          where: {
            orderId: order.id,
            type: "DOWN_PAYMENT",
            status: "CONFIRMED"
          },
          _sum: { amount: true }
        });

        if ((confirmedDeposits._sum.amount ?? 0n) > 0n) {
          throw Object.assign(
            new Error("برای این سفارش پیش‌پرداخت دریافت شده است؛ تا زمان ایجاد و ثبت بازپرداخت، رد سفارش مجاز نیست."),
            { status: 409 }
          );
        }
      }

      if (body.decision === "APPROVED") {
        const paid = await tx.paymentRecord.aggregate({
          where: {
            orderId: order.id,
            type: "DOWN_PAYMENT",
            status: "CONFIRMED"
          },
          _sum: { amount: true }
        });

        const confirmedDownPayment = paid._sum.amount ?? 0n;

        if (confirmedDownPayment < order.downPaymentAmount) {
          throw Object.assign(
            new Error("تا زمان ثبت و تأیید کامل پیش‌پرداخت ۳۳ درصدی، تأیید اعتبار سفارش مجاز نیست."),
            { status: 409 }
          );
        }
      }

      const changed = await tx.order.updateMany({
        where: {
          id: order.id,
          status: "PENDING_REVIEW",
          creditStatus: "PENDING_REVIEW"
        },
        data: {
          creditStatus: body.decision,
          status: body.decision === "REJECTED"
            ? "CANCELLED"
            : "PENDING_REVIEW",
          chequeDueDate: body.decision === "APPROVED"
            ? body.chequeDueDate
            : null,
          creditReviewedAt: new Date(),
          creditReviewNote: body.note || null,
          creditReviewedById: req.staff.id
        }
      });

      if (changed.count !== 1) {
        throw Object.assign(
          new Error("پرونده هم‌زمان توسط کاربر دیگری بررسی شده است."),
          { status: 409 }
        );
      }

      if (body.decision === "REJECTED") {
        await releaseReservedStoreCredit(tx,order,"رد درخواست اعتبار");
        await releaseReservedReferralCredit(tx,order,"رد درخواست اعتبار");
        await tx.paymentRecord.updateMany({
          where: {
            orderId: order.id,
            type: "DOWN_PAYMENT",
            status: "PENDING"
          },
          data: {
            status: "REJECTED"
          }
        });

        for (const item of order.items) {
          if (item.inventoryUnits.length) {
            const ids = item.inventoryUnits.map(unit => unit.id);

            const released = await tx.inventoryUnit.updateMany({
              where: {
                id: { in: ids },
                status: "RESERVED",
                orderItemId: item.id
              },
              data: {
                status: "IN_STOCK",
                orderItemId: null
              }
            });

            if (released.count !== ids.length) {
              throw Object.assign(
                new Error("آزادسازی دستگاه‌های سفارش ردشده کامل نشد؛ عملیات لغو شد."),
                { status: 409 }
              );
            }

            await tx.inventoryUnitHistory.createMany({
              data: ids.map(inventoryUnitId => ({
                inventoryUnitId,
                action: "RELEASED",
                fromStatus: "RESERVED",
                toStatus: "IN_STOCK",
                actorType: "STAFF",
                actorId: req.staff.id,
                details: {
                  orderNumber: order.orderNumber,
                  reason: "CREDIT_REJECTED"
                }
              }))
            });
          }

          if (item.supplierInvoiceItemId) {
            await tx.supplierInvoiceItem.updateMany({
              where: {
                id: item.supplierInvoiceItemId,
                remainingQuantity: { not: null }
              },
              data: {
                remainingQuantity: { increment: item.quantity },
                remainingLandedCost: {
                  increment: item.totalCostSnapshot ?? 0n
                }
              }
            });
          }

          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stockQuantity: { increment: item.quantity } }
          });

          await tx.stockMovement.create({
            data: {
              variantId: item.variantId,
              type: "IN",
              quantity: item.quantity,
              reason: `بازگشت موجودی سفارش اعتباری ردشده ${order.orderNumber}`
            }
          });
        }
      }

      return {
        id: order.id,
        orderNumber: order.orderNumber,
        status: body.decision === "REJECTED" ? "CANCELLED" : order.status,
        creditStatus: body.decision,
        chequeDueDate: body.decision === "APPROVED"
          ? body.chequeDueDate
          : null,
        downPaymentAmount: order.downPaymentAmount.toString(),
        chequeAmount: order.chequeAmount.toString(),
        creditReviewNote: body.note || null
      };
    }, { isolationLevel: "Serializable" });

    res.json({
      ...result,
      message: result.creditStatus === "APPROVED"
        ? "اعتبار سفارش تأیید و تاریخ چک ثبت شد."
        : "درخواست اعتبار سفارش رد شد."
    });
  })
);

app.patch("/admin/orders/:id/shipping", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const body = z.object({
    trackingCode: z.string().trim().min(3).max(120)
  }).strict().parse(req.body);
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    select: { id: true, status: true, shippingMethod: true }
  });
  if (!order) throw Object.assign(new Error("سفارش پیدا نشد."), { status: 404 });
  if (!order.shippingMethod) throw Object.assign(new Error("روش ارسال این سفارش ثبت نشده است."), { status: 409 });
  if (!["PREPARING", "SHIPPED"].includes(order.status)) {
    throw Object.assign(new Error("ثبت یا ویرایش کد رهگیری فقط هنگام آماده‌سازی یا پس از ارسال مجاز است."), { status: 409 });
  }
  const updated = await prisma.order.updateMany({
    where: { id: order.id, status: order.status, shippingMethod: order.shippingMethod },
    data: { shippingTrackingCode: body.trackingCode }
  });
  if (updated.count !== 1) throw Object.assign(new Error("سفارش هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."), { status: 409 });
  res.json({ success: true, trackingCode: body.trackingCode });
}));

app.patch("/admin/orders/:id/status", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const body = z.object({ status: z.enum(["CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"]) }).parse(req.body);

  const result = await prisma.$transaction(async tx => {
    const order = await tx.order.findUnique({
      where: { id: req.params.id },
      include: {
        payments: {
          where: { type: "DOWN_PAYMENT", status: "CONFIRMED" },
          select: { amount: true }
        },

        items: {
          include: {
            inventoryUnits: { select: { id: true, status: true } }
          }
        }
      }
    });

    if (!order) throw Object.assign(new Error("سفارش پیدا نشد."), { status: 404 });

    if (body.status === "SHIPPED" && !order.shippingTrackingCode?.trim()) {
      throw Object.assign(new Error("پیش از ثبت ارسال، کد رهگیری شرکت حمل را وارد کنید."), { status: 409 });
    }

    if (body.status === "CONFIRMED" &&
        order.creditStatus === "PENDING_REVIEW") {
      throw Object.assign(
        new Error("ابتدا باید اعتبار خرده‌فروشی و تاریخ چک توسط مدیر تأیید شود."),
        { status: 409 }
      );
    }

    if (body.status === "CONFIRMED" &&
        order.paymentMethod === "CHEQUE" &&
        (!order.chequeDueDate || order.chequeAmount <= 0n ||
         order.creditStatus !== "APPROVED")) {
      throw Object.assign(
        new Error("اطلاعات اعتبار و سررسید چک این سفارش کامل یا تأییدشده نیست."),
        { status: 409 }
      );
    }
    const fullyCreditFunded = BigInt(order.storeCreditApplied||0n) + BigInt(order.referralCreditApplied||0n) >= BigInt(order.totalAmount||0n);
    if (body.status === "CANCELLED" && order.paymentStatus !== "UNPAID" && !fullyCreditFunded) {
      throw Object.assign(new Error("لغو سفارش پرداخت‌شده تا زمان فعال‌شدن سیستم بازپرداخت مجاز نیست."), { status: 409 });
    }

    if (["CANCELLED", "DELIVERED", "EXPIRED"].includes(order.status)) {
      throw Object.assign(new Error("وضعیت این سفارش دیگر قابل تغییر نیست."), { status: 409 });
    }

    if (body.status === "CANCELLED" && order.status === "SHIPPED") {
      throw Object.assign(new Error("سفارش ارسال‌شده را نمی‌توان از این مسیر لغو کرد."), { status: 409 });
    }

    const allowed = {
      PENDING_REVIEW: ["CONFIRMED", "CANCELLED"],
      CONFIRMED: ["PREPARING", "CANCELLED"],
      PREPARING: ["SHIPPED", "CANCELLED"],
      SHIPPED: ["DELIVERED"],
      DELIVERED: [],
      CANCELLED: [],
      EXPIRED: []
    };

    if (!allowed[order.status]?.includes(body.status)) {
      throw Object.assign(new Error("تغییر وضعیت انتخاب‌شده مجاز نیست."), { status: 409 });
    }

    const deliveredAt = body.status === "DELIVERED" ? new Date() : null;
    const changed = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: {
        status: body.status,
        ...(deliveredAt ? { deliveredAt } : {})
      }
    });

    if (changed.count !== 1) {
      throw Object.assign(new Error("وضعیت سفارش هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."), { status: 409 });
    }

    if (body.status === "DELIVERED") {
      await spendReservedReferralCredit(tx, order);
      const { syncReferralOrderReward } = await import("./club-referral-rewards.js");
      await syncReferralOrderReward(tx, {
        orderId: order.id,
        actorId: req.staff.id,
        eventType: "ORDER",
        eventId: order.id
      });
      const warrantyStart = new Date();

      for (const item of order.items) {
        let unitWarrantyStart = item.warrantyStartAt;
        let unitWarrantyEnd = item.warrantyEndAt;

        if (item.warrantyEnabled && item.warrantyMonths && !item.warrantyStartAt) {
          unitWarrantyStart = warrantyStart;
          unitWarrantyEnd = addCalendarMonthsClamped(
            warrantyStart,
            item.warrantyMonths
          );

          await tx.orderItem.updateMany({
            where: {
              id: item.id,
              warrantyEnabled: true,
              warrantyStartAt: null
            },
            data: {
              warrantyStartAt: unitWarrantyStart,
              warrantyEndAt: unitWarrantyEnd
            }
          });
        }

        if (item.inventoryUnits.length) {
          const ids = item.inventoryUnits.map(unit => unit.id);
          const sold = await tx.inventoryUnit.updateMany({
            where: { id: { in: ids }, status: "RESERVED", orderItemId: item.id },
            data: {
              status: "SOLD",
              warrantyStartAt: unitWarrantyStart || null,
              warrantyEndAt: unitWarrantyEnd || null
            }
          });

          if (sold.count !== ids.length) {
            throw Object.assign(
              new Error("وضعیت یکی از دستگاه‌های سفارش با وضعیت رزرو مطابقت ندارد؛ تحویل لغو شد."),
              { status: 409 }
            );
          }

          await tx.inventoryUnitHistory.createMany({
            data: ids.map(inventoryUnitId => ({
              inventoryUnitId,
              action: "SOLD",
              fromStatus: "RESERVED",
              toStatus: "SOLD",
              actorType: "STAFF",
              actorId: req.staff.id,
              details: { orderNumber: order.orderNumber }
            }))
          });

          if (unitWarrantyStart) {
            await tx.inventoryUnitHistory.createMany({
              data: ids.map(inventoryUnitId => ({
                inventoryUnitId,
                action: "WARRANTY_STARTED",
                fromStatus: "SOLD",
                toStatus: "SOLD",
                actorType: "STAFF",
                actorId: req.staff.id,
                details: {
                  orderNumber: order.orderNumber,
                  warrantyMonths: item.warrantyMonths,
                  warrantyStartAt: unitWarrantyStart.toISOString(),
                  warrantyEndAt: unitWarrantyEnd
                    ? unitWarrantyEnd.toISOString()
                    : null
                }
              }))
            });
          }
        }
      }
    }

    if (body.status === "CANCELLED") {
      await releaseReservedStoreCredit(tx,order,"لغو سفارش");
      await releaseReservedReferralCredit(tx,order,"لغو سفارش");
        for (const item of order.items) {
        if (item.inventoryUnits.length) {
          const ids = item.inventoryUnits.map(unit => unit.id);
          const released = await tx.inventoryUnit.updateMany({
            where: { id: { in: ids }, status: "RESERVED", orderItemId: item.id },
            data: {
              status: "IN_STOCK",
              orderItemId: null
            }
          });

          if (released.count !== ids.length) {
            throw Object.assign(
              new Error("آزادسازی دستگاه‌های رزروشده کامل نشد؛ لغو سفارش انجام نشد."),
              { status: 409 }
            );
          }

          await tx.inventoryUnitHistory.createMany({
            data: ids.map(inventoryUnitId => ({
              inventoryUnitId,
              action: "RELEASED",
              fromStatus: "RESERVED",
              toStatus: "IN_STOCK",
              actorType: "STAFF",
              actorId: req.staff.id,
              details: { orderNumber: order.orderNumber }
            }))
          });
        }

        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stockQuantity: { increment: item.quantity } }
        });

        if (item.supplierInvoiceItemId) {
          await tx.supplierInvoiceItem.updateMany({
            where: {
              id: item.supplierInvoiceItemId,
              remainingQuantity: { not: null }
            },
            data: {
                remainingQuantity: { increment: item.quantity },
                remainingLandedCost: {
                  increment: item.totalCostSnapshot ?? 0n
                }
              }
          });
        }

        await tx.stockMovement.create({
          data: {
            variantId: item.variantId,
            type: "IN",
            quantity: item.quantity,
            reason: `بازگشت موجودی سفارش لغوشده ${order.orderNumber}`
          }
        });
      }
    }


    if (body.status === "DELIVERED") {
      await ensureChartOfAccounts(tx);

      const advance = (order.payments || []).reduce(
        (sum, payment) => sum + BigInt(payment.amount), 0n
      );
      if (advance > order.totalAmount) {
        throw Object.assign(new Error("مجموع پیش‌پرداخت از مبلغ سفارش بیشتر است."), { status: 409 });
      }

      const appliedStoreCredit=BigInt(order.storeCreditApplied||0n);
      const appliedReferralCredit=BigInt(order.referralCreditApplied||0n);
      if(advance+appliedStoreCredit+appliedReferralCredit>order.totalAmount) throw Object.assign(new Error("مجموع پیش‌پرداخت و اعتبارها بیشتر از مبلغ سفارش است."),{status:409});
      const codes=["2020","1030","1100","2060","4010","4090","5010","1200"];
      const accounts = await tx.chartAccount.findMany({
        where: { code: { in: codes }, isActive: true },
        select: { id: true, code: true }
      });
      const byCode = new Map(accounts.map(a => [a.code, a.id]));
      for (const code of codes) {
        if (!byCode.has(code)) {
          throw Object.assign(new Error(`حساب پایه ${code} در کدینگ فعال نیست.`), { status: 409 });
        }
      }

      const remaining=order.totalAmount-advance-appliedStoreCredit-appliedReferralCredit;
      const chequePart = order.paymentMethod === "CHEQUE" &&
        order.creditStatus === "APPROVED"
          ? BigInt(order.chequeAmount || 0n) : 0n;

      if (chequePart > 0n) {
        const orderCheques = await tx.chequeRecord.findMany({
          where: { orderId: order.id },
          select: { id: true, amount: true, status: true }
        });
        requireActiveOrderChequeForDelivery({
          expectedAmount: chequePart,
          cheques: orderCheques
        });
      }

      if (chequePart > remaining) {
        throw Object.assign(new Error("مبلغ چک از مانده سفارش بیشتر است."), { status: 409 });
      }

      const receivablePart = remaining - chequePart;
      const lines = [];

      if(appliedStoreCredit>0n) lines.push({accountCode:"2060",debit:appliedStoreCredit,credit:0n,description:"مصرف اعتبار خرید مشتری"});
      if(appliedReferralCredit>0n) lines.push({accountCode:"2060",debit:appliedReferralCredit,credit:0n,description:"مصرف اعتبار معرفی دوستان"});
      if (advance > 0n) {
        lines.push({
          accountId: byCode.get("2020"), debit: advance, credit: 0n,
          description: "تسویه پیش‌دریافت مشتری"
        });
      }
      if (chequePart > 0n) {
        lines.push({
          accountId: byCode.get("1030"), debit: chequePart, credit: 0n,
          description: "چک دریافتنی بابت سفارش اعتباری"
        });
      }
      if (receivablePart > 0n) {
        lines.push({
          accountId: byCode.get("1100"), debit: receivablePart, credit: 0n,
          description: "مطالبات باقیمانده از مشتری"
        });
      }
      const loyaltyDiscount = BigInt(order.loyaltyDiscountAmount || 0n);
        if (loyaltyDiscount > 0n) {
          lines.push({
            accountId: byCode.get("4090"),
            debit: loyaltyDiscount,
            credit: 0n,
            description: "تخفیف وفاداری باشگاه مشتریان رادین"
          });
        }
        lines.push({
          accountId: byCode.get("4010"),
          debit: 0n,
          credit: order.totalAmount + loyaltyDiscount,
          description: "فروش ناخالص کالای تحویل‌شده"
        });

      const knownCost = order.items.reduce(
        (sum, item) => sum + (item.totalCostSnapshot == null ? 0n : BigInt(item.totalCostSnapshot)),
        0n
      );
      if (knownCost > 0n) {
        lines.push(
          { accountId: byCode.get("5010"), debit: knownCost, credit: 0n, description: "بهای تمام‌شده کالای فروش‌رفته" },
          { accountId: byCode.get("1200"), debit: 0n, credit: knownCost, description: "کاهش موجودی کالا" }
        );
      }

      await createJournalEntry(tx, {
        sourceType: "ORDER_SALE",
        sourceId: order.id,
        occurredAt: deliveredAt,
        description: `ثبت فروش سفارش ${order.orderNumber}`,
        recordedById: req.staff.id,
        lines
      });
    }

    return { id: order.id, orderNumber: order.orderNumber, status: body.status };
  }, { isolationLevel: "Serializable" });

  res.json(result);
}));

app.get("/admin/wholesale-applications", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const query = z.object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional()
  }).parse(req.query);

  const applications = await prisma.wholesaleApplication.findMany({
    where: query.status ? { status: query.status } : {},
    select: {
      id: true,
      mobile: true,
      fullName: true,
      type: true,
      creditCheckStatus: true,
      creditCheckedAt: true,
      creditCheckNote: true,
      businessName: true,
      city: true,
      address: true,
      status: true,
      adminNote: true,
      reviewedAt: true,
      reviewedBy: { select: { fullName: true } },
      createdAt: true
    },
    orderBy: { createdAt: "desc" },
    take: 100
  });

  res.json(applications);
}));

app.patch("/admin/wholesale-applications/:id", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const body = z.object({
    status: z.enum(["APPROVED", "REJECTED"]),
    adminNote: z.string().trim().max(1000).optional().nullable(),
    creditCheckStatus: z.enum(["VERIFIED", "FAILED"]).optional(),
    creditCheckNote: z.string().trim().max(1000).optional().nullable()
  }).strict().parse(req.body);

  const existingApplication = await prisma.wholesaleApplication.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      type: true,
      status: true,
      creditCheckStatus: true,
      creditCheckNote: true
    }
  });

  if (!existingApplication) {
    throw Object.assign(new Error("درخواست همکاری پیدا نشد."), { status: 404 });
  }

  if (existingApplication.status !== "PENDING") {
    throw Object.assign(new Error("این درخواست قبلاً بررسی شده است؛ فهرست را تازه‌سازی کنید."), { status: 409 });
  }

  const nextCreditCheckStatus = existingApplication.type === "CASH"
    ? "NOT_REQUIRED"
    : (body.creditCheckStatus || existingApplication.creditCheckStatus);

  if (
    existingApplication.type === "CREDIT" &&
    body.status === "APPROVED" &&
    nextCreditCheckStatus !== "VERIFIED"
  ) {
    throw Object.assign(
      new Error("برای تأیید همکاری اعتباری، ابتدا نتیجه اعتبارسنجی باید موفق و تأییدشده باشد."),
      { status: 400 }
    );
  }

  const changed = await prisma.wholesaleApplication.updateMany({
    where: { id: req.params.id, status: "PENDING" },
    data: {
      status: body.status,
      adminNote: body.adminNote || null,
      creditCheckStatus: nextCreditCheckStatus,
      creditCheckedAt: body.creditCheckStatus ? new Date() : undefined,
      creditCheckNote: body.creditCheckNote === undefined
        ? existingApplication.creditCheckNote
        : (body.creditCheckNote || null),
      reviewedAt: new Date(),
      reviewedById: req.staff.id,
      nextReminderAt: null,
      reviewSmsStatus: "PENDING",
      reviewSmsAttempts: 0,
      reviewSmsNextAttemptAt: new Date(),
      reviewSmsSentAt: null,
      reviewSmsProviderId: null,
      reviewSmsLastError: null
    }
  });

  if (changed.count !== 1) {
    throw Object.assign(new Error("این درخواست هم‌زمان توسط کاربر دیگری بررسی شده است؛ فهرست را تازه‌سازی کنید."), { status: 409 });
  }

  const application = await prisma.wholesaleApplication.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      mobile: true,
      fullName: true,
      type: true,
      businessName: true,
      city: true,
      status: true,
      adminNote: true,
      creditCheckStatus: true,
      creditCheckedAt: true,
      creditCheckNote: true,
      reviewedAt: true
    }
  });

  res.json(application);
}));


runUnpaidOrderExpirySweep().catch(error => console.error("خطای انقضای اولیه سفارش‌ها:", error));
sendPendingPartnershipReminders().catch(error => console.error("خطای یادآوری اولیه همکاری‌ها:", error));
sendPendingWholesaleReviewSms().catch(error => console.error("خطای پردازش پیامک نتیجه همکاری:", error));
sendPendingChequeOrderReminders().catch(error => console.error("خطای هشدار اولیه سفارش‌های چکی:", error));

setInterval(() => {
  runUnpaidOrderExpirySweep().catch(error => console.error("خطای اجرای دوره‌ای انقضای سفارش‌ها:", error));
  sendPendingPartnershipReminders().catch(error => console.error("خطای اجرای دوره‌ای یادآوری همکاری‌ها:", error));
  sendPendingWholesaleReviewSms().catch(error => console.error("خطای اجرای دوره‌ای پیامک نتیجه همکاری:", error));
  sendPendingChequeOrderReminders().catch(error => console.error("خطای اجرای دوره‌ای هشدار سفارش‌های چکی:", error));
}, 60 * 1000);

const port = Number(process.env.PORT || 4000);

// RADIN CASH ACCOUNTS AND LEDGER

// All Radin monetary values are stored as integer tomans; never apply an implicit rial conversion.
const cashAmount = value => {
  const raw = String(value ?? "").trim();
  if (!/^\d{1,18}$/.test(raw) || BigInt(raw) <= 0n) {
    throw Object.assign(new Error("مبلغ باید عدد صحیح مثبت باشد."), { status: 400 });
  }
  return BigInt(raw);
};

const cashDate = value => {
  if (!value) return new Date();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw Object.assign(new Error("تاریخ معتبر نیست."), { status: 400 });
  }
  return date;
};

const cashBalance = async (db, accountId) => {
  const rows = await db.cashLedgerEntry.groupBy({
    by: ["direction"],
    where: { accountId, status: "POSTED" },
    _sum: { amount: true }
  });
  let incoming = 0n;
  let outgoing = 0n;
  for (const row of rows) {
    if (row.direction === "IN") incoming = row._sum.amount || 0n;
    if (row.direction === "OUT") outgoing = row._sum.amount || 0n;
  }
  return {
    incoming: incoming.toString(),
    outgoing: outgoing.toString(),
    balance: (incoming - outgoing).toString()
  };
};


// انتخاب حساب فعال بر اساس روش پرداخت
const cashAccountForMethod = async (tx, method) => {
  const type = method === "CASH" ? "CASH"
    : ["BANK_TRANSFER", "CARD_TO_CARD", "CHEQUE"].includes(method) ? "BANK"
    : null;

  if (!type) {
    throw Object.assign(new Error("روش پرداخت معتبر نیست."), { status: 409 });
  }

  return resolveCashAccountForType(tx, type, {
    missing: "حساب فعال مناسب تعریف نشده است.",
    ambiguous: "چند حساب فعال وجود دارد؛ ابتدا حساب پیش‌فرض را مشخص کنید."
  });
};



// ایجاد صندوق یا حساب بانکی
app.post("/admin/cash-accounts",
  requireAuth, allowRoles("OWNER"),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const name = String(body.name || "").trim();
    const type = String(body.type || "").trim();

    if (!name || name.length > 100 || !["CASH", "BANK"].includes(type)) {
      throw Object.assign(new Error("نام یا نوع حساب معتبر نیست."), { status: 400 });
    }

    const bankName = String(body.bankName || "").trim();
    if (type === "BANK" && !bankName) {
      throw Object.assign(new Error("نام بانک الزامی است."), { status: 400 });
    }

    const opening = body.openingBalance === undefined || body.openingBalance === ""
      ? 0n : cashAmount(body.openingBalance);

    const account = await prisma.$transaction(async tx => {
      const existingDefault = await tx.cashAccount.findFirst({
        where: { type, isActive: true, isDefault: true },
        select: { id: true }
      });
      const created = await tx.cashAccount.create({
        data: {
          name,
          type,
          isDefault: !existingDefault,
          bankName: type === "BANK" ? bankName : null,
          accountHolder: body.accountHolder ? String(body.accountHolder).trim() : null,
          accountNumberMasked: body.accountNumberMasked
            ? String(body.accountNumberMasked).trim() : null,
          note: body.note ? String(body.note).trim() : null,
          createdById: req.staff.id
        }
      });

      const linked = await ensureCashAccountChartAccount(tx, created.id);

      if (opening > 0n) {
        const occurredAt = new Date();

        await tx.cashLedgerEntry.create({
          data: {
            accountId: created.id,
            direction: "IN",
            entryType: "OPENING_BALANCE",
            amount: opening,
            description: "موجودی افتتاحیه حساب",
            sourceType: "CASH_ACCOUNT_OPENING",
            sourceId: created.id,
            recordedById: req.staff.id,
            occurredAt
          }
        });

        await createJournalEntry(tx, {
          sourceType: "CASH_ACCOUNT_OPENING",
          sourceId: created.id,
          occurredAt,
          description: `موجودی افتتاحیه ${name}`,
          recordedById: req.staff.id,
          lines: [
            {
              accountId: linked.chartAccountId,
              debit: opening,
              credit: 0n,
              description: "موجودی افتتاحیه صندوق یا بانک"
            },
            {
              accountCode: "3010",
              debit: 0n,
              credit: opening,
              description: "سرمایه مالک"
            }
          ]
        });
      }

      return tx.cashAccount.findUnique({
        where: { id: created.id },
        include: { chartAccount: true }
      });
    }, { isolationLevel: "Serializable" });

    return res.status(201).json({
      account,
      balance: (await cashBalance(prisma, account.id)).balance
    });
  })
);

// فهرست حساب‌ها
app.get("/admin/cash-accounts",
  requireAuth, allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const accounts = await prisma.cashAccount.findMany({
      orderBy: [{ isActive: "desc" }, { isDefault: "desc" }, { createdAt: "asc" }]
    });
    const result = await Promise.all(accounts.map(async account => ({
      ...account,
      ...(await cashBalance(prisma, account.id))
    })));
    return res.json({ accounts: result });
  })
);

// ویرایش مشخصات حساب
app.patch("/admin/cash-accounts/:id",
  requireAuth, allowRoles("OWNER"),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const data = {};
    const wantsDefault = body.isDefault === true;

    if (body.isDefault !== undefined && body.isDefault !== true) {
      throw Object.assign(
        new Error("برای تغییر حساب پیش‌فرض، حساب فعال دیگری را انتخاب کنید."),
        { status: 400 }
      );
    }
    if (wantsDefault && body.isActive === false) {
      throw Object.assign(new Error("حساب غیرفعال نمی‌تواند پیش‌فرض باشد."), { status: 400 });
    }

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name || name.length > 100) {
        throw Object.assign(new Error("نام حساب معتبر نیست."), { status: 400 });
      }
      data.name = name;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        throw Object.assign(new Error("وضعیت حساب معتبر نیست."), { status: 400 });
      }
      data.isActive = body.isActive;
    }

    for (const key of ["bankName", "accountHolder", "accountNumberMasked", "note"]) {
      if (body[key] !== undefined) data[key] = String(body[key]).trim();
    }

    if (!Object.keys(data).length && !wantsDefault) {
      throw Object.assign(new Error("اطلاعاتی برای ویرایش ارسال نشده است."), { status: 400 });
    }

    const account = await prisma.$transaction(async tx => {
      const current = await tx.cashAccount.findUnique({
        where: { id: req.params.id }
      });
      if (!current) {
        throw Object.assign(new Error("حساب صندوق یا بانک پیدا نشد."), { status: 404 });
      }

      if (wantsDefault) {
        if (!(data.isActive ?? current.isActive)) {
          throw Object.assign(new Error("حساب غیرفعال نمی‌تواند پیش‌فرض باشد."), { status: 409 });
        }
        await tx.cashAccount.updateMany({
          where: { type: current.type, isDefault: true },
          data: { isDefault: false }
        });
        data.isDefault = true;
      } else if (data.isActive === false && current.isDefault) {
        const otherActiveCount = await tx.cashAccount.count({
          where: {
            type: current.type,
            isActive: true,
            id: { not: current.id }
          }
        });
        if (otherActiveCount > 0) {
          throw Object.assign(
            new Error("ابتدا یک حساب فعال دیگر را به‌عنوان پیش‌فرض انتخاب کنید."),
            { status: 409 }
          );
        }
        data.isDefault = false;
      } else if (data.isActive === true) {
        const existingDefault = await tx.cashAccount.findFirst({
          where: { type: current.type, isActive: true, isDefault: true },
          select: { id: true }
        });
        if (!existingDefault) data.isDefault = true;
      }

      const updated = await tx.cashAccount.update({
        where: { id: current.id },
        data
      });
      if (data.name !== undefined) {
        await syncCashAccountChartName(tx, updated);
      }
      return updated;
    }, { isolationLevel: "Serializable" });
    return res.json({ account });
  })
);

// خلاصه صندوق‌ها و حساب‌های فعال
app.get("/admin/cash-ledger/summary",
  requireAuth, allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const accounts = await prisma.cashAccount.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" }
    });

    let totalIncoming = 0n;
    let totalOutgoing = 0n;

    const rows = await Promise.all(accounts.map(async account => {
      const balance = await cashBalance(prisma, account.id);
      totalIncoming += BigInt(balance.incoming);
      totalOutgoing += BigInt(balance.outgoing);
      return {
        id: account.id,
        name: account.name,
        type: account.type,
        bankName: account.bankName,
        ...balance
      };
    }));

    return res.json({
      accounts: rows,
      totals: {
        incoming: totalIncoming.toString(),
        outgoing: totalOutgoing.toString(),
        balance: (totalIncoming - totalOutgoing).toString()
      }
    });
  })
);

// ثبت دریافت یا پرداخت
app.post("/admin/cash-ledger",
  requireAuth, allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const direction = String(body.direction || "");
    const entryType = String(body.entryType || "");
    const allowed = ["SALE_RECEIPT","CUSTOMER_PAYMENT","SUPPLIER_PAYMENT","EXPENSE","REFUND","ADJUSTMENT"];
    if (!["IN","OUT"].includes(direction) || !allowed.includes(entryType)) {
      throw Object.assign(new Error("نوع گردش مالی معتبر نیست."), { status: 400 });
    }

    const amount = cashAmount(body.amount);
    const description = String(body.description || "").trim();
    const counterpartId = String(body.counterpartAccountId || "");
    if (!description || !counterpartId) {
      throw Object.assign(new Error("شرح و حساب مقابل الزامی است."), { status: 400 });
    }

    const entry = await prisma.$transaction(async tx => {
      const account = await tx.cashAccount.findUnique({ where: { id: String(body.accountId || "") } });
      if (!account || !account.isActive) {
        throw Object.assign(new Error("حساب صندوق یا بانک معتبر نیست."), { status: 404 });
      }

      const linked = await ensureCashAccountChartAccount(tx, account.id);
      const counterpart = await tx.chartAccount.findUnique({ where: { id: counterpartId } });
      const isCashAccount = counterpart
        ? await tx.cashAccount.findFirst({
            where: { chartAccountId: counterpart.id },
            select: { id: true }
          })
        : null;

      if (!counterpart || !counterpart.isActive ||
          counterpart.id === linked.chartAccountId || isCashAccount) {
        throw Object.assign(new Error("حساب مقابل معتبر نیست؛ حساب مقابل نباید حساب صندوق یا بانک دیگری باشد."), { status: 400 });
      }

      const occurredAt = cashDate(body.occurredAt);
      const suppliedKey = String(body.idempotencyKey || "").trim();
      const idempotencyKey = /^[a-zA-Z0-9_-]{16,100}$/.test(suppliedKey)
        ? suppliedKey
        : `legacy-${randomUUID()}`;
      const sourceId = `MANUAL-${idempotencyKey}`;
      const reference = body.reference ? String(body.reference).trim() : null;
      const counterparty = body.counterparty ? String(body.counterparty).trim() : null;
      const existing = await tx.cashLedgerEntry.findFirst({
        where: { sourceType: "MANUAL_CASH_LEDGER", sourceId, entryType }
      });
      if (existing) {
        const same = existing.accountId === account.id &&
          existing.direction === direction &&
          BigInt(existing.amount) === amount &&
          existing.description === description &&
          existing.reference === reference &&
          existing.counterparty === counterparty &&
          (!body.occurredAt || existing.occurredAt.getTime() === occurredAt.getTime());
        if (!same) {
          throw Object.assign(new Error("شناسه تکرار این گردش قبلاً با اطلاعات متفاوت استفاده شده است."), { status: 409 });
        }
        const journal = await tx.journalEntry.findFirst({
          where: { sourceType: "MANUAL_CASH_LEDGER", sourceId },
          select: { id: true, status: true }
        });
        if (!journal || journal.status !== "POSTED") {
          throw Object.assign(new Error("سند دفتر کل گردش پیدا نشد؛ ثبت مجدد برای جلوگیری از مغایرت متوقف شد."), { status: 409 });
        }
        return existing;
      }

      const created = await tx.cashLedgerEntry.create({
        data: {
          accountId: account.id, direction, entryType, amount, description,
          reference, counterparty, occurredAt, recordedById: req.staff.id,
          sourceType: "MANUAL_CASH_LEDGER", sourceId
        }
      });

      await createJournalEntry(tx, {
        sourceType: "MANUAL_CASH_LEDGER",
        sourceId: created.sourceId,
        occurredAt, description, recordedById: req.staff.id,
        lines: direction === "IN" ? [
          { accountId: linked.chartAccountId, debit: amount, credit: 0n },
          { accountId: counterpart.id, debit: 0n, credit: amount }
        ] : [
          { accountId: counterpart.id, debit: amount, credit: 0n },
          { accountId: linked.chartAccountId, debit: 0n, credit: amount }
        ]
      });

      return created;
    }, { isolationLevel: "Serializable" });

    return res.status(201).json({
      entry: { ...entry, amount: entry.amount.toString() },
      balance: await cashBalance(prisma, entry.accountId)
    });
  })
);

app.post("/admin/cash-ledger/transfers",
  requireAuth, allowRoles("OWNER"),
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const fromId = String(body.fromAccountId || "");
    const toId = String(body.toAccountId || "");
    if (!fromId || !toId || fromId === toId) {
      throw Object.assign(new Error("حساب مبدأ و مقصد باید متفاوت باشند."), { status: 400 });
    }

    const amount = cashAmount(body.amount);
    const description = String(body.description || "انتقال بین حساب‌ها").trim();
    const occurredAt = cashDate(body.occurredAt);
    const suppliedKey = String(body.idempotencyKey || "").trim();
    const idempotencyKey = /^[a-zA-Z0-9_-]{16,100}$/.test(suppliedKey)
      ? suppliedKey
      : `legacy-${randomUUID()}`;
    const groupId = `TR-${idempotencyKey}`;
    const reference = body.reference ? String(body.reference).trim() : null;

    const entries = await prisma.$transaction(async tx => {
      const existing = await tx.cashLedgerEntry.findMany({
        where: { transferGroupId: groupId }
      });

      if (existing.length) {
        const outgoing = existing.find(x => x.direction === "OUT");
        const incoming = existing.find(x => x.direction === "IN");
        const sameEntries = existing.length === 2 &&
          outgoing && incoming &&
          outgoing.entryType === "TRANSFER" &&
          incoming.entryType === "TRANSFER" &&
          outgoing.accountId === fromId &&
          incoming.accountId === toId &&
          outgoing.amount === amount &&
          incoming.amount === amount &&
          outgoing.description === description &&
          incoming.description === description &&
          outgoing.reference === reference &&
          incoming.reference === reference &&
          outgoing.sourceType === "CASH_TRANSFER_OUT" &&
          incoming.sourceType === "CASH_TRANSFER_IN" &&
          outgoing.sourceId === groupId &&
          incoming.sourceId === groupId &&
          outgoing.recordedById === req.staff.id &&
          incoming.recordedById === req.staff.id &&
          (!body.occurredAt ||
            (outgoing.occurredAt.getTime() === occurredAt.getTime() &&
             incoming.occurredAt.getTime() === occurredAt.getTime()));

        if (!sameEntries) {
          throw Object.assign(new Error("شناسه تکرار این انتقال قبلاً با اطلاعات متفاوت یا اسناد ناقص استفاده شده است."), { status: 409 });
        }

        const journal = await tx.journalEntry.findFirst({
          where: { sourceType: "CASH_TRANSFER", sourceId: groupId }
        });
        if (!journal || journal.status !== "POSTED" ||
            journal.createdById !== req.staff.id ||
            journal.description !== description ||
            BigInt(journal.totalDebit) !== amount ||
            BigInt(journal.totalCredit) !== amount) {
          throw Object.assign(new Error("سند دفتر کل انتقال پیدا نشد یا با اطلاعات درخواست سازگار نیست؛ ثبت مجدد متوقف شد."), { status: 409 });
        }

        const accounts = await tx.cashAccount.findMany({
          where: { id: { in: [fromId, toId] } },
          select: { id: true, chartAccountId: true }
        });
        const from = accounts.find(x => x.id === fromId);
        const to = accounts.find(x => x.id === toId);
        if (accounts.length !== 2 || !from?.chartAccountId || !to?.chartAccountId) {
          throw Object.assign(new Error("حساب‌های متصل به انتقال قبلی کامل نیستند؛ ثبت مجدد متوقف شد."), { status: 409 });
        }

        const lines = await tx.journalLine.findMany({ where: { entryId: journal.id } });
        const debitLine = lines.find(x => x.accountId === to.chartAccountId);
        const creditLine = lines.find(x => x.accountId === from.chartAccountId);
        const sameJournalLines = lines.length === 2 &&
          debitLine && creditLine &&
          BigInt(debitLine.debit) === amount && BigInt(debitLine.credit) === 0n &&
          BigInt(creditLine.debit) === 0n && BigInt(creditLine.credit) === amount;
        if (!sameJournalLines) {
          throw Object.assign(new Error("ردیف‌های سند دفتر کل با انتقال قبلی سازگار نیستند؛ ثبت مجدد متوقف شد."), { status: 409 });
        }

        return [outgoing, incoming];
      }

      const orphanJournal = await tx.journalEntry.findFirst({
        where: { sourceType: "CASH_TRANSFER", sourceId: groupId },
        select: { id: true }
      });
      if (orphanJournal) {
        throw Object.assign(new Error("برای این شناسه سند دفتر کل وجود دارد اما گردش‌های انتقال پیدا نشدند؛ ثبت مجدد متوقف شد."), { status: 409 });
      }

      const accounts = await tx.cashAccount.findMany({
        where: { id: { in: [fromId, toId] }, isActive: true }
      });
      if (accounts.length !== 2) {
        throw Object.assign(new Error("هر دو حساب باید موجود و فعال باشند."), { status: 404 });
      }

      const from = await ensureCashAccountChartAccount(tx, fromId);
      const to = await ensureCashAccountChartAccount(tx, toId);

      const out = await tx.cashLedgerEntry.create({ data: {
        accountId: fromId, direction: "OUT", entryType: "TRANSFER",
        amount, description, occurredAt, transferGroupId: groupId,
        sourceType: "CASH_TRANSFER_OUT", sourceId: groupId,
        reference, recordedById: req.staff.id
      }});

      const incoming = await tx.cashLedgerEntry.create({ data: {
        accountId: toId, direction: "IN", entryType: "TRANSFER",
        amount, description, occurredAt, transferGroupId: groupId,
        sourceType: "CASH_TRANSFER_IN", sourceId: groupId,
        reference, recordedById: req.staff.id
      }});

      await createJournalEntry(tx, {
        sourceType: "CASH_TRANSFER", sourceId: groupId,
        occurredAt, description, recordedById: req.staff.id,
        lines: [
          { accountId: to.chartAccountId, debit: amount, credit: 0n },
          { accountId: from.chartAccountId, debit: 0n, credit: amount }
        ]
      });
      return [out, incoming];
    }, { isolationLevel: "Serializable" });

    return res.status(201).json({
      transferGroupId: groupId,
      entries: entries.map(x => ({ ...x, amount: x.amount.toString() }))
    });
  })
);

app.get("/admin/cash-accounts/:id/entries",
  requireAuth, allowRoles("OWNER", "ORDER_MANAGER"),
  asyncRoute(async (req, res) => {
    const account = await prisma.cashAccount.findUnique({
      where: { id: req.params.id }
    });

    if (!account) {
      throw Object.assign(new Error("حساب پیدا نشد."), { status: 404 });
    }

    const where = { accountId: account.id };
    if (req.query.status && ["POSTED", "VOIDED"].includes(String(req.query.status))) {
      where.status = String(req.query.status);
    }

    const requestedPage = Number(req.query.page || 1);
    const requestedPageSize = Number(req.query.pageSize || 100);
    const pageSize = Number.isSafeInteger(requestedPageSize) && requestedPageSize > 0
      ? Math.min(requestedPageSize, 100) : 100;
    const requestedPageNumber = Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, 1000000) : 1;
    const totalCount = await prisma.cashLedgerEntry.count({ where });
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const page = Math.min(requestedPageNumber, totalPages);

    const entries = await prisma.cashLedgerEntry.findMany({
      where,
      include: {
        category: true,
        recordedBy: { select: { id: true, name: true } },
        voidedBy: { select: { id: true, name: true } }
      },
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });

    return res.json({
      account,
      balance: await cashBalance(prisma, account.id),
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages,
        hasPrevious: page > 1,
        hasNext: page < totalPages
      },
      entries: entries.map(item => ({
        ...item,
        amount: item.amount.toString()
      }))
    });
  })
);

// ابطال سند عادی با حفظ سابقه
app.patch("/admin/cash-ledger/:id/void",
  requireAuth, allowRoles("OWNER"),
  asyncRoute(async (req, res) => {
    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 3) {
      throw Object.assign(new Error("علت ابطال را وارد کنید."), { status: 400 });
    }

    const result = await prisma.$transaction(async tx => {
      const entry = await tx.cashLedgerEntry.findUnique({ where: { id: req.params.id } });
      if (!entry) throw Object.assign(new Error("سند پیدا نشد."), { status: 404 });
      if (entry.status !== "POSTED") {
        throw Object.assign(new Error("این سند قبلاً ابطال شده است."), { status: 409 });
      }
      if (entry.transferGroupId || entry.entryType === "TRANSFER") {
        throw Object.assign(new Error("ابطال انتقال باید دوطرفه انجام شود."), { status: 409 });
      }
      const reversalEntry = await resolveCashLedgerReversalSource(tx, entry);
      const voidedAt = new Date();
      await reverseCashJournal(tx, {
        ...buildCashLedgerReversalInput(reversalEntry, {
          recordedById: req.staff.id,
          reason
        }),
        occurredAt: voidedAt
      });

      const changed = await tx.cashLedgerEntry.updateMany({
        where: { id: entry.id, status: "POSTED" },
        data: {
          sourceType: reversalEntry.sourceType,
          sourceId: reversalEntry.sourceId,
          status: "VOIDED", voidedAt,
          voidReason: reason, voidedById: req.staff.id
        }
      });
      if (changed.count !== 1) {
        throw Object.assign(new Error("وضعیت سند تغییر کرده است."), { status: 409 });
      }
      return tx.cashLedgerEntry.findUnique({ where: { id: entry.id } });
    }, { isolationLevel: "Serializable" });

    return res.json({
      entry: { ...result, amount: result.amount.toString() },
      balance: await cashBalance(prisma, result.accountId)
    });
  })
);

app.patch("/admin/cash-ledger/transfers/:groupId/void",
  requireAuth, allowRoles("OWNER"),
  asyncRoute(async (req, res) => {
    const reason = String(req.body?.reason || "").trim();
    const groupId = String(req.params.groupId || "").trim();
    if (reason.length < 3 || !groupId) {
      throw Object.assign(new Error("علت ابطال یا شناسه انتقال معتبر نیست."), { status: 400 });
    }

    const entries = await prisma.$transaction(async tx => {
      const pair = await tx.cashLedgerEntry.findMany({
        where: { transferGroupId: groupId },
        orderBy: { createdAt: "asc" }
      });

      if (pair.length !== 2 ||
          pair.some(x => x.entryType !== "TRANSFER" || x.status !== "POSTED") ||
          pair[0].direction === pair[1].direction ||
          pair[0].amount !== pair[1].amount ||
          pair[0].accountId === pair[1].accountId) {
        throw Object.assign(new Error("اسناد انتقال کامل یا قابل ابطال نیستند."), { status: 409 });
      }

      pair.forEach(requireCashLedgerSource);
      const voidedAt = new Date();
      if (pair.some(x => x.sourceType)) {
        if (!pair.every(x =>
          ["CASH_TRANSFER_OUT","CASH_TRANSFER_IN"].includes(x.sourceType) &&
          x.sourceId === groupId
        )) {
          throw Object.assign(new Error("منبع اسناد انتقال سازگار نیست."), { status: 409 });
        }

        await reverseCashJournal(tx, {
          sourceType: "CASH_TRANSFER",
          sourceId: groupId,
          reverseSourceType: "CASH_TRANSFER_VOID",
          reverseSourceId: groupId,
          recordedById: req.staff.id,
          reason,
          occurredAt: voidedAt
        });
      }

      const changed = await tx.cashLedgerEntry.updateMany({
        where: { transferGroupId: groupId, status: "POSTED", entryType: "TRANSFER" },
        data: {
          status: "VOIDED", voidedAt,
          voidReason: reason, voidedById: req.staff.id
        }
      });
      if (changed.count !== 2) {
        throw Object.assign(new Error("وضعیت اسناد انتقال تغییر کرده است."), { status: 409 });
      }
      return tx.cashLedgerEntry.findMany({ where: { transferGroupId: groupId } });
    }, { isolationLevel: "Serializable" });

    const balances = {};
    for (const id of [...new Set(entries.map(x => x.accountId))]) {
      const b = await cashBalance(prisma, id);
      balances[id] = String(b.balance);
    }
    return res.json({
      transferGroupId: groupId,
      entries: entries.map(x => ({ ...x, amount: x.amount.toString() })),
      balances
    });
  })
);

app.get("/admin/finance/chart-of-accounts", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const q = String(req.query.q || "").trim();
  const accounts = await prisma.chartAccount.findMany({
    where: q ? {
      OR: [
        { code: { contains: q } },
        { name: { contains: q, mode: "insensitive" } }
      ]
    } : {},
    include: {
      parent: { select: { id: true, code: true, name: true } },
      _count: { select: { children: true, journalLines: true } }
    },
    orderBy: { code: "asc" }
  });
  res.json({ accounts });
}));

app.post("/admin/finance/chart-of-accounts", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const code = String(req.body.code || "").trim();
  const name = String(req.body.name || "").trim();
  const type = String(req.body.type || "").trim().toUpperCase();
  const normalBalance = String(req.body.normalBalance || "").trim().toUpperCase();
  const parentId = req.body.parentId ? String(req.body.parentId) : null;
  const description = req.body.description == null ? null : String(req.body.description).trim().slice(0, 500);

  if (!/^[0-9]{4,12}$/.test(code))
    return res.status(400).json({ message: "کد حساب باید ۴ تا ۱۲ رقم باشد." });
  if (!name || name.length > 120)
    return res.status(400).json({ message: "نام حساب الزامی و حداکثر ۱۲۰ کاراکتر است." });
  if (!["ASSET","LIABILITY","EQUITY","REVENUE","EXPENSE"].includes(type))
    return res.status(400).json({ message: "نوع حساب معتبر نیست." });
  if (!["DEBIT","CREDIT"].includes(normalBalance))
    return res.status(400).json({ message: "ماهیت حساب معتبر نیست." });

  if (await prisma.chartAccount.findUnique({ where: { code } }))
    return res.status(409).json({ message: "این کد حساب قبلاً ثبت شده است." });

  if (parentId) {
    const parent = await prisma.chartAccount.findUnique({ where: { id: parentId } });
    if (!parent || !parent.isActive)
      return res.status(400).json({ message: "حساب والد معتبر یا فعال نیست." });
    if (parent.type !== type)
      return res.status(400).json({ message: "نوع حساب والد و زیرحساب باید یکسان باشد." });
  }

  const account = await prisma.chartAccount.create({
    data: { code, name, type, normalBalance, parentId, description }
  });
  res.status(201).json({ account, message: "حساب جدید ثبت شد." });
}));

app.patch("/admin/finance/chart-of-accounts/:id", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const current = await prisma.chartAccount.findUnique({
    where: { id: req.params.id }
  });
  if (!current) return res.status(404).json({ message: "حساب پیدا نشد." });

  const name = String(req.body.name || "").trim();
  const description = req.body.description == null
    ? null : String(req.body.description).trim().slice(0, 500);

  if (!name || name.length > 120)
    return res.status(400).json({ message: "نام حساب الزامی و حداکثر ۱۲۰ کاراکتر است." });

  const account = await prisma.chartAccount.update({
    where: { id: current.id },
    data: { name, description }
  });
  res.json({ account, message: "اطلاعات حساب ویرایش شد." });
}));


// Radin general ledger trial balance
app.get("/admin/finance/trial-balance", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const from = parseIsoDateBoundary(req.query.from);
  const toExclusive = parseIsoDateBoundary(req.query.to, { exclusiveEnd: true });
  if (from === undefined || toExclusive === undefined)
    return res.status(400).json({ message: "تاریخ گزارش معتبر نیست." });
  if (from && toExclusive && from >= toExclusive)
    return res.status(400).json({ message: "تاریخ شروع نباید بعد از تاریخ پایان باشد." });
  const to = toExclusive ? new Date(toExclusive.getTime() - 1) : null;

  const accounts = await prisma.chartAccount.findMany({
    where: { isActive: true },
    orderBy: { code: "asc" },
    include: {
      journalLines: {
        where: {
          entry: {
            status: "POSTED",
            ...(to ? { occurredAt: { lte: to } } : {})
          }
        },
        select: {
          debit: true,
          credit: true,
          entry: { select: { occurredAt: true } }
        }
      }
    }
  });

  let openingDebit = 0n, openingCredit = 0n;
  let periodDebit = 0n, periodCredit = 0n;
  let openingDebitBalance = 0n, openingCreditBalance = 0n;
  let closingDebitBalance = 0n, closingCreditBalance = 0n;

  const rows = accounts.map(account => {
    let od = 0n, oc = 0n, pd = 0n, pc = 0n;
    for (const line of account.journalLines) {
      const isOpening = from && line.entry.occurredAt < from;
      if (isOpening) {
        od += line.debit;
        oc += line.credit;
      } else {
        pd += line.debit;
        pc += line.credit;
      }
    }
    const openingNet = od - oc;
    const closingNet = openingNet + pd - pc;
    const openingDr = openingNet > 0n ? openingNet : 0n;
    const openingCr = openingNet < 0n ? -openingNet : 0n;
    const closingDr = closingNet > 0n ? closingNet : 0n;
    const closingCr = closingNet < 0n ? -closingNet : 0n;

    openingDebit += od; openingCredit += oc;
    periodDebit += pd; periodCredit += pc;
    openingDebitBalance += openingDr;
    openingCreditBalance += openingCr;
    closingDebitBalance += closingDr;
    closingCreditBalance += closingCr;

    return {
      id: account.id, code: account.code, name: account.name,
      type: account.type, normalBalance: account.normalBalance,
      openingDebit: od.toString(), openingCredit: oc.toString(),
      openingDebitBalance: openingDr.toString(),
      openingCreditBalance: openingCr.toString(),
      debit: pd.toString(), credit: pc.toString(),
      debitBalance: closingDr.toString(),
      creditBalance: closingCr.toString()
    };
  });

  res.json({
    rows,
    totals: {
      openingDebit: openingDebit.toString(),
      openingCredit: openingCredit.toString(),
      openingDebitBalance: openingDebitBalance.toString(),
      openingCreditBalance: openingCreditBalance.toString(),
      debit: periodDebit.toString(),
      credit: periodCredit.toString(),
      debitBalance: closingDebitBalance.toString(),
      creditBalance: closingCreditBalance.toString(),
      balanced:
        openingDebit === openingCredit &&
        periodDebit === periodCredit &&
        closingDebitBalance === closingCreditBalance
    }
  });
}));
// Financial statements based exclusively on posted general-ledger entries
app.get("/admin/finance/statements", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const from = parseIsoDateBoundary(req.query.from);
  const toExclusive = parseIsoDateBoundary(req.query.to, { exclusiveEnd: true });
  if (from === undefined || toExclusive === undefined || (from && toExclusive && from >= toExclusive))
    return res.status(400).json({ message: "بازه تاریخ گزارش معتبر نیست." });
  const to = toExclusive ? new Date(toExclusive.getTime() - 1) : null;

  const [accounts, entries] = await Promise.all([
    prisma.chartAccount.findMany({ orderBy: { code: "asc" } }),
    prisma.journalEntry.findMany({
      where: { status: "POSTED", ...(to ? { occurredAt: { lte: to } } : {}) },
      select: {
        status: true, occurredAt: true,
        lines: { select: { accountId: true, debit: true, credit: true } }
      }
    })
  ]);
  const { calculateFinancialStatements } = await import("./financial-statements.js");
  res.json({
    ...calculateFinancialStatements({ accounts, entries, from, to }),
    period: { from: req.query.from || null, to: req.query.to || null }
  });
}));

app.get("/admin/finance/categories", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const where = {};
  if (req.query.kind === "INCOME" || req.query.kind === "EXPENSE") {
    where.kind = req.query.kind;
  }
  if (req.query.all !== "true") where.isActive = true;

  const categories = await prisma.financeCategory.findMany({
    where,
    include: { chartAccount: { select: { code: true, name: true, type: true } } },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { name: "asc" }]
  });

  res.json({ categories });
}));

app.post("/admin/finance/categories", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const name = String(req.body.name || "").trim();
  const kind = String(req.body.kind || "").trim().toUpperCase();
  const sortOrder = Number.isInteger(Number(req.body.sortOrder)) ? Number(req.body.sortOrder) : 0;
  const note = req.body.note == null ? null : String(req.body.note).trim().slice(0, 500);
  const chartAccountCode = req.body.chartAccountCode ? String(req.body.chartAccountCode).trim() : null;
  if (chartAccountCode) {
    const account = await prisma.chartAccount.findUnique({ where: { code: chartAccountCode } });
    const expected = kind === "EXPENSE" ? "EXPENSE" : "REVENUE";
    if (!account || !account.isActive || account.type !== expected)
      return res.status(400).json({ error: "حساب دفتر کل فعال و متناسب با نوع دسته‌بندی انتخاب کن." });
  }

  if (!name || name.length > 100) {
    return res.status(400).json({ error: "نام دسته‌بندی الزامی و حداکثر ۱۰۰ کاراکتر است." });
  }
  if (!["INCOME", "EXPENSE"].includes(kind)) {
    return res.status(400).json({ error: "نوع دسته‌بندی نامعتبر است." });
  }

  const duplicate = await prisma.financeCategory.findFirst({ where: { name, kind } });
  if (duplicate) return res.status(409).json({ error: "این دسته‌بندی قبلاً ثبت شده است." });

  const category = await prisma.financeCategory.create({
    data: { name, kind, sortOrder, note, chartAccountCode },
    include: { chartAccount: { select: { code: true, name: true, type: true } } }
  });
  res.status(201).json({ category });
}));

app.patch("/admin/finance/categories/:id", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const current = await prisma.financeCategory.findUnique({ where: { id: req.params.id } });
  if (!current) return res.status(404).json({ error: "دسته‌بندی پیدا نشد." });

  const data = {};
  if (req.body.chartAccountCode !== undefined) {
    const code = req.body.chartAccountCode ? String(req.body.chartAccountCode).trim() : null;
    if (code) {
      const account = await prisma.chartAccount.findUnique({ where: { code } });
      const expected = current.kind === "EXPENSE" ? "EXPENSE" : "REVENUE";
      if (!account || !account.isActive || account.type !== expected)
        return res.status(400).json({ error: "حساب دفتر کل فعال و متناسب با نوع دسته‌بندی انتخاب کن." });
    }
    data.chartAccountCode = code;
  }
  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name || name.length > 100) {
      return res.status(400).json({ error: "نام دسته‌بندی نامعتبر است." });
    }
    const duplicate = await prisma.financeCategory.findFirst({
      where: { name, kind: current.kind, NOT: { id: current.id } }
    });
    if (duplicate) return res.status(409).json({ error: "این نام برای همین نوع دسته‌بندی وجود دارد." });
    data.name = name;
  }
  if (req.body.isActive !== undefined) {
    if (typeof req.body.isActive !== "boolean") {
      return res.status(400).json({ error: "وضعیت دسته‌بندی نامعتبر است." });
    }
    data.isActive = req.body.isActive;
  }
  if (req.body.sortOrder !== undefined) {
    const n = Number(req.body.sortOrder);
    if (!Number.isInteger(n)) return res.status(400).json({ error: "ترتیب نامعتبر است." });
    data.sortOrder = n;
  }
  if (req.body.note !== undefined) {
    data.note = req.body.note == null ? null : String(req.body.note).trim().slice(0, 500);
  }

  const category = await prisma.financeCategory.update({
    where: { id: current.id },
    data
  });
  res.json({ category });
}));


app.get("/admin/finance/expenses", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : {};
  const page = Math.max(1, Number.parseInt(req.query.page || "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize || "50", 10) || 50));
  const [rows, totalCount] = await Promise.all([
    prisma.expenseRecord.findMany({ where, include: { category: true, payments: { include: { account: true } } }, orderBy: [{ incurredAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize }),
    prisma.expenseRecord.count({ where })
  ]);
  const { calculateExpenseBalance } = await import("./expense-balance.js");
  res.json({ expenses: rows.map(e => {
    const balance = calculateExpenseBalance(e);
    return {
      ...e,
      totalAmount: e.totalAmount.toString(),
      payments: e.payments.map(p => ({ ...p, amount: p.amount.toString() })),
      balance: {
        paid: balance.paid.toString(),
        remaining: balance.remaining.toString(),
        status: balance.status
      }
    };
  }) , pagination: { page, pageSize, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / pageSize)), hasPrevious: page > 1, hasNext: page * pageSize < totalCount } });
}));

app.post("/admin/finance/expenses", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const title = String(req.body.title || "").trim();
  const categoryId = String(req.body.categoryId || "").trim();
  if (title.length < 2 || title.length > 150 || !categoryId)
    return res.status(400).json({ error: "عنوان و دسته‌بندی معتبر الزامی است." });

  const amount = cashAmount(req.body.totalAmount);
  const category = await prisma.financeCategory.findUnique({ where: { id: categoryId } });
  if (!category || !category.isActive || category.kind !== "EXPENSE")
    return res.status(400).json({ error: "دسته‌بندی هزینه فعال پیدا نشد." });

  const expense = await prisma.expenseRecord.create({ data: {
    title, categoryId, totalAmount: amount,
    incurredAt: cashDate(req.body.incurredAt),
    dueAt: req.body.dueAt ? cashDate(req.body.dueAt) : null,
    description: req.body.description ? String(req.body.description).trim().slice(0, 1000) : null,
    counterparty: req.body.counterparty ? String(req.body.counterparty).trim().slice(0, 150) : null,
    note: req.body.note ? String(req.body.note).trim().slice(0, 1000) : null,
    createdById: req.user.id
  }, include: { category: true } });
  res.status(201).json({ expense: { ...expense, totalAmount: expense.totalAmount.toString() } });
}));

app.patch("/admin/finance/expenses/:id", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const current = await prisma.expenseRecord.findUnique({
    where: { id: req.params.id }, include: { payments: true }
  });
  if (!current) return res.status(404).json({ error: "هزینه پیدا نشد." });
  if (current.status !== "DRAFT" || current.payments.length)
    return res.status(409).json({ error: "فقط پیش‌نویس بدون پرداخت قابل ویرایش است." });

  const data = {};
  if (req.body.title !== undefined) {
    const title = String(req.body.title).trim();
    if (title.length < 2 || title.length > 150) return res.status(400).json({ error: "عنوان نامعتبر است." });
    data.title = title;
  }
  if (req.body.totalAmount !== undefined) data.totalAmount = cashAmount(req.body.totalAmount);
  if (req.body.incurredAt !== undefined) data.incurredAt = cashDate(req.body.incurredAt);
  if (req.body.dueAt !== undefined) data.dueAt = req.body.dueAt ? cashDate(req.body.dueAt) : null;
  if (req.body.description !== undefined) data.description = String(req.body.description || "").trim().slice(0, 1000) || null;
  if (req.body.counterparty !== undefined) data.counterparty = String(req.body.counterparty || "").trim().slice(0, 150) || null;
  if (req.body.note !== undefined) data.note = String(req.body.note || "").trim().slice(0, 1000) || null;
  if (req.body.categoryId !== undefined) {
    const category = await prisma.financeCategory.findUnique({ where: { id: String(req.body.categoryId) } });
    if (!category || !category.isActive || category.kind !== "EXPENSE")
      return res.status(400).json({ error: "دسته‌بندی هزینه معتبر نیست." });
    data.categoryId = category.id;
  }
  const expense = await prisma.expenseRecord.update({ where: { id: current.id }, data });
  res.json({ expense: { ...expense, totalAmount: expense.totalAmount.toString() } });
}));

app.post("/admin/finance/expenses/:id/post", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const result = await prisma.$transaction(async tx => {
    const current = await tx.expenseRecord.findUnique({
      where: { id: req.params.id },
      include: { category: { include: { chartAccount: true } } }
    });
    if (!current) throw Object.assign(new Error("هزینه پیدا نشد."), { status: 404 });
    if (current.status !== "DRAFT")
      throw Object.assign(new Error("این هزینه پیش‌نویس نیست یا قبلاً تعیین تکلیف شده است."), { status: 409 });
    if (!current.category || !current.category.isActive || current.category.kind !== "EXPENSE")
      throw Object.assign(new Error("دسته‌بندی هزینه غیرفعال یا نامعتبر است؛ ابتدا دسته فعال انتخاب کن."), { status: 409 });

    const changed = await tx.expenseRecord.updateMany({
      where: { id: current.id, status: "DRAFT", updatedAt: current.updatedAt },
      data: { status: "POSTED", postedAt: new Date() }
    });
    if (changed.count !== 1)
      throw Object.assign(new Error("هزینه هم‌زمان تغییر کرده؛ دوباره تلاش کن."), { status: 409 });

    await ensureChartOfAccounts(tx);
    await createJournalEntry(tx, {
      sourceType: "OPERATING_EXPENSE",
      sourceId: current.id,
      occurredAt: current.incurredAt,
      recordedById: req.staff.id,
      description: "ثبت تعهد هزینه: " + current.title,
      lines: [
        { accountCode: resolveFinanceCategoryAccountCode(current.category, "EXPENSE"), debit: BigInt(current.totalAmount), credit: 0n },
        { accountCode: "2010", debit: 0n, credit: BigInt(current.totalAmount) }
      ]
    });

    return tx.expenseRecord.findUnique({
      where: { id: current.id },
      include: { category: true }
    });
  });
  res.json({ expense: { ...result, totalAmount: result.totalAmount.toString() } });
}));


app.post("/admin/finance/expenses/:id/void", requireAuth, allowRoles("OWNER"), async (req, res) => {
  try {
    const result = await prisma.$transaction(async tx => {
      const expense = await tx.expenseRecord.findUnique({
        where: { id: req.params.id },
        include: { payments: { select: { id: true } } }
      });
      if (!expense) throw Object.assign(new Error("هزینه پیدا نشد."), { status: 404 });
      if (expense.status === "VOIDED") return { alreadyVoided: true };
      if (expense.status !== "DRAFT" && expense.status !== "POSTED")
        throw Object.assign(new Error("وضعیت این هزینه قابل ابطال نیست."), { status: 409 });
      if (expense.payments.length)
        throw Object.assign(new Error("این هزینه پرداخت دارد؛ برای حفظ سوابق مالی قابل ابطال مستقیم نیست."), { status: 409 });

      const voidedAt = new Date();
      if (expense.status === "POSTED") {
        const original = await tx.journalEntry.findFirst({
          where: { sourceType: "OPERATING_EXPENSE", sourceId: expense.id },
          include: { lines: { include: { account: { select: { code: true } } } } }
        });
        requirePostedJournalEntry(original, "هزینه");
        if (original) {
          await createJournalEntry(tx, {
            sourceType: "OPERATING_EXPENSE_VOID",
            sourceId: expense.id,
            occurredAt: voidedAt,
            recordedById: req.staff.id,
            description: "سند معکوس ابطال هزینه: " + expense.title,
            lines: original.lines.map(line => ({
              accountCode: line.account.code,
              debit: BigInt(line.credit),
              credit: BigInt(line.debit)
            }))
          });
        }
      }

      const changed = await tx.expenseRecord.updateMany({
        where: { id: expense.id, status: expense.status, updatedAt: expense.updatedAt },
        data: { status: "VOIDED" }
      });
      if (changed.count !== 1)
        throw Object.assign(new Error("هزینه هم‌زمان تغییر کرده؛ دوباره تلاش کن."), { status: 409 });
      return { alreadyVoided: false };
    });
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || "ابطال هزینه انجام نشد." });
  }
});

app.post("/admin/finance/expenses/:id/payments", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const accountId = String(req.body.accountId || "").trim();
  const amount = cashAmount(req.body.amount);
  const paidAt = cashDate(req.body.paidAt);
  const idempotencyKey = String(req.body.idempotencyKey || "").trim();
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(idempotencyKey))
    return res.status(400).json({ error: "شناسه یکتای درخواست پرداخت معتبر نیست." });

  const result = await prisma.$transaction(async tx => {
    const existing = await tx.expensePayment.findUnique({ where: { idempotencyKey } });
    if (existing) {
      if (existing.expenseId !== req.params.id || existing.accountId !== accountId || BigInt(existing.amount) !== BigInt(amount))
        throw Object.assign(new Error("این شناسه درخواست قبلاً برای پرداخت دیگری استفاده شده است."), { status: 409 });
      return existing;
    }
    const expense = await tx.expenseRecord.findUnique({
      where: { id: req.params.id }, include: { payments: true }
    });
    if (!expense || expense.status !== "POSTED")
      throw Object.assign(new Error("هزینه تأییدشده پیدا نشد."), { status: 404 });

    const { calculateExpenseBalance } = await import("./expense-balance.js");
    const balance = calculateExpenseBalance(expense);
    if (amount > balance.remaining)
      throw Object.assign(new Error("مبلغ پرداخت از مانده هزینه بیشتر است."), { status: 400 });

    const locked = await tx.expenseRecord.updateMany({
      where: { id: expense.id, status: "POSTED", updatedAt: expense.updatedAt },
      data: { updatedAt: new Date() }
    });
    if (locked.count !== 1)
      throw Object.assign(new Error("این هزینه هم‌زمان تغییر کرده؛ فهرست را تازه‌سازی و دوباره تلاش کن."), { status: 409 });

    const account = await tx.cashAccount.findUnique({ where: { id: accountId } });
    if (!account || !account.isActive)
      throw Object.assign(new Error("حساب نقدی یا بانکی فعال پیدا نشد."), { status: 400 });

    const payment = await tx.expensePayment.create({ data: {
      idempotencyKey,
      expenseId: expense.id, accountId, amount, paidAt,
      note: req.body.note ? String(req.body.note).trim().slice(0, 500) : null,
      recordedById: req.staff.id
    } });

    await recordCashLedgerOnce(tx, {
      accountId, direction: "OUT", entryType: "EXPENSE",
      amount, occurredAt: paidAt,
      description: "پرداخت هزینه: " + expense.title,
      reference: payment.id,
      sourceType: "OPERATING_EXPENSE_PAYMENT",
      sourceId: payment.id,
      recordedById: req.staff.id
    });

    await ensureChartOfAccounts(tx);
    await createJournalEntry(tx, {
      sourceType: "OPERATING_EXPENSE_SETTLEMENT",
      sourceId: payment.id,
      occurredAt: paidAt,
      recordedById: req.staff.id,
      description: "پرداخت بدهی هزینه: " + expense.title,
      lines: [
        { accountCode: "2010", debit: amount, credit: 0n },
        { accountId: await linkedCashChartId(tx, accountId), debit: 0n, credit: amount }
      ]
    });
    return payment;
  });

  res.status(201).json({ payment: { ...result, amount: result.amount.toString() } });
}));

app.post("/admin/finance/transactions", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const accountId = String(req.body.accountId || "").trim();
  const categoryId = String(req.body.categoryId || "").trim();
  const description = String(req.body.description || "").trim();
  const amount = cashAmount(req.body.amount);

  if (!accountId || !categoryId || !description || description.length > 500 || !amount) {
    return res.status(400).json({ error: "حساب، دسته‌بندی، مبلغ معتبر و شرح الزامی است." });
  }

  let occurredAt = new Date();
  if (req.body.occurredAt) {
    occurredAt = cashDate(req.body.occurredAt);
    if (!occurredAt || Number.isNaN(occurredAt.getTime())) {
      return res.status(400).json({ error: "تاریخ تراکنش نامعتبر است." });
    }
  }

  const [account, category] = await Promise.all([
    prisma.cashAccount.findUnique({ where: { id: accountId } }),
    prisma.financeCategory.findUnique({
      where: { id: categoryId },
      include: { chartAccount: true }
    })
  ]);

  if (!account || !account.isActive) {
    return res.status(400).json({ error: "حساب نقدی یا بانکی فعال پیدا نشد." });
  }
  if (!category || !category.isActive || !["INCOME", "EXPENSE"].includes(category.kind)) {
    return res.status(400).json({ error: "دسته‌بندی مالی فعال و معتبر پیدا نشد." });
  }

  const direction = category.kind === "INCOME" ? "IN" : "OUT";
  const entryType = category.kind === "INCOME" ? "OTHER_INCOME" : "EXPENSE";
  const categoryAccountCode = resolveFinanceCategoryAccountCode(
    category,
    category.kind
  );

  const suppliedKey = String(req.body.idempotencyKey || "").trim();
  const idempotencyKey = /^[a-zA-Z0-9_-]{16,100}$/.test(suppliedKey)
    ? suppliedKey
    : `legacy-${randomUUID()}`;
  const sourceId = `DIRECT-${idempotencyKey}`;
  const counterparty = req.body.counterparty ? String(req.body.counterparty).trim().slice(0, 150) : null;
  const reference = req.body.reference ? String(req.body.reference).trim().slice(0, 150) : null;
  const entry = await prisma.$transaction(async tx => {
    const existing = await tx.cashLedgerEntry.findFirst({
      where: {
        sourceType: "DIRECT_CASH_TRANSACTION",
        sourceId,
        entryType
      },
      include: { category: true, account: true, recordedBy: true }
    });
    if (existing) {
      const same = existing.accountId === accountId &&
        existing.categoryId === categoryId &&
        existing.direction === direction &&
        BigInt(existing.amount) === amount &&
        existing.description === description &&
        existing.counterparty === counterparty &&
        existing.reference === reference &&
        (!req.body.occurredAt || existing.occurredAt.getTime() === occurredAt.getTime());
      if (!same) {
        throw Object.assign(new Error("شناسه تکرار این تراکنش قبلاً با اطلاعات متفاوت استفاده شده است."), { status: 409 });
      }
      const journal = await tx.journalEntry.findFirst({
        where: { sourceType: "DIRECT_CASH_TRANSACTION", sourceId },
        select: { id: true, status: true }
      });
      if (!journal || journal.status !== "POSTED") {
        throw Object.assign(new Error("سند دفتر کل تراکنش پیدا نشد؛ ثبت مجدد برای جلوگیری از مغایرت متوقف شد."), { status: 409 });
      }
      return existing;
    }

    const created = await tx.cashLedgerEntry.create({
      data: {
        accountId,
        categoryId,
        direction,
        entryType,
        amount,
        sourceType: "DIRECT_CASH_TRANSACTION",
        sourceId,
        status: "POSTED",
        occurredAt,
        description,
        counterparty,
        reference,
        recordedById: req.staff.id
      },
      include: { category: true, account: true, recordedBy: true }
    });

    await ensureChartOfAccounts(tx);
    const cashAccountId = await linkedCashChartId(tx, accountId);
    await createJournalEntry(tx, {
      sourceType: "DIRECT_CASH_TRANSACTION",
      sourceId,
      occurredAt,
      recordedById: req.staff.id,
      description,
      lines: category.kind === "INCOME"
        ? [
            { accountId: cashAccountId, debit: amount, credit: 0n },
            { accountCode: categoryAccountCode, debit: 0n, credit: amount }
          ]
        : [
            { accountCode: categoryAccountCode, debit: amount, credit: 0n },
            { accountId: cashAccountId, debit: 0n, credit: amount }
          ]
    });
    return created;
  });

  const balance = await cashBalance(prisma, accountId);
  res.status(201).json({
    entry: { ...entry, amount: entry.amount.toString() },
    balance
  });
}));



// گزارش جامع درآمد و هزینه بر اساس تراکنش‌های ثبت‌شده


app.get("/admin/finance/incomes", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : {};
  const page = Math.max(1, Number.parseInt(req.query.page || "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize || "50", 10) || 50));
  const [rows, totalCount] = await Promise.all([
    prisma.incomeRecord.findMany({ where, include: { category: true, receipts: { include: { account: true } } }, orderBy: [{ incurredAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize }),
    prisma.incomeRecord.count({ where })
  ]);
  const { calculateIncomeBalance } = await import("./income-balance.js");
  res.json({ incomes: rows.map(x => {
    const b = calculateIncomeBalance(x);
    return { ...x, totalAmount: x.totalAmount.toString(),
      receipts: x.receipts.map(r => ({ ...r, amount: r.amount.toString() })),
      balance: { received: b.received.toString(), remaining: b.remaining.toString(), status: b.status }
    };
  }) , pagination: { page, pageSize, totalCount, totalPages: Math.max(1, Math.ceil(totalCount / pageSize)), hasPrevious: page > 1, hasNext: page * pageSize < totalCount } });
}));

app.post("/admin/finance/incomes", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const title = String(req.body.title || "").trim();
  const categoryId = String(req.body.categoryId || "").trim();
  if (title.length < 2 || title.length > 150 || !categoryId)
    return res.status(400).json({ error: "عنوان و دسته‌بندی معتبر الزامی است." });
  const category = await prisma.financeCategory.findUnique({ where: { id: categoryId } });
  if (!category || !category.isActive || category.kind !== "INCOME")
    return res.status(400).json({ error: "دسته‌بندی درآمد فعال پیدا نشد." });
  const income = await prisma.incomeRecord.create({ data: {
    title, categoryId, totalAmount: cashAmount(req.body.totalAmount),
    incurredAt: cashDate(req.body.incurredAt),
    dueAt: req.body.dueAt ? cashDate(req.body.dueAt) : null,
    description: req.body.description ? String(req.body.description).trim().slice(0, 1000) : null,
    counterparty: req.body.counterparty ? String(req.body.counterparty).trim().slice(0, 150) : null,
    note: req.body.note ? String(req.body.note).trim().slice(0, 1000) : null,
    createdById: req.staff.id
  }, include: { category: true } });
  res.status(201).json({ income: { ...income, totalAmount: income.totalAmount.toString() } });
}));

app.patch("/admin/finance/incomes/:id", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const current = await prisma.incomeRecord.findUnique({ where: { id: req.params.id }, include: { receipts: true } });
  if (!current) return res.status(404).json({ error: "درآمد پیدا نشد." });
  if (current.status !== "DRAFT" || current.receipts.length)
    return res.status(409).json({ error: "فقط پیش‌نویس بدون دریافت قابل ویرایش است." });
  const data = {};
  if (req.body.title !== undefined) {
    const title = String(req.body.title).trim();
    if (title.length < 2 || title.length > 150) return res.status(400).json({ error: "عنوان نامعتبر است." });
    data.title = title;
  }
  if (req.body.totalAmount !== undefined) data.totalAmount = cashAmount(req.body.totalAmount);
  if (req.body.incurredAt !== undefined) data.incurredAt = cashDate(req.body.incurredAt);
  if (req.body.dueAt !== undefined) data.dueAt = req.body.dueAt ? cashDate(req.body.dueAt) : null;
  if (req.body.description !== undefined) data.description = String(req.body.description || "").trim().slice(0, 1000) || null;
  if (req.body.counterparty !== undefined) data.counterparty = String(req.body.counterparty || "").trim().slice(0, 150) || null;
  if (req.body.categoryId !== undefined) {
    const c = await prisma.financeCategory.findUnique({ where: { id: String(req.body.categoryId) } });
    if (!c || !c.isActive || c.kind !== "INCOME") return res.status(400).json({ error: "دسته‌بندی درآمد معتبر نیست." });
    data.categoryId = c.id;
  }
  const income = await prisma.incomeRecord.update({ where: { id: current.id }, data });
  res.json({ income: { ...income, totalAmount: income.totalAmount.toString() } });
}));

app.post("/admin/finance/incomes/:id/post", requireAuth, allowRoles("OWNER"), asyncRoute(async (req, res) => {
  const income = await prisma.$transaction(async tx => {
    const current = await tx.incomeRecord.findUnique({ where: { id: req.params.id }, include: { category: { include: { chartAccount: true } } } });
    if (!current) throw Object.assign(new Error("درآمد پیدا نشد."), { status: 404 });
    if (current.status !== "DRAFT") throw Object.assign(new Error("این سند پیش‌نویس نیست."), { status: 409 });
    if (!current.category?.isActive || current.category.kind !== "INCOME")
      throw Object.assign(new Error("دسته‌بندی درآمد غیرفعال یا نامعتبر است."), { status: 409 });
    const changed = await tx.incomeRecord.updateMany({
      where: { id: current.id, status: "DRAFT", updatedAt: current.updatedAt },
      data: { status: "POSTED", postedAt: new Date() }
    });
    if (changed.count !== 1) throw Object.assign(new Error("سند هم‌زمان تغییر کرده؛ دوباره تلاش کن."), { status: 409 });

    await ensureChartOfAccounts(tx);
    await createJournalEntry(tx, {
      sourceType: "OTHER_INCOME_ACCRUAL",
      sourceId: current.id,
      occurredAt: current.incurredAt,
      recordedById: req.staff.id,
      description: "ثبت درآمد تعهدی: " + current.title,
      lines: [
        { accountCode: "1100", debit: BigInt(current.totalAmount), credit: 0n },
        { accountCode: resolveFinanceCategoryAccountCode(current.category, "INCOME"), debit: 0n, credit: BigInt(current.totalAmount) }
      ]
    });

    return tx.incomeRecord.findUnique({ where: { id: current.id }, include: { category: true } });
  });
  res.json({ income: { ...income, totalAmount: income.totalAmount.toString() } });
}));

app.post("/admin/finance/incomes/:id/void", requireAuth, allowRoles("OWNER"), async (req, res) => {
  try {
    await prisma.$transaction(async tx => {
      const income = await tx.incomeRecord.findUnique({ where: { id: req.params.id }, include: { receipts: { select: { id: true } } } });
      if (!income) throw Object.assign(new Error("درآمد پیدا نشد."), { status: 404 });
      if (income.status === "VOIDED") return;
      if (!["DRAFT", "POSTED"].includes(income.status) || income.receipts.length)
        throw Object.assign(new Error("سند دارای دریافت یا وضعیت غیرقابل ابطال است."), { status: 409 });
      const voidedAt = new Date();
      if (income.status === "POSTED") {
        const original = await tx.journalEntry.findFirst({
          where: { sourceType: "OTHER_INCOME_ACCRUAL", sourceId: income.id },
          include: { lines: { include: { account: { select: { code: true } } } } }
        });
        requirePostedJournalEntry(original, "درآمد");
        if (original) {
          await createJournalEntry(tx, {
            sourceType: "OTHER_INCOME_VOID",
            sourceId: income.id,
            occurredAt: voidedAt,
            recordedById: req.staff.id,
            description: "سند معکوس ابطال درآمد: " + income.title,
            lines: original.lines.map(line => ({
              accountCode: line.account.code,
              debit: BigInt(line.credit),
              credit: BigInt(line.debit)
            }))
          });
        }
      }

      const changed = await tx.incomeRecord.updateMany({
        where: { id: income.id, status: income.status, updatedAt: income.updatedAt },
        data: { status: "VOIDED" }
      });
      if (changed.count !== 1) throw Object.assign(new Error("سند هم‌زمان تغییر کرده؛ دوباره تلاش کن."), { status: 409 });
    });
    res.json({ ok: true });
  } catch (e) { res.status(e.status || 500).json({ error: e.message || "ابطال درآمد انجام نشد." }); }
});

app.post("/admin/finance/incomes/:id/receipts", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const accountId = String(req.body.accountId || "").trim();
  const amount = cashAmount(req.body.amount);
  const receivedAt = cashDate(req.body.receivedAt);
  const idempotencyKey = String(req.body.idempotencyKey || "").trim();
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(idempotencyKey))
    return res.status(400).json({ error: "شناسه یکتای درخواست دریافت معتبر نیست." });
  const result = await prisma.$transaction(async tx => {
    const existing = await tx.incomeReceipt.findUnique({ where: { idempotencyKey } });
    if (existing) {
      if (existing.incomeId !== req.params.id || existing.accountId !== accountId || BigInt(existing.amount) !== BigInt(amount))
        throw Object.assign(new Error("این شناسه درخواست قبلاً برای دریافت دیگری استفاده شده است."), { status: 409 });
      const currentIncome = await tx.incomeRecord.findUnique({ where: { id: req.params.id }, include: { receipts: true } });
      if (!currentIncome) throw Object.assign(new Error("سند درآمد پیدا نشد."), { status: 404 });
      const { calculateIncomeBalance } = await import("./income-balance.js");
      return { receipt: existing, remaining: calculateIncomeBalance(currentIncome).remaining.toString() };
    }
    const income = await tx.incomeRecord.findUnique({ where: { id: req.params.id }, include: { receipts: true } });
    if (!income || income.status !== "POSTED")
      throw Object.assign(new Error("سند درآمد تأییدشده پیدا نشد."), { status: 404 });
    const { calculateIncomeBalance } = await import("./income-balance.js");
    const balance = calculateIncomeBalance(income);
    if (amount > balance.remaining)
      throw Object.assign(new Error("مبلغ دریافت از مانده درآمد بیشتر است."), { status: 400 });
    const locked = await tx.incomeRecord.updateMany({
      where: { id: income.id, status: "POSTED", updatedAt: income.updatedAt },
      data: { updatedAt: new Date() }
    });
    if (locked.count !== 1) throw Object.assign(new Error("سند هم‌زمان تغییر کرده؛ فهرست را تازه‌سازی کن."), { status: 409 });
    const account = await tx.cashAccount.findUnique({ where: { id: accountId } });
    if (!account || !account.isActive) throw Object.assign(new Error("حساب نقدی یا بانکی فعال پیدا نشد."), { status: 400 });
    const receipt = await tx.incomeReceipt.create({ data: {
      idempotencyKey,
      incomeId: income.id, accountId, amount, receivedAt,
      note: req.body.note ? String(req.body.note).trim().slice(0, 500) : null,
      recordedById: req.staff.id
    } });
    await recordCashLedgerOnce(tx, {
      accountId, direction: "IN", entryType: "OTHER_INCOME", amount,
      occurredAt: receivedAt, description: "دریافت درآمد: " + income.title,
      reference: receipt.id, sourceType: "INCOME_RECEIPT", sourceId: receipt.id,
      recordedById: req.staff.id
    });

    await ensureChartOfAccounts(tx);
    await createJournalEntry(tx, {
      sourceType: "INCOME_RECEIPT_SETTLEMENT",
      sourceId: receipt.id,
      occurredAt: receivedAt,
      recordedById: req.staff.id,
      description: "دریافت درآمد: " + income.title,
      lines: [
        { accountId: await linkedCashChartId(tx, accountId), debit: amount, credit: 0n },
        { accountCode: "1100", debit: 0n, credit: amount }
      ]
    });
    return { receipt, remaining: (balance.remaining - amount).toString() };
  });
  res.status(201).json({ receipt: { ...result.receipt, amount: result.receipt.amount.toString() }, remaining: result.remaining });
}));


app.get("/admin/finance/profit-loss", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const dateRange = parseIsoDateRange(req.query.from, req.query.to);
  if (!dateRange) {
    return res.status(400).json({ error: "بازه تاریخ معتبر نیست." });
  }
  const { from, toExclusive } = dateRange;

  const range = {};
  if (from) range.gte = from;
  if (toExclusive) range.lt = toExclusive;

  const salesWhere = { status: "DELIVERED" };
  const returnsWhere = { status: "COMPLETED" };
  if (from || toExclusive) {
    salesWhere.deliveredAt = range;
    returnsWhere.completedAt = range;
  }

  const [orders, returns, supplierReturns, financeEntries, expenseRecords, incomeRecords] = await Promise.all([
    prisma.order.findMany({
      where: salesWhere,
      select: { items: true }
    }),
    prisma.customerReturn.findMany({
      where: returnsWhere,
      include: { items: { include: { orderItem: true } } }
    }),
    prisma.supplierReturn.findMany({
      where: {
        status: "POSTED",
        ...(from || toExclusive ? { returnDate: range } : {})
      },
      select: { items: { select: { quantity: true, lineTotal: true, returnedLandedCost: true, returnedCostEstimated: true } } }
    }),
    prisma.cashLedgerEntry.findMany({
      where: {
        status: "POSTED",
        ...(from || toExclusive ? { occurredAt: range } : {}),
        entryType: { in: ["EXPENSE", "OTHER_INCOME", "CHEQUE_EXPENSE", "CHEQUE_EXPENSE_RECOVERY"] }
      },
      select: { entryType: true, direction: true, amount: true, sourceType: true }
    }),
    prisma.expenseRecord.findMany({
      where: {
        status: "POSTED",
        ...(from || toExclusive ? { incurredAt: range } : {})
      },
      select: { totalAmount: true, status: true }
    }),
    prisma.incomeRecord.findMany({
      where: { status: "POSTED", ...(from || toExclusive ? { incurredAt: range } : {}) },
      select: { totalAmount: true, status: true }
    })
  ]);

  const { calculatePeriodProfit } = await import("./profit-calculation.js");
  const sales = calculatePeriodProfit({
    orderItems: orders.flatMap(order => order.items),
    completedReturns: returns
  });

  // پرداخت هزینه‌های تعهدی دوباره هزینه محسوب نمی‌شوند.
  const {
    excludeExpensePaymentEntries,
    calculatePostedExpenseTotal
  } = await import("./expense-profit-totals.js");
  const legacyEntries = excludeExpensePaymentEntries(financeEntries.filter(x => x.sourceType !== "INCOME_RECEIPT"));
  const { calculateFinancePeriodTotals } = await import("./finance-period-totals.js");
  const legacyTotals = calculateFinancePeriodTotals(legacyEntries);
  const accrualExpenses = calculatePostedExpenseTotal(expenseRecords);
  const { calculateSupplierReturnCostAdjustmentDetails } = await import("./supplier-return-profit-adjustment.js");
  const supplierReturnCost = calculateSupplierReturnCostAdjustmentDetails(supplierReturns);
  const supplierReturnAdjustment = supplierReturnCost.adjustment;
  const operatingExpenses = legacyTotals.operatingExpenses + accrualExpenses + supplierReturnAdjustment;
  const { calculatePostedIncomeTotal } = await import("./income-balance.js");
  const accruedIncome = calculatePostedIncomeTotal(incomeRecords);
  const otherIncome = legacyTotals.otherIncome + accruedIncome;

  const grossProfit = sales.grossProfit;
  const costCoverage = sales.costCoverage === "COMPLETE" && supplierReturnCost.estimatedItemCount === 0
    ? "COMPLETE" : "INCOMPLETE";
  const netProfit = costCoverage !== "COMPLETE" || grossProfit === null
    ? null
    : grossProfit - operatingExpenses + otherIncome;

  const asText = value => value === null ? null : value.toString();
  res.json({
    sales: {
      grossSales: asText(sales.grossSales),
      returnedRevenue: asText(sales.returnedRevenue),
      netSales: asText(sales.netSales),
      soldCost: asText(sales.soldCost),
      recoveredCost: asText(sales.recoveredCost),
      costOfGoodsSold: asText(sales.costOfGoodsSold),
      grossProfit: asText(sales.grossProfit),
      unknownCostQuantity: sales.unknownCostQuantity,
      estimatedCostQuantity: sales.estimatedCostQuantity,
      unknownReturnedCostQuantity: sales.unknownReturnedCostQuantity,
      estimatedReturnedCostQuantity: sales.estimatedReturnedCostQuantity,
      costCoverage: sales.costCoverage
    },
    operatingExpenses: asText(operatingExpenses),
    supplierReturnAdjustment: asText(supplierReturnAdjustment),
    supplierReturnEstimatedAdjustment: asText(supplierReturnCost.estimatedAdjustment),
    supplierReturnEstimatedItemCount: supplierReturnCost.estimatedItemCount,
    otherIncome: asText(otherIncome),
    accruedIncome: asText(accruedIncome),
    grossProfit: asText(grossProfit),
    netProfit: asText(netProfit),
    costCoverage
  });
}));

app.get("/admin/finance/report", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const from = parseIsoDateBoundary(req.query.from);
  const toExclusive = parseIsoDateBoundary(req.query.to, { exclusiveEnd: true });
  if (from === undefined || toExclusive === undefined) {
    return res.status(400).json({ error: "بازه تاریخ نامعتبر است." });
  }
  if (from && toExclusive && from >= toExclusive) {
    return res.status(400).json({ error: "تاریخ شروع نباید بعد از تاریخ پایان باشد." });
  }

  const page = Math.max(1, Math.min(1000000, Number.parseInt(req.query.page, 10) || 1));
  const pageSize = Math.max(1, Math.min(100, Number.parseInt(req.query.pageSize, 10) || 50));
  const direction = ["IN", "OUT"].includes(String(req.query.direction || ""))
    ? String(req.query.direction) : null;
  const categoryId = String(req.query.categoryId || "").slice(0, 128) || null;
  const hasCategoryFilter = Boolean(categoryId);
  const categoryFilter = categoryId === "uncategorized" ? null : categoryId;

  const baseWhere = { status: "POSTED" };
  if (from || toExclusive) {
    baseWhere.occurredAt = {};
    if (from) baseWhere.occurredAt.gte = from;
    if (toExclusive) baseWhere.occurredAt.lt = toExclusive;
  }
  const filteredWhere = {
    ...baseWhere,
    ...(direction ? { direction } : {}),
    ...(hasCategoryFilter ? { categoryId: categoryFilter } : {})
  };

  const nonOperatingTypes = new Set([
    "OPENING_BALANCE",
    "TRANSFER",
    "CHEQUE_CLEARANCE",
    "CHEQUE_EXPENSE_RECOVERY"
  ]);

  const [pageRows, totalCount, groupedRows] = await Promise.all([
    prisma.cashLedgerEntry.findMany({
      where: filteredWhere,
      include: { category: true, account: true },
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize
    }),
    prisma.cashLedgerEntry.count({ where: filteredWhere }),
    prisma.cashLedgerEntry.groupBy({
      by: ["direction", "entryType", "categoryId"],
      where: baseWhere,
      _sum: { amount: true },
      _count: { _all: true }
    })
  ]);

  const categoryIds = [...new Set(groupedRows.map(row => row.categoryId).filter(Boolean))];
  const hasUncategorized = groupedRows.some(row => row.categoryId === null);
  const categoryRows = categoryIds.length
    ? await prisma.financeCategory.findMany({
        where: { id: { in: categoryIds } },
        select: { id: true, name: true }
      })
    : [];
  const categoryNames = new Map(categoryRows.map(row => [row.id, row.name]));

  let income = 0n;
  let expense = 0n;
  let refunds = 0n;
  let operationalCount = 0;
  const nonOperating = new Map();
  const categories = new Map();

  for (const row of groupedRows) {
    if (direction && row.direction !== direction) continue;
    if (hasCategoryFilter && row.categoryId !== categoryFilter) continue;
    const amount = row._sum.amount || 0n;
    const count = row._count._all || 0;

    if (nonOperatingTypes.has(row.entryType)) {
      const key = row.entryType + ":" + row.direction;
      const current = nonOperating.get(key) || {
        entryType: row.entryType, direction: row.direction, total: 0n, count: 0
      };
      current.total += amount;
      current.count += count;
      nonOperating.set(key, current);
      continue;
    }

    operationalCount += count;
    if (row.direction === "IN") income += amount;
    if (row.direction === "OUT") {
      expense += amount;
      if (row.entryType === "REFUND") refunds += amount;
    }

    if (row.direction !== "OUT" || row.entryType === "REFUND") continue;
    const key = (row.categoryId || "uncategorized") + ":" + row.direction;
    const current = categories.get(key) || {
      categoryId: row.categoryId || null,
      categoryName: categoryNames.get(row.categoryId) || "بدون دسته",
      direction: row.direction,
      total: 0n,
      count: 0
    };
    current.total += amount;
    current.count += count;
    categories.set(key, current);
  }

  const monthParams = [];
  let monthWhere = '"status" = \'POSTED\'';
  if (from) {
    monthParams.push(from);
    monthWhere += ' AND "occurredAt" >= $' + monthParams.length;
  }
  if (toExclusive) {
    monthParams.push(toExclusive);
    monthWhere += ' AND "occurredAt" < $' + monthParams.length;
  }
  monthWhere += ' AND "entryType" NOT IN (\'OPENING_BALANCE\', \'TRANSFER\', \'CHEQUE_CLEARANCE\', \'CHEQUE_EXPENSE_RECOVERY\')';
  if (direction) {
    monthParams.push(direction);
    monthWhere += ' AND "direction" = $' + monthParams.length;
  }
  if (hasCategoryFilter) {
    if (categoryFilter === null) {
      monthWhere += ' AND "categoryId" IS NULL';
    } else {
      monthParams.push(categoryFilter);
      monthWhere += ' AND "categoryId" = $' + monthParams.length;
    }
  }
  const monthlyRows = await prisma.$queryRawUnsafe(
    'SELECT date_trunc(\'month\', "occurredAt") AS "month", "direction", SUM("amount")::text AS "total" FROM "CashLedgerEntry" WHERE ' +
    monthWhere + ' GROUP BY 1, 2 ORDER BY 1 ASC',
    ...monthParams
  );

  const serialize = value => value.toString();
  res.json({
    from: req.query.from || null,
    to: req.query.to || null,
    count: totalCount,
    totalCount,
    operationalCount,
    income: serialize(income),
    expense: serialize(expense),
    refunds: serialize(refunds),
    operatingExpenseExcludingRefunds: serialize(expense - refunds),
    net: serialize(income - expense),
    netLabel: "خالص جریان عملیاتی نقدی",
    nonOperatingMovements: Array.from(nonOperating.values()).map(item => ({
      ...item, total: serialize(item.total)
    })),
    entries: pageRows.map(row => ({
      id: row.id,
      direction: row.direction,
      entryType: row.entryType,
      amount: row.amount.toString(),
      occurredAt: row.occurredAt,
      description: row.description,
      counterparty: row.counterparty,
      reference: row.reference,
      categoryId: row.categoryId,
      categoryName: row.category?.name || "بدون دسته",
      accountName: row.account?.name || "—"
    })),
    categories: Array.from(categories.values()).map(item => ({
      ...item, total: serialize(item.total)
    })),
    categoryOptions: categoryRows.map(row => ({ id: row.id, name: row.name })),
    hasUncategorized,
    monthly: monthlyRows.map(row => ({
      month: row.month,
      direction: row.direction,
      total: String(row.total || "0")
    })),
    pagination: {
      page, pageSize, totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
      hasPrevious: page > 1,
      hasNext: page * pageSize < totalCount
    }
  });
}));


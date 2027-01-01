import { validateProductReviewInput } from "./product-reviews.js";
import { validateContestOptions } from "./club-contests.js";
import { summarizePollVoteGroups, validatePollOptions } from "./club-polls.js";
import { getDailyClubQuiz } from "./club-quiz.js";
import { isClubMissionRule, buildClubMissionEntryData, getIranWeekStart, getIranDayStart, getClubMissionLimitState } from "./club-missions.js";
import { randomBytes, randomUUID } from "node:crypto";
import { Router } from "express";
import { summarizeClubPointGroups, canRequestClubReward } from "./club-points.js";
import { parseClubAdminPagination, buildClubAdminPagination } from "./club-admin-pagination.js";
import { isClubRewardAvailable } from "./club-reward-availability.js";
import { z } from "zod";
import { prisma } from "./db.js";
import { normalizeIranMobile } from "./mobile.js";
import { generateOtp, hashOtp, verifyOtp } from "./customer-otp.js";
import { sendSms } from "./sms-gateway.js";
import { getClientIp } from "./client-ip.js";
import { calculateVariantPrices, resolveUnitPrice } from "./pricing-engine.js";
import { getPricingSettings } from "./pricing-service.js";
import {
  createCustomerSession,
  requireCustomerAuth,
  optionalCustomerAuth,
  revokeCustomerSession
} from "./customer-auth.js";

const router = Router();

const OTP_TTL_MS = 20 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;
const OTP_RATE_WINDOW_MS = 5 * 60 * 1000;
const OTP_MAX_REQUESTS_PER_WINDOW = 5;
const OTP_MAX_ATTEMPTS = 5;

const requestLimiter = new Map();
let nextRequestLimiterCleanupAt = 0;

function limitRequest(key, max, windowMs) {
  const now = Date.now();

  if (now >= nextRequestLimiterCleanupAt) {
    for (const [bucketKey, bucket] of requestLimiter) {
      if (bucket.resetAt <= now) requestLimiter.delete(bucketKey);
    }
    nextRequestLimiterCleanupAt = now + 60 * 1000;
  }

  let entry = requestLimiter.get(key);

  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    requestLimiter.set(key, entry);
  }

  entry.count += 1;
  return entry.count <= max;
}

const requestSchema = z.object({
  mobile: z.string().trim().min(8).max(20)
}).strict();

router.post("/request-otp", async (req, res, next) => {
  try {
    const body = requestSchema.parse(req.body);
    const mobile = normalizeIranMobile(body.mobile);

    if (!mobile) {
      return res.status(400).json({
        message: "شماره موبایل معتبر وارد کنید."
      });
    }

    const ip = getClientIp(req);

    if (!limitRequest(`ip:${ip}`, 10, 15 * 60 * 1000)) {
      return res.status(429).json({
        message: "تعداد درخواست‌ها از این اینترنت بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
        retryAfterSeconds: 15 * 60
      });
    }

    const code = generateOtp();
    const now = new Date();
    const requestResult = await prisma.$transaction(async tx => {
      // Enforce the IP bucket in PostgreSQL so multiple API instances share one limit.
      // Lock order is always IP first, then mobile, to avoid cross-key deadlocks.
      if (ip !== "unknown") {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${ip}), hashtext('radin-customer-login-ip')) IS NULL AS lock_result_is_null`;
      }
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${mobile}), hashtext('radin-customer-login-otp')) IS NULL AS lock_result_is_null`;

      const ipWindowStart = new Date(now.getTime() - 15 * 60 * 1000);
      if (ip !== "unknown") {
        const ipRequestCount = await tx.customerOtp.count({
          where: { requestedIp: ip, purpose: "LOGIN", createdAt: { gt: ipWindowStart } }
        });
        if (ipRequestCount >= 10) {
          return { status: "IP_RATE_LIMIT", retryAfterSeconds: 15 * 60 };
        }
      }

      const recentOtp = await tx.customerOtp.findFirst({
        where: {
          mobile,
          purpose: "LOGIN",
          createdAt: { gt: new Date(now.getTime() - OTP_RESEND_MS) }
        },
        orderBy: { createdAt: "desc" }
      });
      if (recentOtp) {
        return {
          status: "RESEND_WAIT",
          retryAfterSeconds: Math.max(1, Math.ceil((recentOtp.createdAt.getTime() + OTP_RESEND_MS - now.getTime()) / 1000))
        };
      }

      const mobileWindowStart = new Date(now.getTime() - OTP_RATE_WINDOW_MS);
      const mobileRequestCount = await tx.customerOtp.count({
        where: { mobile, purpose: "LOGIN", createdAt: { gt: mobileWindowStart } }
      });

      if (mobileRequestCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
        const latestOtp = await tx.customerOtp.findFirst({
          where: { mobile, purpose: "LOGIN", createdAt: { gt: mobileWindowStart } },
          orderBy: { createdAt: "desc" }
        });
        return {
          status: "RATE_LIMIT",
          retryAfterSeconds: Math.max(1, Math.ceil((latestOtp.createdAt.getTime() + OTP_RATE_WINDOW_MS - now.getTime()) / 1000))
        };
      }

      await tx.customerOtp.updateMany({
        where: { mobile, purpose: "LOGIN", consumedAt: null },
        data: { consumedAt: now }
      });

      await tx.customerOtp.create({
        data: {
          mobile,
          purpose: "LOGIN",
          codeHash: hashOtp(mobile, "LOGIN", code),
          expiresAt: new Date(now.getTime() + OTP_TTL_MS),
          maxAttempts: OTP_MAX_ATTEMPTS,
          requestedIp: ip
        }
      });

      return {
        status: "CREATED",
        requestCount: mobileRequestCount + 1
      };
    });

    if (requestResult.status === "RESEND_WAIT") {
      return res.status(429).json({
        message: "برای دریافت کد جدید کمی صبر کنید.",
        retryAfterSeconds: requestResult.retryAfterSeconds
      });
    }
    if (requestResult.status === "RATE_LIMIT") {
      return res.status(429).json({
        message: "پنج درخواست اخیر ثبت شده است؛ پنج دقیقه پس از آخرین درخواست دوباره تلاش کنید.",
        retryAfterSeconds: requestResult.retryAfterSeconds
      });
    }
    if (requestResult.status === "IP_RATE_LIMIT") {
      return res.status(429).json({
        message: "تعداد درخواست‌ها از این اینترنت بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
        retryAfterSeconds: requestResult.retryAfterSeconds
      });
    }

    const resendAfterSeconds = requestResult.requestCount >= OTP_MAX_REQUESTS_PER_WINDOW
      ? OTP_RATE_WINDOW_MS / 1000
      : OTP_RESEND_MS / 1000;

    try {
      const gatewayMessage = await sendSms(
        `+98${mobile.slice(1)}`,
        `کد ورود به فروشگاه رادین: ${code}\nاعتبار کد: ۲۰ دقیقه`
      );
      console.info("[customer-otp] SMS accepted by gateway", { messageId: gatewayMessage.id });
      await prisma.customerOtp.updateMany({
        where: {
          mobile,
          purpose: "LOGIN",
          consumedAt: null,
          codeHash: hashOtp(mobile, "LOGIN", code)
        },
        data: {
          expiresAt: new Date(Date.now() + OTP_TTL_MS)
        }
      });
    } catch (error) {
      await prisma.customerOtp.updateMany({
        where: {
          mobile,
          purpose: "LOGIN",
          consumedAt: null,
          codeHash: hashOtp(mobile, "LOGIN", code)
        },
        data: { consumedAt: new Date() }
      });

      console.error("[customer-otp] SMS gateway delivery failed", {
        errorName: error?.name || "Error",
        errorMessage: String(error?.message || "Unknown gateway error").slice(0, 240)
      });
      return res.status(502).json({
        message: "ارسال پیامک از درگاه انجام نشد؛ پس از پایان شمارش‌معکوس دوباره تلاش کن.",
        retryAfterSeconds: resendAfterSeconds
      });
    }

    return res.json({
      message: "اگر شماره معتبر باشد، کد تأیید برای آن ارسال می‌شود.",
      retryAfterSeconds: resendAfterSeconds
    });
  } catch (error) {
    next(error);
  }
});

router.post("/verify-otp", async (req, res, next) => {
  try {
    const body = z.object({
      mobile: z.string().trim().min(8).max(20),
      code: z.string().regex(/^[0-9]{6}$/),
      fullName: z.string().trim().min(2).max(120).optional()
    }).strict().parse(req.body);

    const mobile = normalizeIranMobile(body.mobile);

    if (!mobile) {
      return res.status(400).json({
        message: "شماره موبایل معتبر نیست."
      });
    }

    const ip = getClientIp(req);

    if (!limitRequest(`verify-ip:${ip}`, 20, 15 * 60 * 1000) ||
        !limitRequest(`verify-mobile:${mobile}`, 10, 15 * 60 * 1000)) {
      return res.status(429).json({
        message: "تعداد تلاش‌ها بیش از حد مجاز است."
      });
    }

    const result = await prisma.$transaction(async tx => {
      const otp = await tx.customerOtp.findFirst({
        where: {
          mobile,
          purpose: "LOGIN",
          consumedAt: null
        },
        orderBy: { createdAt: "desc" }
      });

      if (!otp || otp.expiresAt <= new Date() ||
          otp.attempts >= otp.maxAttempts) {
        return { status: "INVALID" };
      }

      if (!verifyOtp(mobile, "LOGIN", body.code, otp.codeHash)) {
        await tx.customerOtp.updateMany({
          where: {
            id: otp.id,
            consumedAt: null,
            attempts: { lt: otp.maxAttempts }
          },
          data: { attempts: { increment: 1 } }
        });

        return { status: "INVALID" };
      }

      const existing = await tx.customer.findUnique({
        where: { mobile }
      });

      if (!existing && !body.fullName) {
        return { status: "NAME_REQUIRED" };
      }

      if (existing && !existing.isActive) {
        return { status: "INACTIVE" };
      }

      const consumed = await tx.customerOtp.updateMany({
        where: {
          id: otp.id,
          consumedAt: null,
          expiresAt: { gt: new Date() },
          attempts: { lt: otp.maxAttempts }
        },
        data: { consumedAt: new Date() }
      });

      if (consumed.count !== 1) {
        return { status: "INVALID" };
      }

      const customer = existing
        ? await tx.customer.update({
            where: { id: existing.id },
            data: { mobileVerifiedAt: new Date() }
          })
        : await tx.customer.create({
            data: {
              mobile,
              fullName: body.fullName,
              mobileVerifiedAt: new Date()
            }
          });

      return { status: "SUCCESS", customer };
    }, { isolationLevel: "Serializable" });

    if (result.status === "NAME_REQUIRED") {
      return res.status(400).json({
        message: "برای تکمیل ثبت‌نام، نام و نام خانوادگی را وارد کنید."
      });
    }

    if (result.status === "INACTIVE") {
      return res.status(403).json({
        message: "امکان ورود به این حساب وجود ندارد."
      });
    }

    if (result.status !== "SUCCESS") {
      return res.status(400).json({
        message: "کد تأیید نامعتبر یا منقضی شده است."
      });
    }

    const session = await createCustomerSession(result.customer, req);

    return res.json({
      message: "ورود با موفقیت انجام شد.",
      token: session.token,
      expiresAt: session.expiresAt,
      customer: {
        id: result.customer.id,
        mobile: result.customer.mobile,
        fullName: result.customer.fullName
      }
    });
  } catch (error) {
    next(error);
  }
});
// Get authenticated customer profile
router.get("/me", requireCustomerAuth, (req, res) => {
  const customer = req.customer;

  return res.json({
    customer: {
      id: customer.id,
      mobile: customer.mobile,
      fullName: customer.fullName,
      mobileVerifiedAt: customer.mobileVerifiedAt,
      createdAt: customer.createdAt
    }
  });
});

// List only wholesale applications belonging to the authenticated customer
router.get("/wholesale-applications", requireCustomerAuth, async (req, res, next) => {
  try {
    const applications = await prisma.wholesaleApplication.findMany({
      where: { customerId: req.customer.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        type: true,
        status: true,
        businessName: true,
        city: true,
        createdAt: true,
        updatedAt: true,
        reviewedAt: true
      }
    });

    return res.json({ applications });
  } catch (error) {
    next(error);
  }
});

// Logout and revoke current customer session
router.post("/logout", requireCustomerAuth, async (req, res, next) => {
  try {
    await revokeCustomerSession(req.customerSession.id);

    return res.json({
      message: "با موفقیت از حساب خارج شدید."
    });
  } catch (error) {
    next(error);
  }
});

// List addresses belonging to the authenticated customer
router.get("/store-credit", requireCustomerAuth, async (req, res, next) => {
  try {
    const entries = await prisma.customerCreditEntry.findMany({
      where: { customerId: req.customer.id },
      select: { entryType: true, amount: true }
    });
    const balance = entries.reduce((sum, item) =>
      sum + (item.entryType === "CREDIT" ? BigInt(item.amount) : -BigInt(item.amount)), 0n);
    return res.json({
      creditBalance: balance.toString(),
      availableCredit: (balance > 0n ? balance : 0n).toString()
    });
  } catch (error) {
    next(error);
  }
});

router.get("/addresses", requireCustomerAuth, async (req, res, next) => {
  try {
    const addresses = await prisma.customerAddress.findMany({
      where: { customerId: req.customer.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }]
    });

    return res.json({ addresses });
  } catch (error) {
    next(error);
  }
});

// Create an address for the authenticated customer
router.post("/addresses", requireCustomerAuth, async (req, res, next) => {
  try {
    const body = z.object({
      title: z.string().trim().min(1).max(50),
      recipientName: z.string().trim().min(2).max(120),
      recipientMobile: z.string().trim().min(8).max(20),
      province: z.string().trim().min(2).max(80),
      city: z.string().trim().min(2).max(80),
      address: z.string().trim().min(5).max(1000),
      postalCode: z.string().trim().max(20).optional().nullable(),
      plaque: z.string().trim().max(30).optional().nullable(),
      unit: z.string().trim().max(30).optional().nullable(),
      isDefault: z.boolean().optional()
    }).strict().parse(req.body);

    const recipientMobile = normalizeIranMobile(body.recipientMobile);

    if (!recipientMobile) {
      return res.status(400).json({
        message: "شماره موبایل گیرنده معتبر نیست."
      });
    }

    const address = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${req.customer.id}), hashtext('radin-customer-addresses')) IS NULL AS lock_result_is_null`;
      const addressCount = await tx.customerAddress.count({
        where: { customerId: req.customer.id }
      });
      const makeDefault = body.isDefault === true || addressCount === 0;

      if (makeDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId: req.customer.id },
          data: { isDefault: false }
        });
      }

      return tx.customerAddress.create({
        data: {
          ...body,
          recipientMobile,
          customerId: req.customer.id,
          isDefault: makeDefault
        }
      });
    });

    return res.status(201).json({
      message: "آدرس با موفقیت ثبت شد.",
      address
    });
  } catch (error) {
    next(error);
  }
});
// Update an address owned by the authenticated customer
router.put("/addresses/:id", requireCustomerAuth, async (req, res, next) => {
  try {
    const body = z.object({
      title: z.string().trim().min(1).max(50).optional(),
      recipientName: z.string().trim().min(2).max(120).optional(),
      recipientMobile: z.string().trim().min(8).max(20).optional(),
      province: z.string().trim().min(2).max(80).optional(),
      city: z.string().trim().min(2).max(80).optional(),
      address: z.string().trim().min(5).max(1000).optional(),
      postalCode: z.string().trim().max(20).nullable().optional(),
      plaque: z.string().trim().max(30).nullable().optional(),
      unit: z.string().trim().max(30).nullable().optional(),
      isDefault: z.boolean().optional()
    }).strict().parse(req.body);

    if (Object.keys(body).length === 0) {
      return res.status(400).json({ message: "اطلاعاتی برای ویرایش ارسال نشده است." });
    }

    const data = { ...body };

    if (body.recipientMobile !== undefined) {
      data.recipientMobile = normalizeIranMobile(body.recipientMobile);
      if (!data.recipientMobile) {
        return res.status(400).json({ message: "شماره موبایل معتبر نیست." });
      }
    }

    const address = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${req.customer.id}), hashtext('radin-customer-addresses')) IS NULL AS lock_result_is_null`;
      const existing = await tx.customerAddress.findFirst({
        where: { id: req.params.id, customerId: req.customer.id }
      });

      if (!existing) return null;

      if (data.isDefault === true) {
        await tx.customerAddress.updateMany({
          where: { customerId: req.customer.id },
          data: { isDefault: false }
        });
      }

      if (data.isDefault === false && existing.isDefault) {
        const other = await tx.customerAddress.findFirst({
          where: { customerId: req.customer.id, id: { not: existing.id } }
        });
        if (other) {
          await tx.customerAddress.update({
            where: { id: other.id },
            data: { isDefault: true }
          });
        }
      }

      return tx.customerAddress.update({
        where: { id: existing.id },
        data
      });
    });

    if (!address) {
      return res.status(404).json({ message: "آدرس پیدا نشد." });
    }

    return res.json({ message: "آدرس ویرایش شد.", address });
  } catch (error) {
    next(error);
  }
});

// Delete an address owned by the authenticated customer
router.delete("/addresses/:id", requireCustomerAuth, async (req, res, next) => {
  try {
    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${req.customer.id}), hashtext('radin-customer-addresses')) IS NULL AS lock_result_is_null`;
      const address = await tx.customerAddress.findFirst({
        where: { id: req.params.id, customerId: req.customer.id }
      });
      if (!address) return { notFound: true };

      await tx.customerAddress.delete({
        where: { id: address.id }
      });

      if (address.isDefault) {
        const nextAddress = await tx.customerAddress.findFirst({
          where: { customerId: req.customer.id },
          orderBy: { createdAt: "desc" }
        });

        if (nextAddress) {
          await tx.customerAddress.update({
            where: { id: nextAddress.id },
            data: { isDefault: true }
          });
        }
      }
      return { notFound: false };
    });

    if (result.notFound) {
      return res.status(404).json({ message: "آدرس پیدا نشد." });
    }

    return res.json({ message: "آدرس حذف شد." });
  } catch (error) {
    next(error);
  }
});
// Get order history of the authenticated customer
router.get("/orders", requireCustomerAuth, async (req, res, next) => {
  try {
    const requestedPage = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const requestedLimit = Number.parseInt(req.query.limit, 10) || 10;
    const limit = Math.min(50, Math.max(1, requestedLimit));
    const total = await prisma.order.count({
      where: { customerId: req.customer.id }
    });
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const orders = await prisma.order.findMany({
      where: {
        customerId: req.customer.id
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" }
      ],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        items: {
          select: {
            productTitle: true,
            variantTitle: true,
            unitPrice: true,
            quantity: true,
            lineTotal: true,
            warrantyEnabled: true,
            warrantyMonths: true,
            warrantyTerms: true,
            warrantyStartAt: true,
            warrantyEndAt: true
          }
        },
        customerReturns: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: {
            id: true, returnNumber: true, status: true, reason: true,
            decision: true, refundAmount: true, storeCreditAmount: true,
            createdAt: true, completedAt: true,
            items: {
              select: {
                quantity: true, lineTotal: true, reason: true,
                orderItem: { select: { productTitle: true, variantTitle: true } }
              }
            }
          }
        }
      }
    });

    const formattedOrders = orders.map(order => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      shippingMethod: order.shippingMethod,
      shippingTrackingCode: order.shippingTrackingCode,
      totalAmount: String(order.totalAmount),
      createdAt: order.createdAt,
      recipientName: order.recipientName,
      recipientMobile: order.recipientMobile,
      province: order.province,
      city: order.city,
      address: order.address,
      postalCode: order.postalCode,
      addressTitle: order.addressTitle,
      plaque: order.plaque,
      unit: order.unit,
      notes: order.notes,
      items: order.items.map(item => ({
        productTitle: item.productTitle,
        variantTitle: item.variantTitle,
        unitPrice: String(item.unitPrice),
        quantity: item.quantity,
        lineTotal: String(item.lineTotal),
        warrantyEnabled: Boolean(item.warrantyEnabled),
        warrantyMonths: item.warrantyMonths ?? null,
        warrantyTerms: item.warrantyTerms ?? null,
        warrantyStartAt: item.warrantyStartAt,
        warrantyEndAt: item.warrantyEndAt
      })),
      customerReturns: (order.customerReturns || []).map(row => ({
        id: row.id, returnNumber: row.returnNumber, status: row.status,
        reason: row.reason, decision: row.decision,
        refundAmount: String(row.refundAmount ?? 0),
        storeCreditAmount: String(row.storeCreditAmount ?? 0),
        createdAt: row.createdAt, completedAt: row.completedAt,
        items: row.items.map(item => ({
          productTitle: item.orderItem?.productTitle || "",
          variantTitle: item.orderItem?.variantTitle || "",
          quantity: item.quantity, lineTotal: String(item.lineTotal), reason: item.reason
        }))
      }))
    }));

    return res.json({
      orders: formattedOrders,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasPrevious: page > 1,
        hasNext: page < totalPages
      }
    });
  } catch (error) {
    next(error);
  }
});

// Authenticated catalogue: return only pricing options permitted for this customer.
router.get("/products", requireCustomerAuth, async (req, res, next) => {
  try {
    const [cashWholesale, creditWholesale, settings] = await Promise.all([
      prisma.wholesaleApplication.findFirst({
        where: {
          customerId: req.customer.id,
          type: "CASH",
          status: "APPROVED"
        },
        select: { id: true }
      }),
      prisma.wholesaleApplication.findFirst({
        where: {
          customerId: req.customer.id,
          type: "CREDIT",
          status: "APPROVED",
          creditCheckStatus: "VERIFIED"
        },
        select: { id: true }
      }),
      getPricingSettings(prisma)
    ]);

    const permissions = {
      cashWholesale: Boolean(cashWholesale),
      creditWholesale: Boolean(creditWholesale)
    };
    const pricingType = permissions.cashWholesale
      ? "WHOLESALE_CASH"
      : permissions.creditWholesale
        ? "WHOLESALE_CHEQUE"
        : "RETAIL";

    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        variants: { some: { isActive: true } }
      },
      include: {
        category: {
          select: { id: true, name: true, parentId: true }
        },
        variants: {
          where: { isActive: true },
          select: {
            id: true,
            title: true,
            sku: true,
            retailPrice: true,
            wholesalePrice: true,
            stockQuantity: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const formatted = products.map(product => ({
      id: product.id,
      name: product.name,
      brand: product.brand,
      description: product.description,
      imageUrl: product.imageUrl,
      images: product.images,
      category: product.category,
      variants: product.variants.map(variant => {
        const prices = calculateVariantPrices(variant, settings);
        const pricingOptions = {};
        if (permissions.cashWholesale) {
          pricingOptions.wholesaleCash = Object.fromEntries(
            ["tier1", "tier2", "tier3"].map(tier => [
              tier,
              String(prices.wholesaleCash[tier])
            ])
          );
        }
        if (permissions.creditWholesale) {
          pricingOptions.wholesaleCheque = Object.fromEntries(
            [1, 2, 3].map(months => [
              months,
              Object.fromEntries(
                ["tier1", "tier2", "tier3"].map(tier => [
                  tier,
                  String(prices.wholesaleCheque[months][tier])
                ])
              )
            ])
          );
        }
        if (!permissions.cashWholesale && !permissions.creditWholesale) {
          pricingOptions.retail = String(prices.retail);
        }

        let displayPrice = prices.retail;
        if (pricingType === "WHOLESALE_CASH") {
          displayPrice = resolveUnitPrice(prices, "WHOLESALE_CASH", 1);
        } else if (pricingType === "WHOLESALE_CHEQUE") {
          displayPrice = resolveUnitPrice(prices, "WHOLESALE_CHEQUE", 1, 1);
        }

        return {
          id: variant.id,
          title: variant.title,
          sku: variant.sku,
          stockQuantity: variant.stockQuantity,
          displayPrice: String(displayPrice),
          pricingOptions
        };
      })
    }));

    return res.json({
      pricingType,
      permissions,
      products: formatted
    });
  } catch (error) {
    next(error);
  }
});


router.get("/club/loyalty", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    const pagination = parseClubAdminPagination(req.query, "loyalty");
    const loyaltyWhere = {
      customerId,
      sourceType: { in: ["CLUB_LOYALTY_EARNED", "CLUB_LOYALTY_ADJUSTMENT"] }
    };
    const [loyaltyGroups, storeCreditGroups, recentEntries, total] = await Promise.all([
      prisma.customerCreditEntry.groupBy({
        by: ["entryType"],
        where: loyaltyWhere,
        _sum: { amount: true }
      }),
      prisma.customerCreditEntry.groupBy({
        by: ["entryType"],
        where: { customerId },
        _sum: { amount: true }
      }),
      prisma.customerCreditEntry.findMany({
        where: loyaltyWhere,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: pagination.skip,
        take: pagination.pageSize,
        select: { id: true, entryType: true, amount: true, description: true, sourceType: true, createdAt: true }
      }),
      prisma.customerCreditEntry.count({ where: loyaltyWhere })
    ]);
    const sumType = (groups, type) => BigInt(groups.find(row => row.entryType === type)?._sum.amount ?? 0n);
    const earned = sumType(loyaltyGroups, "CREDIT");
    const reversed = sumType(loyaltyGroups, "DEBIT");
    const storeCreditNet = sumType(storeCreditGroups, "CREDIT") - sumType(storeCreditGroups, "DEBIT");
    res.json({
      retailRateBps: 2000,
      wholesaleRateBps: 1000,
      earned: earned.toString(),
      reversed: reversed.toString(),
      netIssued: (earned - reversed).toString(),
      availableStoreCredit: (storeCreditNet > 0n ? storeCreditNet : 0n).toString(),
      storeCreditDeficit: (storeCreditNet < 0n ? -storeCreditNet : 0n).toString(),
      recentEntries: recentEntries.map(entry => ({ ...entry, amount: entry.amount.toString() })),
      pagination: buildClubAdminPagination(pagination, total)
    });
  } catch (error) { next(error); }
});


router.get("/club/content", async (req, res, next) => {
  try {
    const now = new Date();
    // Public GET requests must remain read-only. Scheduled publishing and expiry
    // transitions are handled by the Club automation worker.
    const [items, newsItems] = await Promise.all([
      prisma.clubContent.findMany({
        where: {
          status: "PUBLISHED",
          audience: { in: ["ALL", "RETAIL", "WHOLESALE"] },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]
        },
        orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
        take: 30,
        select: {
          id: true, title: true, summary: true, body: true, type: true,
          imageUrl: true, sourceName: true, sourceUrl: true,
          featured: true, publishedAt: true
        }
      }),
      prisma.clubNewsItem.findMany({
        where: { status: "PUBLISHED", source: { is: { enabled: true } } },
        orderBy: [{ publishedAt: "desc" }],
        take: 30,
        select: {
          id: true, title: true, translatedTitle: true, excerpt: true,
          translatedSummary: true, translatedBody: true, imageUrl: true,
          externalUrl: true, publishedAt: true,
          source: { select: { name: true } }
        }
      })
    ]);
    const publishedNews = newsItems.map(item => ({
      id: "news:" + item.id,
      title: item.translatedTitle || item.title,
      summary: item.translatedSummary || item.excerpt,
      body: item.translatedBody || item.excerpt,
      type: "NEWS",
      imageUrl: item.imageUrl,
      sourceName: item.source?.name || "منبع خبری",
      sourceUrl: item.externalUrl,
      publishedAt: item.publishedAt
    }));
    res.json({ items: [...publishedNews, ...items] });
  } catch (error) { next(error); }
});


// کد دعوت اختصاصی و گزارش دعوت‌های عضو
router.get("/club/referrals/me", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    let customer = await prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, fullName: true, referralCode: true }
    });
    if (!customer) return res.status(404).json({ message: "حساب کاربری پیدا نشد." });

    if (!customer.referralCode) {
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let saved = false;
      for (let attempt = 0; attempt < 8 && !saved; attempt++) {
        const bytes = randomBytes(8);
        const code = Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
        try {
          customer = await prisma.customer.update({
            where: { id: customerId },
            data: { referralCode: code },
            select: { id: true, fullName: true, referralCode: true }
          });
          saved = true;
        } catch (error) {
          if (error.code !== "P2002") throw error;
        }
      }
      if (!saved) throw Object.assign(new Error("ساخت کد دعوت ممکن نشد؛ دوباره تلاش کنید."), { status: 503 });
    }

    const pagination = parseClubAdminPagination(req.query, "referrals");
    const [referrals, grouped] = await Promise.all([
      prisma.clubReferral.findMany({
        where: { inviterId: customerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: pagination.skip,
        take: pagination.pageSize,
        select: {
          id: true, status: true, createdAt: true, qualifiedAt: true,
          invitee: { select: { fullName: true } }
        }
      }),
      prisma.clubReferral.groupBy({
        by: ["status"],
        where: { inviterId: customerId },
        _count: { _all: true }
      })
    ]);
    const counts = { total: 0, pending: 0, qualified: 0, rewarded: 0 };
    for (const row of grouped) {
      const count = row._count?._all || 0;
      counts.total += count;
      if (row.status === "PENDING") counts.pending = count;
      if (row.status === "QUALIFIED") counts.qualified = count;
      if (row.status === "REWARDED") counts.rewarded = count;
    }
    res.json({
      referralCode: customer.referralCode,
      shareText: "به جمع رادین بپیوند! با هم دنیای فناوری را جذاب‌تر می‌کنیم.",
      counts,
      referrals,
      pagination: buildClubAdminPagination(pagination, counts.total)
    });
  } catch (error) { next(error); }
});

// مانده و گردش اعتبار حاصل از معرفی دوستان
router.get("/club/referrals/credits/me", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    const pagination = parseClubAdminPagination(req.query, "entries");
    const [entryGroups, usageGroups, history, total] = await Promise.all([
      prisma.clubReferralCreditEntry.groupBy({
        by: ["type"],
        where: { customerId },
        _sum: { amount: true }
      }),
      prisma.clubReferralCreditUsage.groupBy({
        by: ["status"],
        where: { customerId },
        _sum: { reservedAmount: true, spentAmount: true, returnedAmount: true }
      }),
      prisma.clubReferralCreditEntry.findMany({
        where: { customerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: pagination.skip,
        take: pagination.pageSize,
        select: { id: true, type: true, amount: true, description: true, createdAt: true }
      }),
      prisma.clubReferralCreditEntry.count({ where: { customerId } })
    ]);

    const entries = entryGroups.map(row => ({ type: row.type, amount: row._sum.amount ?? 0n }));
    const usages = usageGroups.map(row => ({
      status: row.status,
      reservedAmount: row._sum.reservedAmount ?? 0n,
      spentAmount: row._sum.spentAmount ?? 0n,
      returnedAmount: row._sum.returnedAmount ?? 0n
    }));
    const { calculateReferralCreditBalance } = await import("./club-referral-credit.js");
    const totals = calculateReferralCreditBalance({ entries, usages });
    const serialize = value => value.toString();
    res.json({
      earned: serialize(totals.earned),
      reversed: serialize(totals.reversed),
      reserved: serialize(totals.reserved),
      spent: serialize(totals.spent),
      returned: serialize(totals.returned),
      available: serialize(totals.available),
      balance: serialize(totals.available),
      deficit: serialize(totals.deficit),
      entries: history.map(x => ({ ...x, amount: serialize(x.amount) })),
      pagination: buildClubAdminPagination(pagination, total)
    });
  } catch (error) { next(error); }
});

// ثبت کد دعوت توسط عضو جدید
router.post("/club/referrals/accept", requireCustomerAuth, async (req, res, next) => {
 try {
  const customerId = req.customer.id;
  const code = String(req.body?.referralCode || "")
   .trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  if (code.length !== 8)
   return res.status(400).json({message:"کد دعوت باید ۸ کاراکتر باشد."});

  const referral = await prisma.$transaction(async tx => {
   const inviter = await tx.customer.findUnique({
    where: { referralCode: code },
    select: { id: true }
   });
   if (!inviter)
    throw Object.assign(new Error("این کد دعوت معتبر نیست."), { status: 404 });

   if (inviter.id === customerId)
    throw Object.assign(new Error("نمی‌توانید کد دعوت خودتان را ثبت کنید."), { status: 400 });

   const existing = await tx.clubReferral.findUnique({
    where: { inviteeId: customerId },
    select: { id: true }
   });
   if (existing)
    throw Object.assign(new Error("برای حساب شما قبلاً کد دعوت ثبت شده است."), { status: 409 });

   const previousPurchases = await tx.order.count({
    where: { customerId, status: "DELIVERED" }
   });
   if (previousPurchases > 0)
    throw Object.assign(new Error("کد دعوت فقط پیش از اولین خرید تکمیل‌شده قابل ثبت است."), { status: 409 });

   return tx.clubReferral.create({
    data: {
     inviterId: inviter.id,
     inviteeId: customerId,
     referralCode: code
    },
    select: { id: true, status: true, createdAt: true }
   });
  }, { isolationLevel: "Serializable" });

  res.status(201).json({
   message:"دعوت شما با موفقیت ثبت شد. پس از تکمیل شرایط دعوت، وضعیت آن به‌روزرسانی می‌شود.",
   referral
  });
 } catch (error) {
  if (error.code === "P2002")
   return res.status(409).json({message:"این حساب قبلاً در یک دعوت ثبت شده است."});
  if (error.code === "P2034")
   return res.status(409).json({message:"هم‌زمان وضعیت خرید شما تغییر کرده است؛ دوباره تلاش کنید."});
  next(error);
 }
});


// موجودی امتیاز فعالیت و هدایا؛ مستقل از خرید و اعتبار فاکتور
router.get("/club/points", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    const historyPagination = parseClubAdminPagination(req.query, "history");
    const requestsPagination = parseClubAdminPagination(req.query, "requests");
    const now = new Date();
    const [pointGroups, history, historyCount, rewards, requests, requestCount] = await Promise.all([
      prisma.clubPointEntry.groupBy({
        by: ["type", "status"],
        where: { customerId },
        _sum: { amount: true }
      }),
      prisma.clubPointEntry.findMany({
        where: { customerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: historyPagination.skip,
        take: historyPagination.pageSize
      }),
      prisma.clubPointEntry.count({ where: { customerId } }),
      prisma.clubReward.findMany({
        where: {
          isActive: true,
          stockQuantity: { gt: 0 },
          AND: [
            { OR: [{ availableFrom: null }, { availableFrom: { lte: now } }] },
            { OR: [{ availableUntil: null }, { availableUntil: { gt: now } }] }
          ]
        },
        orderBy: [{ pointsCost: "asc" }, { id: "asc" }],
        select: {
          id: true, title: true, description: true, imageUrl: true,
          pointsCost: true, stockQuantity: true, availableFrom: true, availableUntil: true
        }
      }),
      prisma.clubRewardRequest.findMany({
        where: { customerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: requestsPagination.skip,
        take: requestsPagination.pageSize,
        include: {
          reward: { select: { title: true, imageUrl: true, pointsCost: true } }
        }
      }),
      prisma.clubRewardRequest.count({ where: { customerId } })
    ]);
    const balance = summarizeClubPointGroups(pointGroups);
    res.json({
      balance, rewards, requests, history,
      historyPagination: buildClubAdminPagination(historyPagination, historyCount),
      requestsPagination: buildClubAdminPagination(requestsPagination, requestCount)
    });
  } catch (error) { next(error); }
});

// ماموریت‌های سفارشی باشگاه؛ فقط با تأیید مدیریت امتیاز قطعی می‌شود.
router.get("/club/missions", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    const now = new Date();
    const dayStart = getIranDayStart(now);
    const weekStart = getIranWeekStart(now);
    const rules = await prisma.clubPointRule.findMany({
      where: {
        key: { startsWith: "MISSION_" },
        enabled: true,
        requiresApproval: true,
        points: { gt: 0 },
        OR: [
          { dailyLimit: { gt: 0 } },
          { maxPerCustomer: { gt: 0 } }
        ]
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true, key: true, title: true, description: true, points: true,
        dailyLimit: true, maxPerCustomer: true
      }
    });
    const ids = rules.map(rule => rule.id);
    const [groups, todayGroups, weekGroups] = ids.length ? await Promise.all([
      prisma.clubPointEntry.groupBy({
        by: ["sourceId", "status"],
        where: {
          customerId, sourceType: "CLUB_MISSION",
          sourceId: { in: ids }, status: { in: ["PENDING", "POSTED"] }
        },
        _count: { _all: true }
      }),
      prisma.clubPointEntry.groupBy({
        by: ["sourceId"],
        where: {
          customerId, sourceType: "CLUB_MISSION",
          sourceId: { in: ids }, status: { in: ["PENDING", "POSTED"] },
          createdAt: { gte: dayStart }
        },
        _count: { _all: true }
      }),
      prisma.clubPointEntry.groupBy({
        by: ["sourceId"],
        where: {
          customerId, sourceType: "CLUB_MISSION",
          sourceId: { in: ids }, status: { in: ["PENDING", "POSTED"] },
          createdAt: { gte: weekStart }
        },
        _count: { _all: true }
      })
    ]) : [[], [], []];
    const counts = new Map();
    const today = new Map();
    const weekly = new Map();
    for (const row of groups) {
      const state = counts.get(row.sourceId) || { pending: 0, posted: 0 };
      if (row.status === "PENDING") state.pending = row._count?._all || 0;
      if (row.status === "POSTED") state.posted = row._count?._all || 0;
      counts.set(row.sourceId, state);
    }
    for (const row of todayGroups) today.set(row.sourceId, row._count?._all || 0);
    for (const row of weekGroups) weekly.set(row.sourceId, row._count?._all || 0);
    res.json({
      items: rules.filter(isClubMissionRule).map(rule => {
        const state = counts.get(rule.id) || { pending: 0, posted: 0 };
        const submitted = state.pending + state.posted;
        const submittedToday = today.get(rule.id) || 0;
        const submittedThisWeek = weekly.get(rule.id) || 0;
        const limitState = getClubMissionLimitState(rule, { submitted, submittedToday, submittedThisWeek });
        return {
          ...rule,
          submitted,
          pending: state.pending,
          posted: state.posted,
          submittedToday,
          submittedThisWeek,
          period: limitState.period,
          periodCount: limitState.periodCount,
          periodLimit: limitState.periodLimit,
          canSubmit: limitState.canSubmit
        };
      })
    });
  } catch (error) { next(error); }
});

router.post("/club/missions/:id/complete", requireCustomerAuth, async (req, res, next) => {
  try {
    const evidence = z.string().trim().min(10).max(1000).parse(req.body?.evidence);
    const requestKey = z.string().regex(/^[A-Za-z0-9_-]{12,100}$/).parse(req.body?.requestKey);
    const customerId = req.customer.id;
    const result = await prisma.$transaction(async tx => {
      const rule = await tx.clubPointRule.findUnique({ where: { id: req.params.id } });
      if (!rule || !isClubMissionRule(rule)) {
        throw Object.assign(new Error("ماموریت فعال پیدا نشد."), { status: 404 });
      }
      const entryData = buildClubMissionEntryData({ customerId, rule, evidence, requestKey });
      const existing = await tx.clubPointEntry.findUnique({
        where: { idempotencyKey: entryData.idempotencyKey }
      });
      if (existing) return existing;
      const where = {
        customerId, sourceType: "CLUB_MISSION", sourceId: rule.id,
        status: { in: ["PENDING", "POSTED"] }
      };
      const now = new Date();
      const dayStart = getIranDayStart(now);
      const weekStart = getIranWeekStart(now);
      const [submitted, submittedToday, submittedThisWeek] = await Promise.all([
        tx.clubPointEntry.count({ where }),
        tx.clubPointEntry.count({ where: { ...where, createdAt: { gte: dayStart } } }),
        tx.clubPointEntry.count({ where: { ...where, createdAt: { gte: weekStart } } })
      ]);
      if (rule.dailyLimit != null && submittedToday >= rule.dailyLimit) {
        throw Object.assign(new Error("سهمیه روزانه این ماموریت تکمیل شده است."), { status: 409 });
      }
      const limitState = getClubMissionLimitState(rule, { submitted, submittedToday, submittedThisWeek });
      if (rule.maxPerCustomer != null && limitState.periodCount >= rule.maxPerCustomer) {
        const message = limitState.period === "WEEKLY"
          ? "سقف هفتگی این ماموریت برای حساب شما تکمیل شده است."
          : "سقف انجام این ماموریت برای حساب شما تکمیل شده است.";
        throw Object.assign(new Error(message), { status: 409 });
      }
      return tx.clubPointEntry.create({ data: entryData });
    }, { isolationLevel: "Serializable" });
    res.status(201).json({
      message: "درخواست انجام ماموریت ثبت شد؛ پس از بررسی مدیریت، امتیاز به حساب شما اضافه می‌شود.",
      entry: { id: result.id, status: result.status, amount: result.amount }
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "این درخواست ماموریت قبلاً ثبت شده است." });
    }
    next(error);
  }
});

// درخواست هدیه؛ امتیاز رزرو و موجودی در یک تراکنش کنترل می‌شود.
router.post("/club/rewards/:id/request", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    const rewardId = String(req.params.id || "");
    const result = await prisma.$transaction(async tx => {
      const reward = await tx.clubReward.findUnique({ where: { id: rewardId } });
      if (!reward) throw Object.assign(new Error("هدیه پیدا نشد."), { status: 404 });
      const now = new Date();
      if (!isClubRewardAvailable(reward, now)) {
        throw Object.assign(new Error("این هدیه در حال حاضر قابل دریافت نیست یا زمان ارائه آن به پایان رسیده است."), { status: 409 });
      }

      if (reward.maxPerCustomer != null) {
        const received = await tx.clubRewardRequest.count({
          where: {
            customerId,
            rewardId,
            status: { in: ["REQUESTED", "APPROVED", "PREPARING", "SHIPPED", "DELIVERED"] }
          }
        });
        if (received >= reward.maxPerCustomer) {
          throw Object.assign(new Error("سقف دریافت این هدیه برای حساب شما تکمیل شده است."), { status: 409 });
        }
      }

      const pointGroups = await tx.clubPointEntry.groupBy({
        by: ["type", "status"],
        where: { customerId },
        _sum: { amount: true }
      });
      const balance = summarizeClubPointGroups(pointGroups);
      const eligibility = canRequestClubReward({
        balance,
        pointsCost: reward.pointsCost,
        stockQuantity: reward.stockQuantity,
        isActive: reward.isActive
      });
      if (!eligibility.ok) {
        throw Object.assign(new Error(eligibility.reason), { status: 409 });
      }

      const stock = await tx.clubReward.updateMany({
        where: {
          id: rewardId, isActive: true, stockQuantity: { gt: 0 },
          AND: [
            { OR: [{ availableFrom: null }, { availableFrom: { lte: now } }] },
            { OR: [{ availableUntil: null }, { availableUntil: { gt: now } }] }
          ]
        },
        data: { stockQuantity: { decrement: 1 } }
      });
      if (stock.count !== 1) {
        throw Object.assign(new Error("موجودی هدیه تغییر کرده؛ دوباره تلاش کنید."), { status: 409 });
      }

      const request = await tx.clubRewardRequest.create({
        data: {
          requestNumber: "RG-" + randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase(),
          customerId,
          rewardId,
          pointsReserved: reward.pointsCost,
          status: "REQUESTED"
        }
      });

      await tx.clubPointEntry.create({
        data: {
          customerId,
          type: "RESERVE",
          status: "POSTED",
          amount: reward.pointsCost,
          sourceType: "REWARD_REQUEST",
          sourceId: request.id,
          idempotencyKey: "reward-reserve:" + request.id,
          description: "رزرو امتیاز برای درخواست هدیه " + reward.title
        }
      });
      return request;
    }, { isolationLevel: "Serializable" });

    res.status(201).json({
      message: "درخواست هدیه ثبت شد و پس از بررسی مدیریت پیگیری می‌شود.",
      request: result
    });
  } catch (error) { next(error); }
});


// لغو درخواست هدیه فقط تا پیش از بررسی مدیریت؛ امتیاز و موجودی هم‌زمان آزاد می‌شوند.
router.post("/club/reward-requests/:id/cancel", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    const result = await prisma.$transaction(async tx => {
      const request = await tx.clubRewardRequest.findFirst({
        where: { id: req.params.id, customerId },
        include: { reward: { select: { title: true } } }
      });
      if (!request) throw Object.assign(new Error("درخواست هدیه پیدا نشد."), { status: 404 });
      if (request.status !== "REQUESTED") {
        throw Object.assign(new Error("فقط درخواست‌های در انتظار بررسی قابل لغو هستند."), { status: 409 });
      }
      const changed = await tx.clubRewardRequest.updateMany({
        where: { id: request.id, customerId, status: "REQUESTED" },
        data: { status: "CANCELLED" }
      });
      if (changed.count !== 1) {
        throw Object.assign(new Error("وضعیت درخواست تغییر کرده؛ صفحه را تازه‌سازی کنید."), { status: 409 });
      }
      await tx.clubPointEntry.create({
        data: {
          customerId, type: "RELEASE", status: "POSTED",
          amount: request.pointsReserved,
          sourceType: "REWARD_CANCELLATION", sourceId: request.id,
          idempotencyKey: "reward-cancel-release:" + request.id,
          description: "آزادسازی امتیاز به‌دلیل لغو درخواست هدیه"
        }
      });
      await tx.clubReward.update({
        where: { id: request.rewardId },
        data: { stockQuantity: { increment: 1 } }
      });
      return { id: request.id, requestNumber: request.requestNumber };
    }, { isolationLevel: "Serializable" });
    res.json({ message: "درخواست لغو شد؛ امتیاز و موجودی هدیه آزاد شدند.", request: result });
  } catch (error) { next(error); }
});


// ثبت پاسخ مسابقه روزانه؛ هر عضو فقط یک پاسخ در هر روز
router.get("/club/quiz/submission", requireCustomerAuth, async (req, res, next) => {
  try {
    const daily = getDailyClubQuiz();
    const submission = await prisma.clubActivitySubmission.findUnique({
      where: {
        customerId_activityKey_activityDate: {
          customerId: req.customer.id,
          activityKey: "DAILY_QUIZ",
          activityDate: daily.date
        }
      },
      select: { answer: true, isCorrect: true, pointsAwarded: true, createdAt: true }
    });
    res.json({ submitted: Boolean(submission), submission });
  } catch (error) { next(error); }
});

router.post("/club/quiz/answer", requireCustomerAuth, async (req, res, next) => {
  try {
    const questionIndex = Number(req.body?.questionIndex);
    const answer = Number(req.body?.answer);
    if (!Number.isInteger(questionIndex) || !Number.isInteger(answer)) {
      return res.status(400).json({message:"پاسخ مسابقه معتبر نیست."});
    }

    const daily = getDailyClubQuiz();
    if (questionIndex !== daily.index ||
        answer < 0 || answer >= daily.question.o.length) {
      return res.status(400).json({message:"پرسش روزانه تغییر کرده است؛ صفحه را تازه‌سازی کنید."});
    }

    const customerId = req.customer.id;
    const correct = answer === daily.question.a;

    const result = await prisma.$transaction(async tx => {
      const submission = await tx.clubActivitySubmission.create({
        data: {
          customerId,
          activityKey:"DAILY_QUIZ",
          activityDate:daily.date,
          answer,
          isCorrect:correct
        }
      });

      let pointsAwarded = 0;
      let pointStatus = "NONE";

      if (correct) {
        const rule = await tx.clubPointRule.findUnique({
          where:{key:"DAILY_QUIZ_CORRECT"}
        });

        if (rule?.enabled && rule.points > 0) {
          const priorWhere = {
            customerId,
            sourceType:"CLUB_ACTIVITY",
            sourceId:rule.id,
            status:{in:["POSTED","PENDING"]}
          };
          const start = new Date();
          start.setUTCHours(0,0,0,0);
          const [priorCount, todayCount] = await Promise.all([
            tx.clubPointEntry.count({ where: priorWhere }),
            tx.clubPointEntry.count({ where: { ...priorWhere, createdAt: { gte: start } } })
          ]);

          if (!rule.maxPerCustomer || priorCount < rule.maxPerCustomer) {

            if (!rule.dailyLimit || todayCount < rule.dailyLimit) {
              pointStatus = rule.requiresApproval ? "PENDING" : "POSTED";
              pointsAwarded = rule.points;

              await tx.clubPointEntry.create({
                data:{
                  customerId,
                  type:"CREDIT",
                  status:pointStatus,
                  amount:rule.points,
                  sourceType:"CLUB_ACTIVITY",
                  sourceId:rule.id,
                  idempotencyKey:`club-quiz:${customerId}:${daily.date}`,
                  description:"امتیاز پاسخ صحیح مسابقه روزانه"
                }
              });

              await tx.clubActivitySubmission.update({
                where:{id:submission.id},
                data:{pointsAwarded}
              });
            }
          }
        }
      }

      return {correct, pointsAwarded, pointStatus};
    }, {isolationLevel:"Serializable"});

    res.status(201).json({
      ...result,
      explanation:daily.question.e,
      message:result.correct
        ? result.pointsAwarded
          ? result.pointStatus === "POSTED"
            ? "پاسخ درست بود؛ امتیاز به حساب باشگاه شما اضافه شد."
            : "پاسخ درست بود؛ امتیاز برای تأیید مدیریت ثبت شد."
          : "پاسخ درست بود؛ برای این فعالیت فعلاً قانون امتیاز فعالی تعریف نشده است."
        : "پاسخ ثبت شد؛ فردا فرصت تازه‌ای داری."
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({message:"پاسخ امروز قبلاً برای حساب شما ثبت شده است."});
    }
    next(error);
  }
});



router.get("/club/contests", async (req, res, next) => {
  try {
    const now = new Date();
    const items = await prisma.clubContest.findMany({
      where: {
        status: "PUBLISHED",
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }
        ]
      },
      orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }],
      take: 30,
      select: {
        id: true, title: true, description: true, question: true,
        options: true, startsAt: true, endsAt: true,
        _count: { select: { submissions: true } }
      }
    });
    res.json({ items });
  } catch (error) { next(error); }
});

router.post("/club/contests/:id/answer", requireCustomerAuth, async (req, res, next) => {
  try {
    const customerId = req.customer.id;
    const result = await prisma.$transaction(async tx => {
      // Match admin contest edits so submissions cannot race question changes or closure.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${req.params.id}), hashtext('radin-club-contest')) IS NULL AS lock_result_is_null`;
      await tx.$queryRaw`SELECT "id" FROM "ClubContest" WHERE "id" = ${req.params.id} FOR UPDATE`;
      const now = new Date();
      const contest = await tx.clubContest.findFirst({
        where: {
          id: req.params.id,
          status: "PUBLISHED",
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }
          ]
        }
      });
      if (!contest) {
        throw Object.assign(new Error("این مسابقه فعال نیست یا مهلت شرکت در آن به پایان رسیده است."), { status: 409 });
      }
      const options = validateContestOptions(contest.options);
      const answerIndex = Number(req.body?.answerIndex);
      if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
        throw Object.assign(new Error("گزینه انتخاب‌شده معتبر نیست."), { status: 400 });
      }

      const isCorrect = answerIndex === contest.correctOptionIndex;
      const submission = await tx.clubContestSubmission.create({
        data: {
          contestId: contest.id,
          customerId,
          answerIndex,
          isCorrect
        }
      });
      let pointsAwarded = 0;
      let pointStatus = null;
      let pointReason = "DISABLED";
      if (isCorrect) {
        const rule = await tx.clubPointRule.findUnique({ where: { key: "CLUB_CONTEST_CORRECT" } });
        if (rule?.enabled && rule.points > 0) {
          pointReason = "LIMIT";
          const where = {
            customerId,
            sourceType: "CLUB_CONTEST",
            status: { in: ["POSTED", "PENDING"] }
          };
          const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
          const [previousCount, todayCount] = await Promise.all([
            tx.clubPointEntry.count({ where }),
            tx.clubPointEntry.count({ where: { ...where, createdAt: { gte: dayStart } } })
          ]);
          const allowed = (!rule.maxPerCustomer || previousCount < rule.maxPerCustomer) &&
            (!rule.dailyLimit || todayCount < rule.dailyLimit);
          if (allowed) {
            const entry = await tx.clubPointEntry.create({
              data: {
                customerId,
                type: "CREDIT",
                status: rule.requiresApproval ? "PENDING" : "POSTED",
                amount: rule.points,
                sourceType: "CLUB_CONTEST",
                sourceId: contest.id,
                idempotencyKey: "club-contest:" + contest.id + ":" + customerId,
                description: "پاسخ درست مسابقه: " + contest.title
              }
            });
            pointsAwarded = entry.amount;
            pointStatus = entry.status;
          }
        }
      }
      return { submission, pointsAwarded, pointStatus, pointReason };
    }, { isolationLevel: "Serializable" });

    const message = !result.submission.isCorrect
      ? "پاسخ ثبت شد؛ این بار درست نبود."
      : result.pointsAwarded > 0
        ? result.pointStatus === "POSTED"
          ? "آفرین! پاسخ درست است و " + result.pointsAwarded + " امتیاز برایت ثبت شد."
          : "آفرین! پاسخ درست است؛ امتیاز برای بررسی ثبت شد."
        : result.pointReason === "DISABLED"
          ? "آفرین! پاسخ درست است؛ امتیاز این فعالیت در حال حاضر فعال نیست."
          : "آفرین! پاسخ درست است؛ سهمیه امتیاز این بازه تکمیل شده است.";
    res.status(201).json({
      message,
      submission: result.submission,
      pointsAwarded: result.pointsAwarded,
      pointStatus: result.pointStatus
    });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "قبلاً در این مسابقه شرکت کرده‌اید." });
    }
    next(error);
  }
});

router.post("/club/feedback", requireCustomerAuth, async (req, res, next) => {
  try {
    const category = String(req.body?.category || "").trim();
    const title = String(req.body?.title || "").trim();
    const body = String(req.body?.body || "").trim();
    const wantsPublic = req.body?.wantsPublic === true;
    if (!["SUGGESTION","COMPLAINT","IDEA","QUESTION","OTHER"].includes(category))
      return res.status(400).json({message:"نوع پیام معتبر نیست."});
    if (title.length < 3 || title.length > 160 || body.length < 10 || body.length > 5000)
      return res.status(400).json({message:"عنوان یا متن پیام معتبر نیست."});
    const item = await prisma.clubFeedback.create({
      data:{customerId:req.customer.id,category,title,body,wantsPublic}
    });
    res.status(201).json({message:"پیامت با موفقیت برای رادین ارسال شد.",item:{id:item.id,status:item.status,createdAt:item.createdAt}});
  } catch(error){ next(error); }
});

router.get("/club/feedback/mine", requireCustomerAuth, async (req,res,next)=>{
  try {
    const pagination = parseClubAdminPagination(req.query, "feedback");
    const where = { customerId: req.customer.id };
    const [items, total] = await Promise.all([
      prisma.clubFeedback.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: pagination.skip,
        take: pagination.pageSize,
        select:{id:true,category:true,title:true,body:true,wantsPublic:true,status:true,adminReply:true,repliedAt:true,createdAt:true}
      }),
      prisma.clubFeedback.count({ where })
    ]);
    res.json({ items, pagination: buildClubAdminPagination(pagination, total) });
  } catch(error){next(error);}
});

router.get("/club/feedback/public", async (req,res,next)=>{
  try {
    const items = await prisma.clubFeedback.findMany({
      where:{wantsPublic:true,publicApproved:true,status:{in:["ANSWERED","CLOSED"]}},
      orderBy:{repliedAt:"desc"},take:30,
      select:{id:true,category:true,title:true,body:true,adminReply:true,repliedAt:true}
    });
    res.json({items});
  } catch(error){next(error);}
});

router.get("/club/polls", async (req, res, next) => {
  try {
    const now = new Date();
    const polls = await prisma.clubPoll.findMany({
      where: {
        status: "PUBLISHED",
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }
        ]
      },
      orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
      take: 30
    });
    const ids = polls.map(poll => poll.id);
    const grouped = ids.length ? await prisma.clubPollVote.groupBy({
      by: ["pollId", "optionIndex"],
      where: { pollId: { in: ids } },
      _count: { _all: true }
    }) : [];
    const votesByPoll = new Map();
    for (const row of grouped) {
      const rows = votesByPoll.get(row.pollId) || [];
      rows.push({ optionIndex: row.optionIndex, _count: row._count });
      votesByPoll.set(row.pollId, rows);
    }
    res.json({
      items: polls.map(poll => {
        const options = Array.isArray(poll.options) ? poll.options : [];
        const summary = summarizePollVoteGroups(options, votesByPoll.get(poll.id) || []);
        return {
          id: poll.id,
          title: poll.title,
          description: poll.description,
          options: summary.results,
          totalVotes: summary.total,
          endsAt: poll.endsAt
        };
      })
    });
  } catch (error) { next(error); }
});

router.get("/club/polls/:id/my-vote", requireCustomerAuth, async (req, res, next) => {
  try {
    const poll = await prisma.clubPoll.findUnique({
      where: { id: req.params.id },
      select: { id: true }
    });
    if (!poll) return res.status(404).json({ message: "نظرسنجی پیدا نشد." });
    const vote = await prisma.clubPollVote.findUnique({
      where: {
        pollId_customerId: {
          pollId: req.params.id,
          customerId: req.customer.id
        }
      },
      select: { optionIndex: true, createdAt: true }
    });
    res.json({ voted: Boolean(vote), vote });
  } catch (error) { next(error); }
});

router.post("/club/polls/:id/vote", requireCustomerAuth, async (req, res, next) => {
  try {
    const optionIndex = Number(req.body?.optionIndex);
    if (!Number.isInteger(optionIndex) || optionIndex < 0) {
      return res.status(400).json({ message: "گزینه انتخاب‌شده معتبر نیست." });
    }

    const result = await prisma.$transaction(async tx => {
      // Match the admin edit lock so voting always validates against the committed option set.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${req.params.id}), hashtext('radin-club-poll')) IS NULL AS lock_result_is_null`;
      await tx.$queryRaw`SELECT "id" FROM "ClubPoll" WHERE "id" = ${req.params.id} FOR UPDATE`;
      const now = new Date();
      const poll = await tx.clubPoll.findFirst({
        where: {
          id: req.params.id,
          status: "PUBLISHED",
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
            { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }
          ]
        }
      });
      if (!poll) throw Object.assign(new Error("این نظرسنجی فعال نیست."), { status: 404 });

      const options = Array.isArray(poll.options) ? poll.options : [];
      if (!validatePollOptions(options) || optionIndex >= options.length) {
        throw Object.assign(new Error("گزینه انتخاب‌شده در این نظرسنجی وجود ندارد."), { status: 400 });
      }

      const existing = await tx.clubPollVote.findUnique({
        where: { pollId_customerId: { pollId: poll.id, customerId: req.customer.id } }
      });
      if (existing) throw Object.assign(new Error("قبلاً در این نظرسنجی رأی داده‌اید."), { status: 409 });

      await tx.clubPollVote.create({
        data: { pollId: poll.id, customerId: req.customer.id, optionIndex }
      });

      let pointsAwarded = 0;
      let pointStatus = null;
      const rule = await tx.clubPointRule.findUnique({ where: { key: "CLUB_POLL_VOTE" } });

      if (rule?.enabled && Number(rule.points) > 0) {
        const pointWhere = {
          customerId: req.customer.id,
          sourceType: "CLUB_POLL",
          status: { in: ["POSTED", "PENDING"] }
        };
        const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        const [postedOrPending, todayCount] = await Promise.all([
          tx.clubPointEntry.count({ where: pointWhere }),
          tx.clubPointEntry.count({ where: { ...pointWhere, createdAt: { gte: dayStart } } })
        ]);
        const underCustomerLimit = !rule.maxPerCustomer || postedOrPending < rule.maxPerCustomer;
        const underDailyLimit = !rule.dailyLimit || todayCount < rule.dailyLimit;

        if (underCustomerLimit && underDailyLimit) {
          pointsAwarded = Number(rule.points);
          pointStatus = rule.requiresApproval ? "PENDING" : "POSTED";
          await tx.clubPointEntry.create({
            data: {
              customerId: req.customer.id,
              type: "CREDIT",
              amount: BigInt(pointsAwarded),
              status: pointStatus,
              sourceType: "CLUB_POLL",
              sourceId: poll.id,
              idempotencyKey: `club-poll:${req.customer.id}:${poll.id}`,
              description: `شرکت در نظرسنجی: ${poll.title}`
            }
          });
        }
      }

      const voteGroups = await tx.clubPollVote.groupBy({
        by: ["optionIndex"],
        where: { pollId: poll.id },
        _count: { _all: true }
      });
      return {
        ...summarizePollVoteGroups(options, voteGroups),
        pointsAwarded,
        pointStatus
      };
    }, { isolationLevel: "Serializable" });

    res.json({ ok: true, ...result, message: "رأی شما با موفقیت ثبت شد." });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "رأی شما قبلاً ثبت شده است." });
    }
    next(error);
  }
});


router.get("/product-reactions/mine", requireCustomerAuth, async (req, res, next) => {
  try {
    const items = await prisma.productReaction.findMany({
      where: { customerId: req.customer.id },
      select: { productId: true, value: true }
    });
    res.json(items);
  } catch (error) { next(error); }
});

// Product reactions are one active vote per signed-in customer and product.
router.get("/products/:id/reactions", optionalCustomerAuth, async (req, res, next) => {
  try {
    const productId = String(req.params.id || "");
    const [groups, mine] = await Promise.all([
      prisma.productReaction.groupBy({
        by: ["value"], where: { productId }, _count: { _all: true }
      }),
      req.customer?.id
        ? prisma.productReaction.findUnique({
            where: { customerId_productId: { customerId: req.customer.id, productId } },
            select: { value: true }
          })
        : Promise.resolve(null)
    ]);
    const result = { likes: 0, dislikes: 0, myVote: mine?.value || null };
    for (const group of groups) result[group.value === "LIKE" ? "likes" : "dislikes"] = group._count._all;
    res.json(result);
  } catch (error) { next(error); }
});

router.put("/products/:id/reactions", requireCustomerAuth, async (req, res, next) => {
  try {
    const productId = String(req.params.id || "");
    const value = req.body?.value;
    if (value !== "LIKE" && value !== "DISLIKE") {
      return res.status(400).json({ message: "رأی باید پسندیدم یا نپسندیدم باشد." });
    }
    const product = await prisma.product.findFirst({
      where: { id: productId, isActive: true },
      select: { id: true }
    });
    if (!product) return res.status(404).json({ message: "محصول پیدا نشد." });
    await prisma.productReaction.upsert({
      where: { customerId_productId: { customerId: req.customer.id, productId } },
      create: { customerId: req.customer.id, productId, value },
      update: { value }
    });
    const groups = await prisma.productReaction.groupBy({
      by: ["value"], where: { productId }, _count: { _all: true }
    });
    const result = { likes: 0, dislikes: 0, myVote: value };
    for (const group of groups) result[group.value === "LIKE" ? "likes" : "dislikes"] = group._count._all;
    res.json(result);
  } catch (error) { next(error); }
});

// Verified product reviews
router.get("/products/:id/reviews", optionalCustomerAuth, async (req, res, next) => {
  try {
    const productId = String(req.params.id || "");
    const where = { productId, status: "APPROVED" };
    const [reviews, aggregate, total] = await Promise.all([
      prisma.productReview.findMany({
        where, orderBy: { createdAt: "desc" }, take: 50,
        select: {
          id: true, rating: true, title: true, body: true,
          adminReply: true, createdAt: true
        }
      }),
      prisma.productReview.aggregate({
        where, _avg: { rating: true }
      }),
      prisma.productReview.count({ where })
    ]);
    let eligible = [];
    if (req.customer?.id) {
      eligible = await prisma.orderItem.findMany({
        where: {
          variant: { productId },
          order: {
            customerId: req.customer.id,
            status: "DELIVERED",
            deliveredAt: { not: null }
          },
          customerReturnItems: {
            none: { customerReturn: { status: "COMPLETED" } }
          },
          productReview: null
        },
        select: { id: true, productTitle: true, variantTitle: true },
        take: 20
      });
    }
    res.json({
      items: reviews,
      total,
      average: Number((aggregate._avg.rating || 0).toFixed(1)),
      eligible
    });
  } catch (error) { next(error); }
});

router.post("/products/:id/reviews", requireCustomerAuth, async (req, res, next) => {
  try {
    let input;
    try {
      input = validateProductReviewInput(req.body);
    } catch (validationError) {
      return res.status(400).json({ message: validationError.message });
    }
    const { rating, title, body, orderItemId } = input;

    const item = await prisma.orderItem.findFirst({
      where: {
        id: orderItemId,
        variant: { productId: req.params.id },
        order: {
          customerId: req.customer.id,
          status: "DELIVERED",
          deliveredAt: { not: null }
        },
        customerReturnItems: { none: { customerReturn: { status: "COMPLETED" } } },
        productReview: null
      },
      select: { id: true, productId: true, variant: { select: { productId: true } } }
    });
    if (!item)
      return res.status(403).json({ message: "ثبت نظر فقط برای کالای خریداری‌شده و تحویل‌شده‌ای که مرجوع نشده مجاز است." });

    await prisma.productReview.create({
      data: {
        customerId: req.customer.id,
        productId: item.variant.productId,
        orderItemId: item.id,
        rating, title, body,
        status: "PENDING"
      }
    });
    res.status(201).json({ ok: true, message: "نظر شما ثبت شد و پس از بررسی مدیریت نمایش داده می‌شود." });
  } catch (error) {
    if (error.code === "P2002")
      return res.status(409).json({ message: "برای این قلم سفارش قبلاً نظر ثبت کرده‌اید." });
    next(error);
  }
});


router.get("/club/reviews/latest", async (req, res, next) => {
  try {
    const items = await prisma.productReview.findMany({
      where: { status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        rating: true,
        title: true,
        body: true,
        adminReply: true,
        createdAt: true,
        product: { select: { id: true, name: true, brand: true } },
        customer: { select: { fullName: true } }
      }
    });
    res.json({
      items: items.map(x => ({
        id: x.id,
        rating: x.rating,
        title: x.title,
        body: x.body,
        adminReply: x.adminReply,
        createdAt: x.createdAt,
        product: x.product,
        customerName: String(x.customer?.fullName || "عضو رادین").trim().split(/\s+/)[0]
      }))
    });
  } catch (error) { next(error); }
});

export default router;

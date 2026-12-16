import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";
import { normalizeIranMobile } from "./mobile.js";
import { generateOtp, hashOtp, verifyOtp } from "./customer-otp.js";
import { sendSms } from "./sms-gateway.js";
import { getClientIp } from "./client-ip.js";
import {
  createCustomerSession,
  requireCustomerAuth,
  revokeCustomerSession
} from "./customer-auth.js";

const router = Router();

const OTP_TTL_MS = 20 * 60 * 1000;
const OTP_RESEND_MS = 60 * 1000;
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

    if (!limitRequest(`ip:${ip}`, 10, 15 * 60 * 1000) ||
        !limitRequest(`mobile:${mobile}`, 3, 15 * 60 * 1000)) {
      return res.status(429).json({
        message: "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید."
      });
    }

    const recentOtp = await prisma.customerOtp.findFirst({
      where: {
        mobile,
        purpose: "LOGIN",
        createdAt: { gt: new Date(Date.now() - OTP_RESEND_MS) },
        consumedAt: null
      },
      orderBy: { createdAt: "desc" }
    });

    if (recentOtp) {
      return res.status(429).json({
        message: "برای دریافت کد جدید کمی صبر کنید."
      });
    }

    const code = generateOtp();
    const now = new Date();

    await prisma.$transaction(async tx => {
      await tx.customerOtp.updateMany({
        where: {
          mobile,
          purpose: "LOGIN",
          consumedAt: null
        },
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
    });

    try {
      await sendSms(
        `+98${mobile.slice(1)}`,
        `سلام دوست خوب رادین\nکد ورود شما: ${code}\nاعتبار کد: ۲۰ دقیقه\nرادین؛ انتخاب هوشمندانه، خرید مطمئن`
      );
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

      throw error;
    }

    return res.json({
      message: "اگر شماره معتبر باشد، کد تأیید برای آن ارسال می‌شود."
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

    const addressCount = await prisma.customerAddress.count({
      where: { customerId: req.customer.id }
    });

    const makeDefault = body.isDefault === true || addressCount === 0;

    const address = await prisma.$transaction(async tx => {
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
    const address = await prisma.customerAddress.findFirst({
      where: { id: req.params.id, customerId: req.customer.id }
    });

    if (!address) {
      return res.status(404).json({ message: "آدرس پیدا نشد." });
    }

    await prisma.$transaction(async tx => {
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
    });

    return res.json({ message: "آدرس حذف شد." });
  } catch (error) {
    next(error);
  }
});
// Get order history of the authenticated customer
router.get("/orders", requireCustomerAuth, async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({
      where: {
        customerId: req.customer.id
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 50,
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
        }
      }
    });

    const formattedOrders = orders.map(order => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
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
      }))
    }));

    return res.json({
      orders: formattedOrders
    });
  } catch (error) {
    next(error);
  }
});

// Authenticated catalogue: exposes only the price applicable to this customer.
router.get("/products", requireCustomerAuth, async (req, res, next) => {
  try {
    const approvedWholesale = await prisma.wholesaleApplication.findFirst({
      where: {
        customerId: req.customer.id,
        status: "APPROVED"
      },
      select: { id: true }
    });

    const isWholesaleCustomer = Boolean(approvedWholesale);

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
        const price = isWholesaleCustomer
          ? variant.wholesalePrice
          : variant.retailPrice;

        return {
          id: variant.id,
          title: variant.title,
          sku: variant.sku,
          stockQuantity: variant.stockQuantity,
          displayPrice: String(price)
        };
      })
    }));

    return res.json({
      pricingType: isWholesaleCustomer ? "WHOLESALE" : "RETAIL",
      products: formatted
    });
  } catch (error) {
    next(error);
  }
});

export default router;

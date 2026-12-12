import "dotenv/config";
import multer from "multer";
import { randomUUID } from "node:crypto";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { z } from "zod";
import { normalizeIranMobile } from "./mobile.js";
import { prisma } from "./db.js";
import { hashPassword, verifyPassword, signToken, requireAuth, allowRoles } from "./auth.js";
import customerRouter from "./customer-routes.js";

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(",") || false }));
app.use(express.json({ limit: "1mb" }));

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function expireUnpaidOrders() {
  const cutoff = new Date(Date.now() - 6 * 60 * 60 * 1000);

  const dueOrders = await prisma.order.findMany({
    where: {
      status: { in: ["PENDING_REVIEW", "CONFIRMED", "PREPARING"] },
      paymentStatus: "UNPAID",
      createdAt: { lte: cutoff }
    },
    select: { id: true }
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
            createdAt: { lte: cutoff }
          },
          data: { status: "EXPIRED" }
        });

        if (changed.count !== 1) return false;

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


/* PRODUCT_IMAGE_UPLOAD_ROUTE */
const productImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    cb(allowed.includes(file.mimetype) ? null : new Error("فرمت عکس باید JPG، PNG یا WEBP باشد."), allowed.includes(file.mimetype));
  }
});

app.post(
  "/admin/uploads/product-images",
  requireAuth,
  allowRoles("OWNER", "WAREHOUSE"),
  productImageUpload.array("images", 5),
  asyncRoute(async (req, res) => {
    const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO } = process.env;
    const branch = process.env.GITHUB_BRANCH || "main";

    if (!GITHUB_TOKEN || !GITHUB_OWNER || !GITHUB_REPO) {
      return res.status(503).json({ message: "تنظیمات اتصال GitHub در سرور کامل نیست." });
    }

    if (!req.files?.length) {
      return res.status(400).json({ message: "هیچ عکسی انتخاب نشده است." });
    }

    const uploaded = [];
    const extensions = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    };

    for (const file of req.files) {
      const filename = randomUUID() + "." + extensions[file.mimetype];
      const path = "Customer-pwa/assets/products/" + filename;

      const response = await fetch(
        "https://api.github.com/repos/" + encodeURIComponent(GITHUB_OWNER) + "/" + encodeURIComponent(GITHUB_REPO) + "/contents/" + path,
        {
          method: "PUT",
          headers: {
            Authorization: "Bearer " + GITHUB_TOKEN,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: "Add product image " + filename,
            content: file.buffer.toString("base64"),
            branch
          })
        }
      );

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error("خطا در ذخیره عکس در GitHub: " + (result.message || response.status));
      }

      uploaded.push({
        url: "https://radin-store.pages.dev/assets/products/" + filename,
        name: filename
      });
    }

    res.json({ images: uploaded });
  })
);


// Process-local protection for development/single-instance deployments.
// Use a shared store (for example Redis) before running multiple API instances.
function rateLimit({ windowMs, max, message }) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    if (buckets.size > 10000) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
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
  customerName: z.string().trim().min(2).max(120),
  mobile: z.string().trim().transform(value => normalizeIranMobile(value) ?? "").pipe(z.string().regex(/^09[0-9]{9}$/, "شماره موبایل معتبر ایران وارد کنید.")),
  city: z.string().trim().min(2).max(100),
  address: z.string().trim().min(8).max(1000),
  postalCode: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(z.object({ variantId: z.string().min(1), quantity: z.coerce.number().int().min(1).max(50) })).min(1).max(50)
}).strict();

app.get("/health", (_req, res) => res.json({ ok: true, service: "radin-store-api", version: "0.8.0" }));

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
app.get("/public/products", asyncRoute(async (req, res) => {
  const products = await prisma.product.findMany({
    where: { isActive: true, variants: { some: { isActive: true } } },
    include: {
      category: { select: { id: true, name: true, parentId: true } },
      variants: {
        where: { isActive: true },
        select: { id: true, title: true, sku: true, retailPrice: true, stockQuantity: true }
      }
    },
    orderBy: { createdAt: "desc" }
  });
  res.json(products.map(p => ({
    id: p.id, name: p.name, brand: p.brand, description: p.description,
      imageUrl: p.imageUrl,
      images: p.images,
    category: p.category,
    variants: p.variants.map(v => ({ ...v, retailPrice: v.retailPrice.toString() }))
  })));
}));

app.get("/admin/products", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (_req, res) => {
  const products = await prisma.product.findMany({
    include: { category: true, variants: { orderBy: { createdAt: "asc" } } },
    orderBy: { updatedAt: "desc" }
  });
  res.json(products.map(p => ({
    ...p,
    variants: p.variants.map(v => ({
      ...v,
      retailPrice: v.retailPrice.toString(),
      wholesalePrice: v.wholesalePrice.toString(),
      purchasePrice: v.purchasePrice.toString()
    }))
  })));
}));

app.post("/admin/products", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = productSchema.parse(req.body);
  const product = await prisma.product.create({
    data: {
      name: body.name, brand: body.brand, description: body.description,
        imageUrl: body.imageUrl,
        images: body.images || [],
      categoryId: body.categoryId || null,
      variants: { create: body.variants.map(v => ({
        ...v, sku: v.sku || null, barcode: v.barcode || null,
        retailPrice: BigInt(v.retailPrice),
        wholesalePrice: BigInt(v.wholesalePrice),
        purchasePrice: BigInt(v.purchasePrice)
      })) }
    },
    include: { variants: true, category: true }
  });
  res.status(201).json({ id: product.id, name: product.name, variantsCount: product.variants.length });
}));

app.delete("/admin/products/:id/images", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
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

  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO } = process.env;
  const branch = process.env.GITHUB_BRANCH || "main";

  if (!GITHUB_TOKEN || !GITHUB_OWNER || !GITHUB_REPO) {
    return res.json({
      ok: true,
      fileDeleted: false,
      imageUrl,
      images,
      message: "عکس از محصول جدا شد، اما تنظیمات حذف فایل در GitHub کامل نیست."
    });
  }

  const path = "Customer-pwa/assets/products/" + match[1] + "." + match[2].toLowerCase();
  const endpoint = "https://api.github.com/repos/" +
    encodeURIComponent(GITHUB_OWNER) + "/" +
    encodeURIComponent(GITHUB_REPO) + "/contents/" + path;

  const headers = {
    Authorization: "Bearer " + GITHUB_TOKEN,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  };

  const lookup = await fetch(endpoint + "?ref=" + encodeURIComponent(branch), { headers });
  if (lookup.status === 404) {
    return res.json({ ok: true, fileDeleted: true, imageUrl, images, message: "عکس از محصول جدا شد؛ فایل قبلاً حذف شده بود." });
  }
  const asset = await lookup.json().catch(() => ({}));
  if (!lookup.ok || !asset.sha) {
    return res.json({
      ok: true,
      fileDeleted: false,
      imageUrl,
      images,
      message: "عکس از محصول جدا شد، اما دریافت مشخصات فایل برای حذف ناموفق بود."
    });
  }

  const deletion = await fetch(endpoint, {
    method: "DELETE",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "Delete unused product image " + match[1],
      sha: asset.sha,
      branch
    })
  });

  if (!deletion.ok) {
    const result = await deletion.json().catch(() => ({}));
    return res.json({
      ok: true,
      fileDeleted: false,
      imageUrl,
      images,
      message: "عکس از محصول جدا شد، اما حذف فایل از GitHub انجام نشد: " + (result.message || deletion.status)
    });
  }

  res.json({ ok: true, fileDeleted: true, imageUrl, images, message: "عکس با موفقیت از محصول و فایل‌های رادین حذف شد." });
}));

app.patch("/admin/products/:id", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(1).max(180).optional(),
    brand: z.string().trim().max(120).nullable().optional(),
    description: z.string().max(4000).nullable().optional(),
      imageUrl: z.string().trim().url().max(2000).nullable().optional(),
    images: z.array(z.string().trim().url().max(2000)).max(4).optional(),
    categoryId: z.string().nullable().optional(),
    isActive: z.boolean().optional()
  }).strict().parse(req.body);
  const updated = await prisma.product.update({ where: { id: req.params.id }, data: body });
  res.json({ id: updated.id, name: updated.name, isActive: updated.isActive });
}));

app.post("/admin/products/:productId/variants", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = variantSchema.parse(req.body);
  const variant = await prisma.productVariant.create({
    data: {
      productId: req.params.productId, ...body,
      sku: body.sku || null, barcode: body.barcode || null,
      retailPrice: BigInt(body.retailPrice),
      wholesalePrice: BigInt(body.wholesalePrice),
      purchasePrice: BigInt(body.purchasePrice)
    }
  });
  res.status(201).json({ id: variant.id, title: variant.title });
}));

app.patch("/admin/variants/:id", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = variantSchema.partial().extend({ isActive: z.boolean().optional() }).strict().parse(req.body);
  const data = { ...body };
  for (const key of ["retailPrice", "wholesalePrice", "purchasePrice"]) {
    if (data[key] !== undefined) data[key] = BigInt(data[key]);
  }
  const variant = await prisma.productVariant.update({ where: { id: req.params.id }, data });
  res.json({ id: variant.id, title: variant.title, isActive: variant.isActive });
}));

app.post("/admin/variants/:id/stock-movements", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
    quantity: z.coerce.number().int().positive(),
    reason: z.string().trim().min(3).max(300)
  }).parse(req.body);

  const result = await prisma.$transaction(async tx => {
    const variant = await tx.productVariant.findUnique({ where: { id: req.params.id }, select: { id: true, stockQuantity: true } });
    if (!variant) throw Object.assign(new Error("تنوع کالا پیدا نشد."), { status: 404 });

    let updated;
    if (body.type === "IN") {
      updated = await tx.productVariant.update({ where: { id: variant.id }, data: { stockQuantity: { increment: body.quantity } }, select: { stockQuantity: true } });
    } else if (body.type === "OUT") {
      // Conditional decrement prevents two simultaneous sales from overselling stock.
      const changed = await tx.productVariant.updateMany({
        where: { id: variant.id, stockQuantity: { gte: body.quantity } },
        data: { stockQuantity: { decrement: body.quantity } }
      });
      if (changed.count !== 1) throw Object.assign(new Error("موجودی کافی نیست."), { status: 409 });
      updated = await tx.productVariant.findUnique({ where: { id: variant.id }, select: { stockQuantity: true } });
    } else {
      // ADJUSTMENT.quantity means the absolute target stock, not a delta.
      updated = await tx.productVariant.update({ where: { id: variant.id }, data: { stockQuantity: body.quantity }, select: { stockQuantity: true } });
    }
    const movement = await tx.stockMovement.create({
      data: { variantId: variant.id, type: body.type, quantity: body.quantity, reason: body.reason }
    });
    return { previousStockQuantity: variant.stockQuantity, stockQuantity: updated.stockQuantity, movementId: movement.id };
  });
  res.status(201).json(result);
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

  const category = await prisma.category.create({
    data: {
      name: body.name,
      parentId: body.parentId || null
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
      isActive: true
    },
    orderBy: { name: "asc" }
  });
  res.json(categories);
}));

app.patch("/admin/categories/:id", requireAuth, allowRoles("OWNER", "WAREHOUSE"), asyncRoute(async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    parentId: z.string().nullable().optional(),
    isActive: z.boolean().optional()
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

  const updated = await prisma.category.update({
    where: { id: current.id },
    data: body
  });

  res.json(updated);
}));

app.get("/public/categories", asyncRoute(async (_req, res) => {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      parentId: true
    },
    orderBy: { name: "asc" }
  });

  res.json(categories);
}));

app.post("/public/wholesale-applications", wholesaleApplicationLimiter, asyncRoute(async (req, res) => {
  const body = z.object({
    mobile: z.string().trim().regex(/^09[0-9]{9}$/, "شماره موبایل باید با 09 و 11 رقم وارد شود."),
    fullName: z.string().trim().min(2).max(120),
    businessName: z.string().trim().min(2).max(160),
    city: z.string().trim().min(2).max(100),
    address: z.string().trim().max(1000).optional().nullable()
  }).strict().parse(req.body);

  const existing = await prisma.wholesaleApplication.findFirst({
    where: { mobile: body.mobile, status: { in: ["PENDING", "APPROVED"] } },
    select: { id: true }
  });

  if (existing) {
    return res.status(409).json({
      message: "برای این شماره قبلاً درخواست همکاری ثبت شده یا تأیید شده است."
    });
  }

  const application = await prisma.wholesaleApplication.create({
    data: {
      mobile: body.mobile,
      fullName: body.fullName,
      businessName: body.businessName,
      city: body.city,
      address: body.address || null
    },
    select: { id: true, status: true, createdAt: true }
  });

  return res.status(201).json({
    message: "درخواست همکاری شما ثبت شد و پس از بررسی فروشگاه اطلاع‌رسانی می‌شود.",
    application
  });
}));


// Customer checkout: prices are always read from the database, never trusted from the browser.
// Orders are created unpaid and pending store review; no payment is claimed or collected here.
app.post("/public/orders", orderLimiter, asyncRoute(async (req, res) => {
  await expireUnpaidOrders();
  const body = orderSchema.parse(req.body);
  const quantities = new Map();
  for (const item of body.items) quantities.set(item.variantId, (quantities.get(item.variantId) || 0) + item.quantity);
  if ([...quantities.values()].some(q => q > 50)) return res.status(400).json({ message: "تعداد یک تنوع کالا بیش از حد مجاز است." });

  const order = await prisma.$transaction(async tx => {
    const ids = [...quantities.keys()].sort();
    const variants = await tx.productVariant.findMany({
      where: { id: { in: ids }, isActive: true, product: { isActive: true } },
      include: { product: { select: { name: true } } }
    });
    if (variants.length !== ids.length) throw Object.assign(new Error("یکی از کالاهای انتخاب‌شده دیگر فعال نیست."), { status: 409 });
    const byId = new Map(variants.map(v => [v.id, v]));
    let total = 0n;
    const lines = [];
    for (const [variantId, quantity] of quantities) {
      const v = byId.get(variantId);
      if (v.stockQuantity < quantity) throw Object.assign(new Error(`موجودی «${v.product.name} - ${v.title}» کافی نیست.`), { status: 409 });
      const lineTotal = v.retailPrice * BigInt(quantity);
      total += lineTotal;
      lines.push({ variantId, productTitle: v.product.name, variantTitle: v.title, unitPrice: v.retailPrice, quantity, lineTotal });
    }
    const customer = await tx.customer.upsert({
      where: { mobile: body.mobile },
      create: { mobile: body.mobile, fullName: body.customerName },
      update: {}
    });
    const orderNumber = `RD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const created = await tx.order.create({
      data: {
        orderNumber, customerId: customer.id, customerName: body.customerName,
        mobile: body.mobile, city: body.city, address: body.address,
        postalCode: body.postalCode || null, notes: body.notes || null,
        totalAmount: total, items: { create: lines }
      },
      include: { items: true }
    });
    for (const line of lines) {
      const changed = await tx.productVariant.updateMany({
        where: { id: line.variantId, isActive: true, stockQuantity: { gte: line.quantity } },
        data: { stockQuantity: { decrement: line.quantity } }
      });
      if (changed.count !== 1) throw Object.assign(new Error("موجودی یکی از کالاها هم‌زمان تغییر کرد؛ سفارش ثبت نشد. سبد را تازه‌سازی کنید."), { status: 409 });
      await tx.stockMovement.create({ data: { variantId: line.variantId, type: "OUT", quantity: line.quantity, reason: `رزرو سفارش ${orderNumber}` } });
    }
    return created;
  }, { isolationLevel: "Serializable" });

  res.status(201).json({
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount.toString(),
    message: "درخواست سفارش ثبت شد. فروشگاه برای تأیید نهایی با شما تماس می‌گیرد."
  });
}));

app.get("/admin/orders", requireAuth, allowRoles("OWNER", "SELLER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  await expireUnpaidOrders();
  const orders = await prisma.order.findMany({
    include: { items: true }, orderBy: { createdAt: "desc" }, take: 100
  });
  res.json(orders.map(o => ({ ...o, totalAmount: o.totalAmount.toString(), items: o.items.map(i => ({ ...i, unitPrice: i.unitPrice.toString(), lineTotal: i.lineTotal.toString() })) })));
}));

app.patch("/admin/orders/:id/status", requireAuth, allowRoles("OWNER", "ORDER_MANAGER"), asyncRoute(async (req, res) => {
  const body = z.object({ status: z.enum(["CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"]) }).parse(req.body);

  const result = await prisma.$transaction(async tx => {
    const order = await tx.order.findUnique({
      where: { id: req.params.id },
      include: { items: true }
    });

    if (!order) throw Object.assign(new Error("سفارش پیدا نشد."), { status: 404 });
    if (body.status === "CANCELLED" && order.paymentStatus !== "UNPAID") {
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

    const changed = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: body.status }
    });

    if (changed.count !== 1) {
      throw Object.assign(new Error("وضعیت سفارش هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید."), { status: 409 });
    }

    if (body.status === "CANCELLED") {
      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stockQuantity: { increment: item.quantity } }
        });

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
    adminNote: z.string().trim().max(1000).optional().nullable()
  }).strict().parse(req.body);

  const changed = await prisma.wholesaleApplication.updateMany({
    where: { id: req.params.id, status: "PENDING" },
    data: {
      status: body.status,
      adminNote: body.adminNote || null,
      reviewedAt: new Date(),
      reviewedById: req.staff.id
    }
  });

  if (changed.count !== 1) {
    const exists = await prisma.wholesaleApplication.findUnique({
      where: { id: req.params.id },
      select: { id: true }
    });
    if (!exists) throw Object.assign(new Error("درخواست همکاری پیدا نشد."), { status: 404 });
    throw Object.assign(new Error("این درخواست قبلاً بررسی شده است؛ فهرست را تازه‌سازی کنید."), { status: 409 });
  }

  const application = await prisma.wholesaleApplication.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      mobile: true,
      fullName: true,
      businessName: true,
      city: true,
      status: true,
      adminNote: true,
      reviewedAt: true
    }
  });

  res.json(application);
}));


app.use((err, _req, res, _next) => {
  if (err instanceof z.ZodError) return res.status(400).json({ message: "اطلاعات ورودی معتبر نیست.", issues: err.issues });
  if (err.code === "P2002") return res.status(409).json({ message: "مقدار یکتای واردشده قبلاً ثبت شده است." });
  if (err.code === "P2025") return res.status(404).json({ message: "مورد درخواستی پیدا نشد." });
  if (err.code === "P2034") return res.status(409).json({ message: "اطلاعات هم‌زمان تغییر کرد؛ درخواست را دوباره بررسی و ارسال کنید." });
  console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : "خطای داخلی سرور." });
});

expireUnpaidOrders().catch(error => console.error("خطای انقضای اولیه سفارش‌ها:", error));
setInterval(() => {
  expireUnpaidOrders().catch(error => console.error("خطای اجرای دوره‌ای انقضای سفارش‌ها:", error));
}, 60 * 1000);

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`Radin API listening on http://localhost:${port}`));

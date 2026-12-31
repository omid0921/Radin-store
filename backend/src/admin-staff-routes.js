import { Router } from "express";
import { z } from "zod";

const staffRoles = ["OWNER", "SELLER", "WAREHOUSE", "ORDER_MANAGER"];
const staffPublicSelect = {
  id: true,
  mobile: true,
  fullName: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true
};

export function createAdminStaffRouter({ prisma, hashPassword, requireAuth, allowRoles }) {
  const router = Router();
  const wrap = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

  router.get("/", requireAuth, allowRoles("OWNER"), wrap(async (_req, res) => {
    const staff = await prisma.staff.findMany({
      orderBy: [{ isActive: "desc" }, { fullName: "asc" }],
      select: staffPublicSelect
    });
    res.json({ staff });
  }));

  router.post("/", requireAuth, allowRoles("OWNER"), wrap(async (req, res) => {
    const body = z.object({
      mobile: z.string().trim().min(8).max(20),
      fullName: z.string().trim().min(2).max(120),
      password: z.string().min(10).max(100),
      role: z.enum(staffRoles).default("SELLER")
    }).strict().parse(req.body);

    try {
      const staff = await prisma.staff.create({
        data: {
          mobile: body.mobile,
          fullName: body.fullName,
          passwordHash: await hashPassword(body.password),
          role: body.role
        },
        select: staffPublicSelect
      });
      res.status(201).json({ staff });
    } catch (error) {
      if (error?.code === "P2002") return res.status(409).json({ message: "این شماره موبایل قبلاً برای یکی از کاربران مدیریت ثبت شده است." });
      throw error;
    }
  }));

  router.patch("/:id", requireAuth, allowRoles("OWNER"), wrap(async (req, res) => {
    const body = z.object({
      mobile: z.string().trim().min(8).max(20).optional(),
      fullName: z.string().trim().min(2).max(120).optional(),
      password: z.string().min(10).max(100).optional(),
      role: z.enum(staffRoles).optional(),
      isActive: z.boolean().optional()
    }).strict().refine(value => Object.keys(value).length > 0, "حداقل یک تغییر معتبر لازم است.").parse(req.body);

    if (req.params.id === req.staff.id && (body.isActive === false || (body.role && body.role !== "OWNER"))) {
      return res.status(409).json({ message: "برای جلوگیری از قفل‌شدن پنل، نمی‌توانید حساب مدیرِ واردشده را غیرفعال یا تنزل سطح دهید." });
    }

    const passwordHash = body.password ? await hashPassword(body.password) : undefined;
    const data = { ...body };
    delete data.password;
    if (passwordHash) data.passwordHash = passwordHash;

    try {
      const staff = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(74192832)) AS lock`;
        const current = await tx.staff.findUnique({ where: { id: req.params.id } });
        if (!current) return null;

        const willRemoveActiveOwner = current.role === "OWNER" && current.isActive &&
          ((body.isActive === false) || (body.role !== undefined && body.role !== "OWNER"));
        if (willRemoveActiveOwner) {
          const activeOwners = await tx.staff.count({ where: { role: "OWNER", isActive: true } });
          if (activeOwners <= 1) {
            const error = new Error("حداقل یک مدیر اصلی فعال باید در سامانه باقی بماند.");
            error.status = 409;
            throw error;
          }
        }

        return tx.staff.update({
          where: { id: current.id },
          data,
          select: staffPublicSelect
        });
      });
      if (!staff) return res.status(404).json({ message: "کاربر مدیریت پیدا نشد." });
      res.json({ staff });
    } catch (error) {
      if (error?.code === "P2002") return res.status(409).json({ message: "این شماره موبایل قبلاً ثبت شده است." });
      throw error;
    }
  }));

  return router;
}

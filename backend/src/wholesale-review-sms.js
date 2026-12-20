import { normalizeIranMobile } from "./mobile.js";

export function createWholesaleReviewSmsWorker({
  prisma,
  sendSms,
  logger = console,
  clock = () => new Date()
}) {
  if (!prisma?.wholesaleApplication || typeof sendSms !== "function") {
    throw new TypeError("وابستگی‌های صف پیامک معتبر نیستند.");
  }

  return async function sendPendingWholesaleReviewSms() {
    const now = clock();

    const dueApplications = await prisma.wholesaleApplication.findMany({
      where: {
        status: { in: ["APPROVED", "REJECTED"] },
        reviewSmsStatus: "PENDING",
        reviewSmsNextAttemptAt: { lte: now }
      },
      select: {
        id: true,
        mobile: true,
        fullName: true,
        type: true,
        status: true,
        reviewSmsAttempts: true
      },
      orderBy: [
        { createdAt: "asc" },
        { id: "asc" }
      ],
      take: 50
    });

    for (const application of dueApplications) {
      try {
        const attemptNumber = application.reviewSmsAttempts + 1;
        const retryAt = new Date(clock().getTime() + 15 * 60 * 1000);

        const claimed = await prisma.wholesaleApplication.updateMany({
          where: {
            id: application.id,
            status: application.status,
            reviewSmsStatus: "PENDING",
            reviewSmsAttempts: application.reviewSmsAttempts,
            reviewSmsNextAttemptAt: { lte: now }
          },
          data: {
            reviewSmsAttempts: { increment: 1 },
            reviewSmsNextAttemptAt: retryAt
          }
        });

        if (claimed.count !== 1) continue;

        const normalizedMobile = normalizeIranMobile(application.mobile);

        if (!normalizedMobile) {
          await prisma.wholesaleApplication.updateMany({
            where: {
              id: application.id,
              reviewSmsStatus: "PENDING",
              reviewSmsAttempts: attemptNumber
            },
            data: {
              reviewSmsStatus: "FAILED",
              reviewSmsNextAttemptAt: null,
              reviewSmsLastError: "شماره موبایل ذخیره‌شده معتبر نیست."
            }
          });
          continue;
        }

        const recipient = "+98" + normalizedMobile.slice(1);
        const name = String(application.fullName || "مشتری").trim().slice(0, 80);
        const creditNotice = application.type === "CREDIT"
          ? " توجه: این تأیید به‌معنای فعال‌شدن اعتبار یا مجوز خرید چکی نیست."
          : "";

        const message = application.status === "APPROVED"
          ? `رادین | ${name} عزیز، درخواست همکاری عمده شما تأیید شد. برای ادامه همکاری با فروشگاه در ارتباط باشید.${creditNotice}`
          : `رادین | ${name} عزیز، درخواست همکاری عمده شما در حال حاضر تأیید نشد. از ثبت درخواست شما سپاسگزاریم.`;

        let result;

        try {
          result = await sendSms(recipient, message);
        } catch (sendError) {
          const safeError = "ارسال پیامک ناموفق بود؛ جزئیات فنی ذخیره نشده است.";

          const exhausted = attemptNumber >= 8;

          await prisma.wholesaleApplication.updateMany({
            where: {
              id: application.id,
              reviewSmsStatus: "PENDING",
              reviewSmsAttempts: attemptNumber
            },
            data: {
              reviewSmsStatus: exhausted ? "FAILED" : "PENDING",
              reviewSmsNextAttemptAt: exhausted ? null : retryAt,
              reviewSmsLastError: safeError
            }
          });

          logger.error(
            "خطای ارسال پیامک نتیجه درخواست همکاری:",
            application.id,
            exhausted ? "نیازمند پیگیری دستی" : `تلاش ${attemptNumber} از 8`
          );
          continue;
        }

        try {
          const saved = await prisma.wholesaleApplication.updateMany({
            where: {
              id: application.id,
              reviewSmsStatus: "PENDING",
              reviewSmsAttempts: attemptNumber
            },
            data: {
              reviewSmsStatus: "SENT",
              reviewSmsSentAt: clock(),
              reviewSmsProviderId: result?.id || null,
              reviewSmsNextAttemptAt: null,
              reviewSmsLastError: null
            }
          });

          if (saved.count !== 1) {
            logger.error(
              "پیامک ارسال شد اما وضعیت آن در دیتابیس ثبت نشد:",
              application.id
            );
          }
        } catch (persistError) {
          logger.error(
            "پیامک احتمالاً ارسال شده اما ثبت موفقیت در دیتابیس شکست خورد؛ احتمال ارسال تکراری وجود دارد:",
            application.id
          );
        }
      } catch (applicationError) {
        logger.error(
          "خطای پردازش مستقل درخواست پیامکی:",
          application.id
        );
      }
    }
  };
}

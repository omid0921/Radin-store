const EDITABLE_STATUSES = ["NEEDS_TRANSLATION", "TRANSLATED", "PENDING_APPROVAL"];

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export async function saveClubNewsTranslation(prisma, id, input) {
  const current = await prisma.clubNewsItem.findUnique({ where: { id } });
  if (!current) fail(404, "خبر پیدا نشد.");
  if (!EDITABLE_STATUSES.includes(current.status)) {
    fail(409, "وضعیت این خبر اجازه ویرایش ترجمه را نمی‌دهد.");
  }
  const changed = await prisma.clubNewsItem.updateMany({
    where: {
      id: current.id,
      status: { in: EDITABLE_STATUSES },
      updatedAt: current.updatedAt
    },
    data: { ...input, status: "PENDING_APPROVAL", reviewedAt: null }
  });
  if (changed.count !== 1) fail(409, "خبر هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
  return prisma.clubNewsItem.findUnique({ where: { id: current.id } });
}

export async function publishClubNewsItem(prisma, id, staffId, now = new Date()) {
  return prisma.$transaction(async tx => {
    const item = await tx.clubNewsItem.findUnique({
      where: { id },
      include: { source: true }
    });
    if (!item) fail(404, "خبر پیدا نشد.");
    if (item.status !== "PENDING_APPROVAL") {
      fail(409, "ابتدا ترجمه فارسی خبر را ذخیره کنید.");
    }
    const fields = [item.translatedTitle, item.translatedSummary, item.translatedBody];
    if (!fields.every(value => value && /[\u0600-\u06FF]/.test(value))) {
      fail(400, "متن فارسی خبر کامل نیست.");
    }

    const claimed = await tx.clubNewsItem.updateMany({
      where: { id: item.id, status: "PENDING_APPROVAL", updatedAt: item.updatedAt },
      data: { status: "PUBLISHED", publishedAt: now, reviewedAt: now }
    });
    if (claimed.count !== 1) {
      fail(409, "خبر هم‌زمان توسط مدیر دیگری تغییر کرده است.");
    }

    const existing = await tx.clubContent.findFirst({
      where: { sourceUrl: item.externalUrl }
    });
    if (existing) fail(409, "این خبر قبلاً در باشگاه ثبت شده است.");

    return tx.clubContent.create({
      data: {
        title: item.translatedTitle,
        summary: item.translatedSummary,
        body: item.translatedBody,
        type: "AUTO_NEWS",
        status: "PUBLISHED",
        publishedAt: now,
        expiresAt: new Date(now.getTime() + 7 * 86400000),
        audience: "ALL",
        featured: false,
        imageUrl: item.imageUrl,
        sourceName: item.source.name,
        sourceUrl: item.externalUrl,
        createdById: staffId
      }
    });
  }, { isolationLevel: "Serializable" });
}

export async function rejectClubNewsItem(prisma, id, now = new Date()) {
  const current = await prisma.clubNewsItem.findUnique({ where: { id } });
  if (!current) fail(404, "خبر پیدا نشد.");
  if (!EDITABLE_STATUSES.includes(current.status)) {
    fail(409, "خبر منتشرشده یا بایگانی‌شده قابل رد کردن نیست.");
  }
  const changed = await prisma.clubNewsItem.updateMany({
    where: {
      id: current.id,
      status: { in: EDITABLE_STATUSES },
      updatedAt: current.updatedAt
    },
    data: { status: "REJECTED", reviewedAt: now }
  });
  if (changed.count !== 1) fail(409, "خبر هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
  return prisma.clubNewsItem.findUnique({ where: { id: current.id } });
}

export async function archiveClubNewsItem(prisma, id, now = new Date()) {
  return prisma.$transaction(async tx => {
    const current = await tx.clubNewsItem.findUnique({ where: { id } });
    if (!current) fail(404, "خبر پیدا نشد.");
    if (current.status !== "PUBLISHED") {
      fail(409, "فقط خبر منتشرشده قابل بایگانی است.");
    }
    const changed = await tx.clubNewsItem.updateMany({
      where: { id: current.id, status: "PUBLISHED", updatedAt: current.updatedAt },
      data: { status: "ARCHIVED", reviewedAt: now }
    });
    if (changed.count !== 1) fail(409, "خبر هم‌زمان تغییر کرده است؛ فهرست را تازه‌سازی کنید.");
    await tx.clubContent.updateMany({
      where: { sourceUrl: current.externalUrl, type: "AUTO_NEWS", status: "PUBLISHED" },
      data: { status: "ARCHIVED", publishedAt: null }
    });
    return tx.clubNewsItem.findUnique({ where: { id: current.id } });
  }, { isolationLevel: "Serializable" });
}

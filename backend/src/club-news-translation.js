const PERSIAN_RE = /[\u0600-\u06FF]/;

export function parseClubNewsTranslationOutput(raw, expectedIds) {
  let parsed;
  if (raw && typeof raw === "object") {
    parsed = raw;
  } else {
    let text = String(raw ?? "").trim();
    text = text.replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    if (first < 0 || last <= first) throw new Error("پاسخ مترجم قالب JSON معتبر ندارد.");
    parsed = JSON.parse(text.slice(first, last + 1));
  }
  const rows = Array.isArray(parsed) ? parsed : parsed.items;
  if (!Array.isArray(rows)) throw new Error("فهرست ترجمه‌ها در پاسخ هوش مصنوعی وجود ندارد.");

  const expected = new Set(expectedIds);
  const seen = new Set();
  const valid = [];
  for (const row of rows) {
    if (!row || typeof row.id !== "string" || !expected.has(row.id) || seen.has(row.id)) continue;
    const translatedTitle = String(row.translatedTitle ?? "").trim();
    const translatedSummary = String(row.translatedSummary ?? "").trim();
    const translatedBody = String(row.translatedBody ?? "").trim();
    if (
      translatedTitle.length < 5 || translatedTitle.length > 250 ||
      translatedSummary.length < 10 || translatedSummary.length > 1200 ||
      translatedBody.length < 30 || translatedBody.length > 12000 ||
      ![translatedTitle, translatedSummary, translatedBody].every(value => PERSIAN_RE.test(value))
    ) continue;
    seen.add(row.id);
    valid.push({ id: row.id, translatedTitle, translatedSummary, translatedBody });
  }
  return valid;
}

export async function translateClubNewsBatch(prisma, options = {}) {
  const limit = Math.max(1, Math.min(5, Number(options.limit) || 5));
  const baseUrl = String(process.env.NEON_AI_GATEWAY_BASE_URL || "").replace(/\/+$/, "");
  const token = String(process.env.NEON_AI_GATEWAY_TOKEN || "");
  const configuredModel = String(process.env.RADIN_AI_MODEL || "").trim();
  const model = configuredModel && !/(codex|pro)$/i.test(configuredModel) ? configuredModel : "gpt-5-mini";
  if (!baseUrl || !token) {
    throw Object.assign(new Error("درگاه هوش مصنوعی رادین تنظیم نشده است."), { status: 503 });
  }

  const items = await prisma.clubNewsItem.findMany({
    where: { status: "NEEDS_TRANSLATION" },
    orderBy: [{ sourcePublishedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take: limit,
    select: { id: true, title: true, excerpt: true }
  });
  if (!items.length) return { requested: 0, translated: 0, skipped: 0, remaining: 0 };

  const prompt = [
    "تو ویراستار فارسی باشگاه مشتریان فروشگاه رادین هستی.",
    "برای هر خبر، فقط بر اساس عنوان و خلاصه منبع، یک بازنویسی کوتاه، دقیق و روان فارسی تولید کن.",
    "هیچ واقعیت، عدد، مشخصات فنی، نقل‌قول یا نتیجه‌ای که در متن منبع نیست اضافه نکن.",
    "از ترجمه لفظ‌به‌لفظ طولانی خودداری کن؛ خلاصه و متن را مستقل و با بیان تازه بنویس.",
    "نام برندها و مدل‌های خاص را در صورت نیاز حفظ کن، اما نثر و توضیحات باید فارسی روان باشد.",
    "خروجی فقط یک JSON object با کلید items باشد؛ هر عضو دقیقاً شامل id، translatedTitle، translatedSummary و translatedBody باشد.",
    "هیچ توضیح، Markdown یا متن خارج از JSON ننویس.",
    "همه شناسه‌ها را دقیقاً همان‌طور که دریافت کرده‌ای برگردان."
  ].join("\n");
  const response = await (options.fetchImpl || fetch)(baseUrl + "/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      max_completion_tokens: 3500,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: JSON.stringify({
          articles: items.map(item => ({
            id: item.id,
            title: String(item.title || "").slice(0, 500),
            excerpt: String(item.excerpt || "").slice(0, 1600)
          }))
        }) }
      ]
    }),
    signal: AbortSignal.timeout(45_000)
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = payload?.error?.unavailable_reason;
    const message = reason === "paid_plan_required"
      ? "اعتبار درگاه هوش مصنوعی فعال نیست؛ برای ترجمه خودکار باید اعتبار AI Gateway تهیه شود."
      : String(payload?.error?.message || payload?.message || "سرویس ترجمه پاسخ موفقی نداد.");
    throw Object.assign(new Error(message), { status: 503 });
  }
  const messageContent = payload?.choices?.[0]?.message?.content;
  const raw = Array.isArray(messageContent)
    ? messageContent.map(part => part?.text || "").join("\n")
    : String(messageContent || "");
  const translations = parseClubNewsTranslationOutput(raw, items.map(item => item.id));
  let translated = 0;
  for (const translation of translations) {
    const updated = await prisma.clubNewsItem.updateMany({
      where: { id: translation.id, status: "NEEDS_TRANSLATION" },
      data: {
        translatedTitle: translation.translatedTitle,
        translatedSummary: translation.translatedSummary,
        translatedBody: translation.translatedBody,
        status: "PENDING_APPROVAL",
        reviewedAt: null
      }
    });
    translated += updated.count || 0;
  }
  const remaining = await prisma.clubNewsItem.count({ where: { status: "NEEDS_TRANSLATION" } });
  return {
    requested: items.length,
    translated,
    skipped: items.length - translated,
    remaining,
    model
  };
}

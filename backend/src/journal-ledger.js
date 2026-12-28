const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });

const normalize = rows => rows.map(x => ({
  accountId: x.accountId,
  debit: BigInt(x.debit),
  credit: BigInt(x.credit),
  description: x.description || null
})).sort((a,b) =>
  a.accountId.localeCompare(b.accountId) ||
  a.debit.toString().localeCompare(b.debit.toString()) ||
  a.credit.toString().localeCompare(b.credit.toString())
);

export async function createJournalEntry(tx, input) {
  if (!input.sourceType || !input.sourceId || !input.recordedById)
    throw fail("منبع و ثبت‌کننده سند الزامی است.");

  const description = String(input.description || "").trim();
  if (description.length < 2 || description.length > 500)
    throw fail("شرح سند معتبر نیست.");

  if (!Array.isArray(input.lines) || input.lines.length < 2)
    throw fail("سند باید حداقل دو ردیف داشته باشد.");

  const accountCodes = [...new Set(input.lines
    .filter(x => !x.accountId && x.accountCode)
    .map(x => String(x.accountCode)))];
  const codeAccounts = accountCodes.length
    ? await tx.chartAccount.findMany({
        where: { code: { in: accountCodes } },
        select: { id: true, code: true }
      })
    : [];
  const accountIdByCode = new Map(codeAccounts.map(x => [x.code, x.id]));

  const lines = input.lines.map(x => {
    const accountId = x.accountId || accountIdByCode.get(String(x.accountCode || ""));

    let debit, credit;
    try {
      debit = BigInt(x.debit ?? 0);
      credit = BigInt(x.credit ?? 0);
    } catch { throw fail("مبلغ سند معتبر نیست."); }

    if (!accountId || debit < 0n || credit < 0n ||
        ((debit > 0n) === (credit > 0n)))
      throw fail("هر ردیف باید فقط بدهکار یا فقط بستانکار باشد.");

    return {
      accountId, debit, credit,
      description: x.description ? String(x.description).trim().slice(0,300) : null
    };
  });

  const debit = lines.reduce((s,x) => s + x.debit, 0n);
  const credit = lines.reduce((s,x) => s + x.credit, 0n);
  if (debit <= 0n || debit !== credit)
    throw fail("سند نامتوازن است.");

  const ids = [...new Set(lines.map(x => x.accountId))];
  const accounts = await tx.chartAccount.findMany({
    where: { id: { in: ids }, isActive: true },
    select: { id: true }
  });
  if (accounts.length !== ids.length)
    throw fail("حساب نامعتبر یا غیرفعال است.");

  const where = { sourceType: String(input.sourceType), sourceId: String(input.sourceId) };
  const existing = await tx.journalEntry.findFirst({ where });

  if (existing) {
    const oldLines = await tx.journalLine.findMany({ where: { entryId: existing.id } });
    const same = JSON.stringify(normalize(oldLines), (_,v) =>
      typeof v === "bigint" ? v.toString() : v
    ) === JSON.stringify(normalize(lines), (_,v) =>
      typeof v === "bigint" ? v.toString() : v
    );
    if (existing.status !== "POSTED" || existing.description !== description ||
        BigInt(existing.totalDebit) !== debit ||
        BigInt(existing.totalCredit) !== credit || !same)
      throw fail("این منبع قبلاً با اطلاعات متفاوت ثبت شده است.", 409);
    return { ...existing, lines: oldLines };
  }

  const seq = await tx.journalSequence.upsert({
    where: { id: "PRIMARY" },
    create: { id: "PRIMARY", value: 1 },
    update: { value: { increment: 1 } }
  });

  const entryNumber = "JE-" + String(seq.value).padStart(8, "0");
  await tx.journalEntry.create({
    data: {
      entryNumber, occurredAt: input.occurredAt || new Date(),
      description, sourceType: where.sourceType, sourceId: where.sourceId,
      status: "POSTED", totalDebit: debit, totalCredit: credit,
      createdById: input.recordedById,
      lines: { create: lines }
    },
    include: { lines: true }
  });
  return tx.journalEntry.findFirst({ where, include: { lines: true } });
}


export function requirePostedJournalEntry(entry, label = "سند مالی") {
  if (!entry) {
    throw Object.assign(new Error(`سند حسابداری ${label} پیدا نشد؛ ابطال برای جلوگیری از مغایرت متوقف شد.`), { status: 409 });
  }
  if (entry.status !== "POSTED") {
    throw Object.assign(new Error(`سند حسابداری ${label} در وضعیت قطعی نیست.`), { status: 409 });
  }
  if (!Array.isArray(entry.lines) || entry.lines.length < 2) {
    throw Object.assign(new Error(`ردیف‌های سند حسابداری ${label} ناقص است؛ ابطال متوقف شد.`), { status: 409 });
  }
  return entry;
}

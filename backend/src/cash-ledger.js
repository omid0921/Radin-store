export async function recordCashLedgerOnce(tx, data) {
  if (!data.sourceType || !data.sourceId || !data.entryType) {
    throw new Error("شناسه منبع برای ثبت امن گردش مالی الزامی است.");
  }

  const where = {
    sourceType: data.sourceType,
    sourceId: data.sourceId,
    entryType: data.entryType
  };

  await tx.cashLedgerEntry.createMany({
    data: [{
      accountId: data.accountId,
      direction: data.direction || "IN",
      entryType: data.entryType,
      amount: data.amount,
      status: "POSTED",
      occurredAt: data.occurredAt || new Date(),
      description: data.description,
      reference: data.reference || null,
      sourceType: data.sourceType,
      sourceId: data.sourceId,
      recordedById: data.recordedById
    }],
    skipDuplicates: true
  });

  const entry = await tx.cashLedgerEntry.findFirst({
    where,
    select: {
      id: true,
      accountId: true,
      direction: true,
      entryType: true,
      amount: true
    }
  });

  if (!entry) {
    throw new Error("ثبت یا بازیابی گردش مالی با موفقیت انجام نشد.");
  }

  const requestedDirection = data.direction || "IN";
  const sameAmount = BigInt(entry.amount) === BigInt(data.amount);

  if (
    entry.accountId !== data.accountId ||
    entry.direction !== requestedDirection ||
    entry.entryType !== data.entryType ||
    !sameAmount
  ) {
    throw Object.assign(
      new Error("تعارض اطلاعات: این منبع قبلاً با مبلغ، حساب یا جهت متفاوت ثبت شده است."),
      { status: 409 }
    );
  }

  return entry;
}


export function requireCashLedgerSource(entry) {
  if (!entry?.sourceType || !entry?.sourceId) {
    throw Object.assign(
      new Error("منبع گردش مالی مشخص نیست؛ برای جلوگیری از مغایرت، ابطال متوقف شد."),
      { status: 409 }
    );
  }
  return entry;
}


const CASH_LEDGER_REVERSAL_TYPES = Object.freeze({
  MANUAL_CASH_LEDGER: "MANUAL_CASH_LEDGER_VOID",
  DIRECT_CASH_TRANSACTION: "DIRECT_CASH_TRANSACTION_VOID",
  CASH_ACCOUNT_OPENING: "CASH_ACCOUNT_OPENING_VOID"
});

export function buildCashLedgerReversalInput(entry, { recordedById, reason } = {}) {
  requireCashLedgerSource(entry);
  const reverseSourceType = CASH_LEDGER_REVERSAL_TYPES[entry.sourceType];
  if (!reverseSourceType) {
    throw Object.assign(
      new Error("این گردش به عملیات دیگری متصل است؛ از بخش اصلی همان عملیات اصلاح شود."),
      { status: 409 }
    );
  }
  if (!recordedById || !String(reason || "").trim()) {
    throw new Error("ثبت‌کننده و علت ابطال سند الزامی است.");
  }
  return {
    sourceType: entry.sourceType,
    sourceId: entry.sourceId,
    reverseSourceType,
    reverseSourceId: entry.sourceId,
    recordedById,
    reason: String(reason).trim()
  };
}


export async function resolveCashLedgerReversalSource(tx, entry) {
  if (entry?.sourceType && entry?.sourceId) return entry;
  if (entry?.sourceType || entry?.sourceId || !entry?.id) {
    throw Object.assign(
      new Error("منبع گردش مالی ناقص است؛ ابطال برای جلوگیری از مغایرت متوقف شد."),
      { status: 409 }
    );
  }
  const legacyDirectJournal = await tx.journalEntry.findFirst({
    where: { sourceType: "DIRECT_CASH_TRANSACTION", sourceId: entry.id },
    select: { id: true }
  });
  if (legacyDirectJournal) {
    return { ...entry, sourceType: "DIRECT_CASH_TRANSACTION", sourceId: entry.id };
  }
  return requireCashLedgerSource(entry);
}

import { ensureChartOfAccounts } from "./chart-of-accounts.js";

export function nextCashChartCode(parentCode, usedCodes = []) {
  const used = new Set(usedCodes.map(String));
  for (let i = 1; i <= 9999; i++) {
    const code = String(parentCode) + String(i).padStart(4, "0");
    if (!used.has(code)) return code;
  }
  throw new Error("ظرفیت کد حساب‌های معین این گروه تکمیل شده است.");
}

export async function ensureCashAccountChartAccount(tx, cashAccountId) {
  await ensureChartOfAccounts(tx);

  const cash = await tx.cashAccount.findUnique({
    where: { id: cashAccountId },
    include: { chartAccount: true }
  });
  if (!cash) throw new Error("حساب صندوق یا بانک پیدا نشد.");

  const parentCode = cash.type === "CASH" ? "1010" :
    cash.type === "BANK" ? "1020" : null;
  if (!parentCode) throw new Error("نوع حساب صندوق یا بانک معتبر نیست.");

  const parent = await tx.chartAccount.findUnique({
    where: { code: parentCode }
  });
  if (!parent) throw new Error("حساب مادر صندوق یا بانک تعریف نشده است.");

  if (cash.chartAccount) {
    if (
      cash.chartAccount.type !== "ASSET" ||
      cash.chartAccount.normalBalance !== "DEBIT" ||
      cash.chartAccount.parentId !== parent.id
    ) {
      throw new Error("اتصال حساب معین با نوع صندوق یا بانک سازگار نیست.");
    }
    return cash;
  }

  const existing = await tx.chartAccount.findMany({
    where: { code: { startsWith: parentCode } },
    select: { code: true }
  });
  const code = nextCashChartCode(
    parentCode,
    existing.map(item => item.code)
  );

  const chartAccount = await tx.chartAccount.create({
    data: {
      code,
      name: cash.name,
      type: "ASSET",
      normalBalance: "DEBIT",
      parentId: parent.id,
      isSystem: true,
      isActive: cash.isActive,
      description: `حساب معین خودکار برای ${cash.type === "CASH" ? "صندوق" : "بانک"}؛ شناسه حساب: ${cash.id}`
    }
  });

  return tx.cashAccount.update({
    where: { id: cash.id },
    data: { chartAccountId: chartAccount.id },
    include: { chartAccount: true }
  });
}

export async function linkedCashChartId(tx, cashAccountId) {
  const cash = await ensureCashAccountChartAccount(tx, cashAccountId);
  if (!cash.chartAccountId) {
    throw new Error("حساب صندوق یا بانک به حساب معین دفترکل متصل نیست.");
  }
  return cash.chartAccountId;
}

import { createJournalEntry } from "./journal-ledger.js";

export async function reverseCashJournal(tx, input) {
  const original = await tx.journalEntry.findFirst({
    where: {
      sourceType: input.sourceType,
      sourceId: input.sourceId
    },
    include: { lines: true }
  });

  if (!original) {
    throw Object.assign(
      new Error("سند حسابداری متناظر پیدا نشد؛ برای جلوگیری از مغایرت، ابطال انجام نشد."),
      { status: 409 }
    );
  }

  if (original.status !== "POSTED") {
    throw Object.assign(new Error("سند اصلی قبلاً ابطال شده است."), { status: 409 });
  }

  return createJournalEntry(tx, {
    sourceType: input.reverseSourceType,
    sourceId: input.reverseSourceId,
    occurredAt: input.occurredAt || new Date(),
    description: `سند معکوس: ${input.reason}`,
    recordedById: input.recordedById,
    lines: original.lines.map(line => ({
      accountId: line.accountId,
      debit: line.credit,
      credit: line.debit,
      description: "معکوس‌سازی سند اصلی"
    }))
  });
}

export async function syncCashAccountChartName(tx, account) {
  if (!account?.chartAccountId) return account;
  await tx.chartAccount.update({
    where: { id: account.chartAccountId },
    data: { name: account.name }
  });
  return account;
}


export async function resolveCashAccountForType(tx, type, messages = {}) {
  const accounts = await tx.cashAccount.findMany({
    where: { type, isActive: true },
    select: { id: true, isDefault: true }
  });

  if (accounts.length === 0) {
    throw Object.assign(
      new Error(messages.missing || "حساب فعال مناسب تعریف نشده است."),
      { status: 409 }
    );
  }

  if (accounts.length === 1) return accounts[0].id;

  const defaults = accounts.filter(account => account.isDefault === true);
  if (defaults.length === 1) return defaults[0].id;

  throw Object.assign(
    new Error(messages.ambiguous || "چند حساب فعال وجود دارد؛ ابتدا حساب پیش‌فرض را مشخص کنید."),
    { status: 409 }
  );
}

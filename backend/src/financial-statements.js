
const n = v => BigInt(v ?? 0);

export function calculateFinancialStatements({ accounts = [], entries = [], from = null, to = null }) {
  const accountMap = new Map(accounts.map(a => [a.id, a]));
  const totals = new Map(accounts.map(a => [a.id, {
    periodDebit: 0n, periodCredit: 0n,
    totalDebit: 0n, totalCredit: 0n
  }]));
  let postedEntryCount = 0;

  for (const entry of entries) {
    if (entry.status !== "POSTED") continue;
    postedEntryCount++;
    const date = new Date(entry.occurredAt);
    for (const line of entry.lines || []) {
      const account = accountMap.get(line.accountId);
      const sum = totals.get(line.accountId);
      if (!account || !sum) continue;
      const debit = n(line.debit), credit = n(line.credit);
      sum.totalDebit += debit;
      sum.totalCredit += credit;
      if ((!from || date >= new Date(from)) && (!to || date <= new Date(to))) {
        sum.periodDebit += debit;
        sum.periodCredit += credit;
      }
    }
  }

  const profitRows = [];
  const balanceRows = [];
  let revenue = 0n, expenses = 0n;
  let cumulativeRevenue = 0n, cumulativeExpenses = 0n;
  let assets = 0n, liabilities = 0n, equity = 0n;

  for (const account of accounts) {
    const s = totals.get(account.id);
    if (!s) continue;
    const periodNet = account.type === "REVENUE"
      ? s.periodCredit - s.periodDebit
      : s.periodDebit - s.periodCredit;
    const totalNet = account.type === "REVENUE"
      ? s.totalCredit - s.totalDebit
      : s.totalDebit - s.totalCredit;

    if (account.type === "REVENUE") {
      revenue += periodNet;
      cumulativeRevenue += totalNet;
      if (s.periodDebit || s.periodCredit)
        profitRows.push({ code: account.code, name: account.name, type: account.type, amount: periodNet.toString() });
    } else if (account.type === "EXPENSE") {
      expenses += periodNet;
      cumulativeExpenses += totalNet;
      if (s.periodDebit || s.periodCredit)
        profitRows.push({ code: account.code, name: account.name, type: account.type, amount: periodNet.toString() });
    }

    let balance = 0n;
    if (account.type === "ASSET") {
      balance = s.totalDebit - s.totalCredit;
      assets += balance;
    } else if (account.type === "LIABILITY") {
      balance = s.totalCredit - s.totalDebit;
      liabilities += balance;
    } else if (account.type === "EQUITY") {
      balance = s.totalCredit - s.totalDebit;
      equity += balance;
    } else continue;

    if (balance !== 0n) balanceRows.push({
      code: account.code, name: account.name, type: account.type,
      balance: balance.toString()
    });
  }

  const netProfit = revenue - expenses;
  const cumulativeEarnings = cumulativeRevenue - cumulativeExpenses;
  const totalEquity = equity + cumulativeEarnings;
  const liabilitiesAndEquity = liabilities + totalEquity;

  return {
    postedEntryCount,
    profitLoss: {
      revenue: revenue.toString(),
      expenses: expenses.toString(),
      netProfit: netProfit.toString(),
      rows: profitRows
    },
    balanceSheet: {
      assets: assets.toString(),
      liabilities: liabilities.toString(),
      equity: equity.toString(),
      cumulativeEarnings: cumulativeEarnings.toString(),
      totalEquity: totalEquity.toString(),
      liabilitiesAndEquity: liabilitiesAndEquity.toString(),
      difference: (assets - liabilitiesAndEquity).toString(),
      balanced: assets === liabilitiesAndEquity,
      rows: balanceRows
    }
  };
}

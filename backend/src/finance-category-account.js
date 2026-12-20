export function resolveFinanceCategoryAccountCode(category, expectedKind) {
  const expectedType = expectedKind === "EXPENSE" ? "EXPENSE" :
    expectedKind === "INCOME" ? "REVENUE" : null;
  if (!expectedType) throw new Error("نوع دسته‌بندی مالی نامعتبر است.");
  if (!category || !category.isActive || category.kind !== expectedKind)
    throw new Error("دسته‌بندی مالی فعال یا معتبر نیست.");

  const code = category.chartAccountCode || (expectedKind === "EXPENSE" ? "6070" : "4030");
  if (category.chartAccountCode) {
    const account = category.chartAccount;
    if (!account || !account.isActive || account.type !== expectedType || account.code !== code)
      throw new Error("حساب دفتر کل دسته‌بندی نامعتبر یا غیرفعال است.");
  }
  return code;
}

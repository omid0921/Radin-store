export function parseClubAdminPagination(query = {}, prefix) {
  const pageKey = prefix + "Page";
  const sizeKey = prefix + "PageSize";
  const parse = (value, fallback) => {
    if (value === undefined) return fallback;
    const raw = String(value);
    if (!/^\d+$/.test(raw)) {
      throw Object.assign(new Error("شماره صفحه یا اندازه صفحه معتبر نیست."), { status: 400 });
    }
    const number = Number(raw);
    if (!Number.isSafeInteger(number) || number < 1) {
      throw Object.assign(new Error("شماره صفحه یا اندازه صفحه معتبر نیست."), { status: 400 });
    }
    return number;
  };
  const page = parse(query[pageKey], 1);
  const pageSize = Math.min(100, parse(query[sizeKey], 50));
  const skip = (page - 1) * pageSize;
  if (!Number.isSafeInteger(skip)) {
    throw Object.assign(new Error("شماره صفحه بیش از حد مجاز است."), { status: 400 });
  }
  return { page, pageSize, skip };
}

export function buildClubAdminPagination(pagination, total) {
  const safeTotal = Math.max(0, Number(total) || 0);
  const totalPages = Math.ceil(safeTotal / pagination.pageSize);
  return {
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: safeTotal,
    totalPages,
    hasPrevious: pagination.page > 1,
    hasNext: pagination.page * pagination.pageSize < safeTotal
  };
}

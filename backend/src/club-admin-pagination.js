export function parseClubAdminPagination(query = {}, prefix) {
  const pageKey = prefix + "Page";
  const sizeKey = prefix + "PageSize";
  const parse = (value, fallback, label) => {
    if (value === undefined) return fallback;
    const raw = String(value);
    if (!/^\\d+$/.test(raw)) {
      throw Object.assign(new Error("شماره صفحه یا اندازه صفحه معتبر نیست."), { status: 400 });
    }
    const number = Number(raw);
    if (!Number.isSafeInteger(number) || number < 1) {
      throw Object.assign(new Error("شماره صفحه یا اندازه صفحه معتبر نیست."), { status: 400 });
    }
    return number;
  };
  const page = parse(query[pageKey], 1, "page");
  const pageSize = Math.min(100, parse(query[sizeKey], 50, "pageSize"));
  const skip = (page - 1) * pageSize;
  if (!Number.isSafeInteger(skip)) {
    throw Object.assign(new Error("شماره صفحه بیش از حد مجاز است."), { status: 400 });
  }
  return { page, pageSize, skip };
}

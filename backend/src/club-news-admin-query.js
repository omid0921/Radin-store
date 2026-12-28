export function buildClubNewsAdminWhere({ status, q } = {}) {
  const where = {};
  if (status) where.status = status;
  const search = String(q ?? "").trim();
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { excerpt: { contains: search, mode: "insensitive" } },
      { externalUrl: { contains: search, mode: "insensitive" } }
    ];
  }
  return where;
}

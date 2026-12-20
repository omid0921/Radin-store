
export function chooseClubProduct(products = [], recentTitles = [], date = new Date()) {
  const used = new Set(recentTitles);
  const available = products.filter(product =>
    product.isActive &&
    (product.variants || []).some(v => v.isActive && Number(v.stockQuantity) > 0)
  );
  const fresh = available.filter(p => !used.has(`گجت رادین: ${p.name}`));
  const pool = fresh;
  if (!pool.length) return null;

  const day = Math.floor(Date.UTC(
    date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()
  ) / 86400000);
  return pool[((day % pool.length) + pool.length) % pool.length];
}

export function buildClubProductContent(product) {
  return {
    title: `گجت رادین: ${product.name}`,
    summary: `با این محصول بیشتر آشنا شوید${product.brand ? `؛ برند ${product.brand}` : ""}.`,
    body: [
      product.description?.trim() || "برای آشنایی بیشتر با این محصول، مشخصات آن را بررسی کنید.",
      "\n\nبرای اطلاع از قیمت و موجودی به‌روز، صفحه محصولات رادین را ببینید."
    ].join(""),
    type: "AUTO_GADGET",
    imageUrl: product.imageUrl || product.images?.[0] || null
  };
}

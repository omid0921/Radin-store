
export function validateProductReviewInput(input = {}) {
  const rating = Number(input.rating);
  const title = String(input.title || "").trim();
  const body = String(input.body || "").trim();
  const orderItemId = String(input.orderItemId || "").trim();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    throw new Error("امتیاز باید عدد صحیح بین ۱ تا ۵ باشد.");
  if (title.length < 3 || title.length > 120)
    throw new Error("عنوان نظر باید بین ۳ تا ۱۲۰ نویسه باشد.");
  if (body.length < 10 || body.length > 3000)
    throw new Error("متن نظر باید بین ۱۰ تا ۳۰۰۰ نویسه باشد.");
  if (!orderItemId)
    throw new Error("قلم سفارش معتبر نیست.");

  return { rating, title, body, orderItemId };
}

export function summarizeProductReviews(reviews = []) {
  const valid = reviews.filter(x =>
    Number.isInteger(Number(x.rating)) &&
    Number(x.rating) >= 1 && Number(x.rating) <= 5
  );
  const total = valid.length;
  const sum = valid.reduce((n, x) => n + Number(x.rating), 0);
  return {
    total,
    average: total ? Number((sum / total).toFixed(1)) : 0
  };
}

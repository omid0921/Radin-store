const ACTIVE_ORDER_CHEQUE_STATUSES = new Set([
  "REGISTERED", "PRESENTED", "BOUNCED", "CLEARED"
]);

export function requireActiveOrderChequeForDelivery({ expectedAmount, cheques } = {}) {
  let expected;
  try { expected = BigInt(expectedAmount); }
  catch {
    throw Object.assign(new Error("مبلغ چک مصوب سفارش معتبر نیست."), { status: 409 });
  }
  if (expected <= 0n) {
    throw Object.assign(new Error("مبلغ چک مصوب سفارش باید بیشتر از صفر باشد."), { status: 409 });
  }

  if (!Array.isArray(cheques)) {
    throw Object.assign(new Error("سوابق چک سفارش برای کنترل تحویل در دسترس نیست."), { status: 409 });
  }

  const active = cheques.filter(item => ACTIVE_ORDER_CHEQUE_STATUSES.has(item.status));
  if (active.length !== 1) {
    throw Object.assign(
      new Error(active.length === 0
        ? "چک معتبر و فعالی برای این سفارش ثبت نشده است؛ تحویل متوقف شد."
        : "بیش از یک چک فعال برای این سفارش ثبت شده است؛ تحویل متوقف شد."),
      { status: 409 }
    );
  }

  let amount;
  try { amount = BigInt(active[0].amount); }
  catch {
    throw Object.assign(new Error("مبلغ چک ثبت‌شده معتبر نیست؛ تحویل متوقف شد."), { status: 409 });
  }
  if (amount <= 0n || amount !== expected) {
    throw Object.assign(
      new Error("مبلغ چک فعال با مبلغ مصوب سفارش یکسان نیست؛ تحویل متوقف شد."),
      { status: 409 }
    );
  }

  return active[0];
}

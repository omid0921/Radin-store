import { takeRemainingLandedCost } from "./landed-cost.js";

export function planServicePartReturn({ allocations = [], quantity }) {
  if (!Number.isSafeInteger(quantity) || quantity <= 0)
    throw new Error("تعداد برگشتی باید عدد صحیح و مثبت باشد.");

  const rows = allocations.map(row => {
    const original = Number(row.quantity);
    const returned = Number(row.returnedQuantity || 0);
    const cost = BigInt(row.totalCost || 0);
    const returnedCost = BigInt(row.returnedCost || 0);
    if (!Number.isSafeInteger(original) || !Number.isSafeInteger(returned) ||
        original <= 0 || returned < 0 || returned > original ||
        cost < 0n || returnedCost < 0n || returnedCost > cost)
      throw new Error("اطلاعات سهم محموله نامعتبر است.");
    return {
      sourceId: row.id,
      supplierInvoiceItemId: row.supplierInvoiceItemId || null,
      remainingQuantity: original-returned,
      remainingCost: cost-returnedCost
    };
  });

  const available = rows.reduce((sum,row) => sum+row.remainingQuantity,0);
  if (quantity > available)
    throw new Error("تعداد برگشتی از قطعات مصرف‌شده و برگشت‌نخورده بیشتر است.");

  let left=quantity;
  let totalCost=0n;
  const items=[];
  for (const row of rows) {
    if (!left) break;
    if (!row.remainingQuantity) continue;
    const take=Math.min(left,row.remainingQuantity);
    const allocation=takeRemainingLandedCost(
      row.remainingCost,row.remainingQuantity,take
    );
    items.push({
      sourceId:row.sourceId,
      supplierInvoiceItemId:row.supplierInvoiceItemId,
      quantity:take,
      totalCost:allocation.portionCost
    });
    totalCost+=allocation.portionCost;
    left-=take;
  }
  if (left) throw new Error("تخصیص قطعات برگشتی کامل نشد.");
  return { quantity,totalCost,items };
}

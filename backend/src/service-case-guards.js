function conflict(message) {
  return Object.assign(new Error(message), { status: 409 });
}

export function assertServiceCaseCanClose({
  targetStatus, partsCount, costsCount, paymentsCount
}) {
  if (!["REJECTED", "CANCELLED"].includes(targetStatus)) return;
  if (partsCount > 0 || costsCount > 0 || paymentsCount > 0) {
    throw conflict("پرونده دارای سابقه قطعه، هزینه یا پرداخت است؛ ابتدا اصلاحات مالی و موجودی آن باید انجام شود.");
  }
}

export function assertWarrantyDecisionCanChange({
  currentWarrantyCovered, nextWarrantyCovered, confirmedPaymentCount
}) {
  if (
    nextWarrantyCovered !== currentWarrantyCovered &&
    confirmedPaymentCount > 0
  ) {
    throw conflict("پس از ثبت پرداخت تأییدشده، تغییر تصمیم ضمانت مجاز نیست.");
  }
}

export function assertServiceDeliveryPaid({ balance }) {
  if (BigInt(balance) > 0n) {
    throw conflict("تحویل دستگاه فقط پس از تسویه کامل هزینه خدمات مجاز است.");
  }
}

export function assertServicePartConsumptionStatus(status) {
  if (status !== "IN_REPAIR") {
    throw conflict("ثبت قطعه مصرفی فقط در وضعیت در حال تعمیر مجاز است.");
  }
}

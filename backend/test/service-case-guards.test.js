import test from "node:test";
import assert from "node:assert/strict";
import {
  assertServiceCaseCanClose,
  assertWarrantyDecisionCanChange,
  assertServiceDeliveryPaid,
  assertServicePartConsumptionStatus
} from "../src/service-case-guards.js";

test("رد یا لغو پرونده بدون سابقه مجاز است", () => {
  assert.doesNotThrow(() => assertServiceCaseCanClose({
    targetStatus:"CANCELLED", partsCount:0, costsCount:0, paymentsCount:0
  }));
});

test("پرونده دارای قطعه، هزینه یا پرداخت قابل لغو نیست", () => {
  for (const field of ["partsCount","costsCount","paymentsCount"]) {
    const data = {
      targetStatus:"REJECTED",
      partsCount:0,costsCount:0,paymentsCount:0
    };
    data[field] = 1;
    assert.throws(() => assertServiceCaseCanClose(data), {status:409});
  }
});

test("تغییر تصمیم ضمانت پس از پرداخت تأییدشده ممنوع است", () => {
  assert.throws(() => assertWarrantyDecisionCanChange({
    currentWarrantyCovered:false,
    nextWarrantyCovered:true,
    confirmedPaymentCount:1
  }), {status:409});
});

test("بدون پرداخت، تصمیم ضمانت قابل تغییر است", () => {
  assert.doesNotThrow(() => assertWarrantyDecisionCanChange({
    currentWarrantyCovered:false,
    nextWarrantyCovered:true,
    confirmedPaymentCount:0
  }));
});

test("تحویل با مانده مثبت ممنوع و تسویه کامل مجاز است", () => {
  assert.throws(() => assertServiceDeliveryPaid({balance:1n}), {status:409});
  assert.doesNotThrow(() => assertServiceDeliveryPaid({balance:0n}));
});

test("مصرف قطعه فقط هنگام تعمیر مجاز است", () => {
  assert.doesNotThrow(() => assertServicePartConsumptionStatus("IN_REPAIR"));
  for (const status of ["NEW","RECEIVED","DIAGNOSING","WAITING_FOR_PARTS","READY_FOR_DELIVERY","DELIVERED","CANCELLED"]) {
    assert.throws(() => assertServicePartConsumptionStatus(status), {status:409});
  }
});

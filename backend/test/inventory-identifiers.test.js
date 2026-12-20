import test from "node:test";
import assert from "node:assert/strict";
import { prepareSupplierDevices } from "../src/inventory-identifiers.js";

const tracked = {
  quantity: 1,
  serialTrackingEnabled: true
};

test("سریال و IMEI را نرمال می‌کند", () => {
  const result = prepareSupplierDevices({
    ...tracked,
    devices: [{ serialNumber: " ab-12 ", imei1: " 12345 ", imei2: " 67890 " }]
  });
  assert.deepEqual(result.devices[0], {
    serialNumber: "AB-12", imei1: "12345", imei2: "67890"
  });
  assert.equal(result.identifiers.length, 3);
});

test("سریال قدیمی را با قالب جدید سازگار می‌کند", () => {
  const result = prepareSupplierDevices({
    ...tracked, serials: [" old-1 "]
  });
  assert.equal(result.devices[0].serialNumber, "OLD-1");
  assert.equal(result.devices[0].imei1, null);
});

test("دستگاه بدون هیچ شناسه‌ای رد می‌شود", () => {
  assert.throws(() => prepareSupplierDevices({
    ...tracked, devices: [{}]
  }), /حداقل یک شناسه/);
});

test("تکرار شناسه بین فیلدهای یک دستگاه رد می‌شود", () => {
  assert.throws(() => prepareSupplierDevices({
    ...tracked,
    devices: [{ serialNumber: "X", imei1: "x" }]
  }), /شناسه تکراری/);
});

test("تکرار شناسه بین دو دستگاه رد می‌شود", () => {
  assert.throws(() => prepareSupplierDevices({
    quantity: 2,
    serialTrackingEnabled: true,
    devices: [{ serialNumber: "A" }, { imei2: "a" }]
  }), /شناسه تکراری/);
});

test("تکرار شناسه بین ردیف‌های فاکتور رد می‌شود", () => {
  const seen = new Set();
  prepareSupplierDevices({
    ...tracked, seenIdentifiers: seen, serials: ["A"]
  });
  assert.throws(() => prepareSupplierDevices({
    ...tracked, seenIdentifiers: seen, serials: ["a"]
  }), /چند ردیف/);
});

test("تعداد دستگاه باید با تعداد خرید برابر باشد", () => {
  assert.throws(() => prepareSupplierDevices({
    quantity: 2,
    serialTrackingEnabled: true,
    serials: ["A"]
  }), /تعداد دستگاه‌ها/);
});

test("کالای بدون ردیابی نباید شناسه دستگاه داشته باشد", () => {
  assert.throws(() => prepareSupplierDevices({
    quantity: 1,
    serialTrackingEnabled: false,
    serials: ["A"]
  }), /فعال نیست/);
});

test("ثبت تعداد زیاد دستگاه بدون سقف مصنوعی 10 یا 20", () => {
  const devices = Array.from({ length: 500 }, (_, i) => ({
    serialNumber: `SERIAL-${i + 1}`
  }));
  const result = prepareSupplierDevices({
    quantity: 500,
    serialTrackingEnabled: true,
    devices
  });
  assert.equal(result.devices.length, 500);
  assert.equal(result.identifiers.length, 500);
});

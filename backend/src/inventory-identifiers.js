export function prepareSupplierDevices({
  serials = [],
  devices: inputDevices = [],
  quantity,
  serialTrackingEnabled,
  seenIdentifiers = new Set()
}) {
  const fail = (message, status = 400) => {
    throw Object.assign(new Error(message), { status });
  };

  if (serials.length && inputDevices.length) {
    fail("هم‌زمان از سریال قدیمی و فهرست دستگاه‌ها استفاده نکنید.");
  }

  const devices = inputDevices.length
    ? inputDevices.map(d => ({
        serialNumber: d.serialNumber?.trim().toUpperCase() || null,
        imei1: d.imei1?.trim().toUpperCase() || null,
        imei2: d.imei2?.trim().toUpperCase() || null
      }))
    : serials.map(v => ({
        serialNumber: v.trim().toUpperCase(),
        imei1: null,
        imei2: null
      }));

  const identifiers = devices.flatMap(d =>
    [d.serialNumber, d.imei1, d.imei2].filter(Boolean)
  );

  if (devices.some(d => !d.serialNumber && !d.imei1 && !d.imei2)) {
    fail("هر دستگاه باید حداقل یک شناسه داشته باشد.");
  }

  if (new Set(identifiers).size !== identifiers.length) {
    fail("شناسه تکراری بین سریال‌ها و IMEIها وجود دارد.");
  }

  if (identifiers.some(id => seenIdentifiers.has(id))) {
    fail("یک شناسه در چند ردیف همین فاکتور تکرار شده است.");
  }

  if (serialTrackingEnabled && devices.length !== quantity) {
    fail("تعداد دستگاه‌های ثبت‌شده باید با تعداد خرید برابر باشد.");
  }

  if (!serialTrackingEnabled && devices.length) {
    fail("ثبت شناسه دستگاه برای این کالا فعال نیست.");
  }

  for (const id of identifiers) seenIdentifiers.add(id);
  return { devices, identifiers };
}

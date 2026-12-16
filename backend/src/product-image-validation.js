

export function isValidProductImage(file) {
  const b = file?.buffer;
  if (!Buffer.isBuffer(b)) return false;

  if (file.mimetype === "image/jpeg") {
    return b.length >= 3 &&
      b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  }

  if (file.mimetype === "image/png") {
    return b.length >= 8 &&
      b.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      );
  }

  if (file.mimetype === "image/webp") {
    return b.length >= 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP";
  }

  return false;
}

const expectedFormats = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp"
};

export async function inspectProductImage(file) {
  if (!isValidProductImage(file)) return false;

  try {
    const { default: sharp } = await import("sharp");
    const image = sharp(file.buffer, {
      limitInputPixels: 40_000_000,
      failOn: "error",
      animated: false
    });

    const metadata = await image.metadata();

    if (metadata.format !== expectedFormats[file.mimetype]) return false;
    if (!Number.isInteger(metadata.width) || !Number.isInteger(metadata.height)) return false;
    if (metadata.width < 1 || metadata.height < 1) return false;
    if (metadata.width > 8000 || metadata.height > 8000) return false;
    if (metadata.width * metadata.height > 40_000_000) return false;
    if (metadata.pages && metadata.pages > 1) return false;

    await image.stats();
    return true;
  } catch {
    return false;
  }
}

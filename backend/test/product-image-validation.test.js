import test from "node:test";
import assert from "node:assert/strict";
import { isValidProductImage } from "../src/product-image-validation.js";

test("accepts JPEG signature", () => {
  assert.equal(isValidProductImage({
    mimetype: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00])
  }), true);
});

test("accepts PNG signature", () => {
  assert.equal(isValidProductImage({
    mimetype: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  }), true);
});

test("accepts WEBP signature", () => {
  assert.equal(isValidProductImage({
    mimetype: "image/webp",
    buffer: Buffer.from("RIFF0000WEBP")
  }), true);
});

test("rejects fake JPEG content", () => {
  assert.equal(isValidProductImage({
    mimetype: "image/jpeg",
    buffer: Buffer.from("not an image")
  }), false);
});

test("rejects MIME and content mismatch", () => {
  assert.equal(isValidProductImage({
    mimetype: "image/png",
    buffer: Buffer.from([0xff, 0xd8, 0xff])
  }), false);
});

test("rejects unsupported formats and missing buffers", () => {
  assert.equal(isValidProductImage({
    mimetype: "image/gif",
    buffer: Buffer.from("GIF89a")
  }), false);

  assert.equal(isValidProductImage({
    mimetype: "image/jpeg"
  }), false);
});


test("rejects undecodable image data with a valid JPEG signature", async () => {
  const { inspectProductImage } = await import("../src/product-image-validation.js");
  assert.equal(await inspectProductImage({
    mimetype: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, ...Buffer.alloc(64)])
  }), false);
});

test("rejects unsupported image MIME before decoding", async () => {
  const { inspectProductImage } = await import("../src/product-image-validation.js");
  assert.equal(await inspectProductImage({
    mimetype: "image/gif",
    buffer: Buffer.from("GIF89a")
  }), false);
});

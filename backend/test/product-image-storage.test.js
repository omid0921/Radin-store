import test from "node:test";
import assert from "node:assert/strict";
import {
  createSignedStorageRequest,
  getProductImagePublicUrl
} from "../src/product-image-storage.js";

const env = {
  AWS_ENDPOINT_URL_S3: "https://storage.example.test",
  AWS_ACCESS_KEY_ID: "test-access-key",
  AWS_SECRET_ACCESS_KEY: "test-secret-key",
  AWS_REGION: "us-east-2",
  RADIN_PRODUCT_IMAGE_BUCKET: "radin-product-images"
};
const key = "products/123e4567-e89b-12d3-a456-426614174000.webp";

test("signs a deterministic WebP upload for Neon S3 storage", () => {
  const request = createSignedStorageRequest({
    method: "PUT",
    key,
    body: Buffer.from("image-bytes"),
    contentType: "image/webp",
    env,
    now: new Date("2026-12-23T20:00:00.000Z")
  });

  assert.equal(
    request.url,
    "https://storage.example.test/radin-product-images/" + key
  );
  assert.match(request.headers.Authorization, /^AWS4-HMAC-SHA256 Credential=test-access-key\//);
  assert.match(request.headers.Authorization, /SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date/);
  assert.equal(request.headers["cache-control"], "public, max-age=31536000, immutable");
  assert.equal(request.headers["x-amz-date"], "20261223T200000Z");
  assert.equal(request.body.toString(), "image-bytes");
});

test("creates public URLs without exposing storage credentials", () => {
  const url = getProductImagePublicUrl(key, env);
  assert.equal(url, "https://storage.example.test/radin-product-images/" + key);
  assert.equal(url.includes("test-secret-key"), false);
});

test("rejects unsafe object keys and unsupported methods", () => {
  assert.throws(() => createSignedStorageRequest({
    method: "PUT",
    key: "../private/secret.webp",
    body: Buffer.from("x"),
    contentType: "image/webp",
    env
  }));
  assert.throws(() => createSignedStorageRequest({
    method: "GET",
    key,
    env
  }));
});

test("fails closed when storage credentials are missing", () => {
  assert.throws(() => createSignedStorageRequest({
    method: "DELETE",
    key,
    env: { ...env, AWS_SECRET_ACCESS_KEY: "" }
  }));
});

test("recognizes only product images from the configured public bucket", async () => {
  const { getProductImageObjectKeyFromPublicUrl } = await import("../src/product-image-storage.js");
  assert.equal(
    getProductImageObjectKeyFromPublicUrl(
      "https://storage.example.test/radin-product-images/" + key,
      env
    ),
    key
  );
  assert.equal(
    getProductImageObjectKeyFromPublicUrl(
      "https://attacker.example.test/radin-product-images/" + key,
      env
    ),
    null
  );
  assert.equal(
    getProductImageObjectKeyFromPublicUrl(
      "https://storage.example.test/radin-product-images/../private.webp",
      env
    ),
    null
  );
});

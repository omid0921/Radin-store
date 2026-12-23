import { createHash, createHmac } from "node:crypto";

const CACHE_CONTROL = "public, max-age=31536000, immutable";
const OBJECT_KEY_PATTERN = /^products\/[a-f0-9-]{36}\.webp$/i;

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function hmac(key, value, encoding) {
  const result = createHmac("sha256", key).update(value).digest();
  return encoding ? result.toString(encoding) : result;
}

function readStorageConfig(env) {
  const endpointValue = String(env.AWS_ENDPOINT_URL_S3 || "").trim();
  const accessKeyId = String(env.AWS_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(env.AWS_SECRET_ACCESS_KEY || "").trim();
  const region = String(env.AWS_REGION || "").trim();
  const bucket = String(env.RADIN_PRODUCT_IMAGE_BUCKET || "").trim();

  if (!endpointValue || !accessKeyId || !secretAccessKey || !region || !bucket) {
    throw new Error("Product image storage is not configured.");
  }

  const endpoint = new URL(endpointValue);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new Error("Product image storage endpoint is invalid.");
  }
  if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(bucket)) {
    throw new Error("Product image storage bucket is invalid.");
  }

  return { endpoint, accessKeyId, secretAccessKey, region, bucket };
}

function validateObjectKey(key) {
  if (typeof key !== "string" || !OBJECT_KEY_PATTERN.test(key)) {
    throw new Error("Product image object key is invalid.");
  }
}

export function createSignedStorageRequest({
  method,
  key,
  body = Buffer.alloc(0),
  contentType,
  env = process.env,
  now = new Date()
}) {
  if (method !== "PUT" && method !== "DELETE") {
    throw new Error("Unsupported product image storage method.");
  }
  validateObjectKey(key);
  if (!Buffer.isBuffer(body)) {
    throw new Error("Product image body must be a Buffer.");
  }
  if (method === "PUT" && !["image/webp"].includes(contentType)) {
    throw new Error("Product images must be stored as WebP.");
  }

  const config = readStorageConfig(env);
  const basePath = config.endpoint.pathname.replace(/\/+$/, "");
  const objectPath = key.split("/").map(encodeURIComponent).join("/");
  const url = new URL(
    basePath + "/" + encodeURIComponent(config.bucket) + "/" + objectPath,
    config.endpoint.origin
  );
  const payloadHash = sha256(body);
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);

  const canonicalHeadersObject = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate
  };
  if (contentType) canonicalHeadersObject["content-type"] = contentType;
  if (method === "PUT") canonicalHeadersObject["cache-control"] = CACHE_CONTROL;

  const headerNames = Object.keys(canonicalHeadersObject).sort();
  const canonicalHeaders = headerNames
    .map(name => name + ":" + String(canonicalHeadersObject[name]).trim().replace(/\s+/g, " ") + "\n")
    .join("");
  const signedHeaders = headerNames.join(";");
  const canonicalRequest = [
    method,
    url.pathname,
    url.search.slice(1),
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join("\n");

  const scope = dateStamp + "/" + config.region + "/s3/aws4_request";
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256(canonicalRequest)
  ].join("\n");

  const dateKey = hmac("AWS4" + config.secretAccessKey, dateStamp);
  const regionKey = hmac(dateKey, config.region);
  const serviceKey = hmac(regionKey, "s3");
  const signingKey = hmac(serviceKey, "aws4_request");
  const signature = hmac(signingKey, stringToSign, "hex");

  const headers = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization:
      "AWS4-HMAC-SHA256 Credential=" + config.accessKeyId + "/" + scope +
      ", SignedHeaders=" + signedHeaders + ", Signature=" + signature
  };
  if (contentType) headers["content-type"] = contentType;
  if (method === "PUT") headers["cache-control"] = CACHE_CONTROL;

  return { url: url.toString(), headers, body };
}

export async function uploadProductImageObject({ key, body, contentType, env = process.env }) {
  const request = createSignedStorageRequest({ method: "PUT", key, body, contentType, env });
  const response = await fetch(request.url, {
    method: "PUT",
    headers: request.headers,
    body: request.body,
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    throw Object.assign(new Error("Product image storage rejected the upload."), {
      status: response.status
    });
  }
}

export async function deleteProductImageObject(key, env = process.env) {
  const request = createSignedStorageRequest({
    method: "DELETE",
    key,
    body: Buffer.alloc(0),
    env
  });
  const response = await fetch(request.url, {
    method: "DELETE",
    headers: request.headers,
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok && response.status !== 404) {
    throw Object.assign(new Error("Product image cleanup failed."), {
      status: response.status
    });
  }
}

export function getProductImagePublicUrl(key, env = process.env) {
  validateObjectKey(key);
  const { endpoint, bucket } = readStorageConfig(env);
  const basePath = endpoint.pathname.replace(/\/+$/, "");
  const objectPath = key.split("/").map(encodeURIComponent).join("/");
  return new URL(
    basePath + "/" + encodeURIComponent(bucket) + "/" + objectPath,
    endpoint.origin
  ).toString();
}

export function getProductImageObjectKeyFromPublicUrl(value, env = process.env) {
  let config;
  let url;
  try {
    config = readStorageConfig(env);
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.origin !== config.endpoint.origin || url.search || url.hash) return null;
  const basePath = config.endpoint.pathname.endsWith("/")
    ? config.endpoint.pathname.slice(0, -1)
    : config.endpoint.pathname;
  const prefix = basePath + "/" + encodeURIComponent(config.bucket) + "/";
  if (!url.pathname.startsWith(prefix)) return null;

  let key;
  try {
    key = url.pathname.slice(prefix.length)
      .split("/")
      .map(segment => decodeURIComponent(segment))
      .join("/");
    validateObjectKey(key);
  } catch {
    return null;
  }
  return key;
}

export async function optimizeProductImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("Product image is empty.");
  }
  const { default: sharp } = await import("sharp");
  return sharp(buffer, {
    limitInputPixels: 40_000_000,
    failOn: "error",
    animated: false
  })
    .rotate()
    .resize({
      width: 1800,
      height: 1800,
      fit: "inside",
      withoutEnlargement: true
    })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();
}

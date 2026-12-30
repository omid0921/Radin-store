// In-memory rate limiting for single-instance deployments.
// Multi-instance production deployments must use a shared store.
export function createRateLimitMiddleware({ getKey, now = Date.now } = {}) {
  if (typeof getKey !== "function") throw new TypeError("getKey must be a function");

  return function rateLimit({ windowMs, max, message }) {
    if (!Number.isFinite(windowMs) || windowMs <= 0) throw new TypeError("windowMs must be positive");
    if (!Number.isInteger(max) || max < 1) throw new TypeError("max must be a positive integer");
    const buckets = new Map();
    let nextCleanupAt = 0;

    return (req, res, next) => {
      const currentTime = now();
      const rawKey = getKey(req);
      const key = typeof rawKey === "string" && rawKey ? rawKey : "unknown";

      if (currentTime >= nextCleanupAt) {
        for (const [bucketKey, bucket] of buckets) {
          if (bucket.resetAt <= currentTime) buckets.delete(bucketKey);
        }
        nextCleanupAt = currentTime + 60 * 1000;
      }

      let entry = buckets.get(key);
      if (!entry || entry.resetAt <= currentTime) {
        entry = { count: 0, resetAt: currentTime + windowMs };
        buckets.set(key, entry);
      }
      entry.count += 1;
      res.setHeader("RateLimit-Limit", String(max));
      res.setHeader("RateLimit-Remaining", String(Math.max(0, max - entry.count)));
      res.setHeader("RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));
      if (entry.count > max) return res.status(429).json({ message });
      next();
    };
  };
}

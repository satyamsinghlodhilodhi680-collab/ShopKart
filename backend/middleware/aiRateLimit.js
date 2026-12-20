const buckets = new Map();

function aiRateLimit(req, res, next) {
  const windowMs = 10 * 60 * 1000;
  const limit = 30;
  const key =
    req.userId ||
    req.ip ||
    req.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();

  for (const [bucketKey, bucket] of buckets.entries()) {
    if (now >= bucket.resetAt) buckets.delete(bucketKey);
  }

  let bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  if (bucket.count >= limit) {
    res.set("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({
      success: false,
      message: "Too many assistant requests. Please wait and try again.",
    });
  }

  bucket.count += 1;
  return next();
}

module.exports = aiRateLimit;

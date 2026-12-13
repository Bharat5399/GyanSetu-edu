const clients = new Map()

module.exports = function rateLimit({ windowMs, max, message }) {
  return (req, res, next) => {
    const now = Date.now()
    const client = req.ip || req.socket?.remoteAddress || "unknown"
    const key = `${req.baseUrl || ""}${req.path || ""}:${client}`
    let bucket = clients.get(key)

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs }
      clients.set(key, bucket)
    }

    bucket.count += 1
    const remaining = Math.max(0, max - bucket.count)
    res.set("RateLimit-Limit", String(max))
    res.set("RateLimit-Remaining", String(remaining))
    res.set("RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)))

    if (bucket.count > max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
      res.set("Retry-After", String(retryAfter))
      return res.status(429).json({
        success: false,
        message: message || "Too many requests. Please try again later.",
      })
    }

    // Prune expired buckets periodically and cap memory use if clients churn.
    if (clients.size > 5000) {
      for (const [client, entry] of clients) {
        if (entry.resetAt <= now || clients.size > 5000) clients.delete(client)
      }
    }

    return next()
  }
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function validatePlayerName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  const length = Array.from(name).length;
  if (length < 1 || length > 20 || /[\u0000-\u001f\u007f]/u.test(name)) return null;
  return name;
}

export function validateScore(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 0;
}

// Per-isolate protection only: serverless instances do not share this state.
// Use a shared store for an authoritative, deployment-wide quota.
export function createFixedWindowRateLimiter({
  limit,
  windowMs,
  now = Date.now,
  maxKeys = 10_000,
}: {
  limit: number;
  windowMs: number;
  now?: () => number;
  maxKeys?: number;
}) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return function consume(key: string) {
    const currentTime = now();
    let bucket = buckets.get(key);

    if (!bucket || currentTime >= bucket.resetAt) {
      bucket = { count: 0, resetAt: currentTime + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (buckets.size > maxKeys) {
      for (const [storedKey, storedBucket] of buckets) {
        if (currentTime >= storedBucket.resetAt) buckets.delete(storedKey);
      }
      if (buckets.size > maxKeys) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) buckets.delete(oldestKey);
      }
    }

    return {
      allowed: bucket.count <= limit,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - currentTime) / 1000)),
      remaining: Math.max(0, limit - bucket.count),
    };
  };
}

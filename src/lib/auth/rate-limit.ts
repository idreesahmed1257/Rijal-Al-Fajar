interface RateLimitBucket {
  attempts: number[];
}

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

const buckets = new Map<string, RateLimitBucket>();

function pruneBucket(bucket: RateLimitBucket, now: number): void {
  const cutoff = now - WINDOW_MS;
  bucket.attempts = bucket.attempts.filter((timestamp) => timestamp > cutoff);
}

export function checkLoginRateLimit(
  key: string,
  now: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const bucket = buckets.get(key);
  if (!bucket) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  pruneBucket(bucket, now);
  if (bucket.attempts.length === 0) {
    buckets.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.attempts.length >= MAX_ATTEMPTS) {
    const oldest = bucket.attempts[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginAttempt(
  key: string,
  now: number = Date.now()
): void {
  const bucket = buckets.get(key) ?? { attempts: [] };
  pruneBucket(bucket, now);
  bucket.attempts.push(now);
  buckets.set(key, bucket);
}

export function clearLoginRateLimit(key: string): void {
  buckets.delete(key);
}

export function resetAllRateLimits(): void {
  buckets.clear();
}

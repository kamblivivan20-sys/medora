// In-memory token bucket & sliding window rate limiter
interface RateLimitRecord {
  count: number;
  resetAt: number;
  blockedUntil?: number;
}

const store = new Map<string, RateLimitRecord>();

// Clean up stale entries every 5 minutes
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of store.entries()) {
      if (now > record.resetAt && (!record.blockedUntil || now > record.blockedUntil)) {
        store.delete(key);
      }
    }
  }, 5 * 60 * 1000).unref?.();
}

export interface RateLimitOptions {
  maxAttempts: number; // Maximum allowed attempts
  windowMs: number;    // Window duration in ms
  blockDurationMs?: number; // How long to block after exceeding maxAttempts
}

/**
 * Check if an action is allowed for an identifier (e.g. IP + action name or username).
 */
export function checkRateLimit(
  key: string,
  options: RateLimitOptions = { maxAttempts: 5, windowMs: 5 * 60 * 1000, blockDurationMs: 10 * 60 * 1000 }
): { allowed: boolean; remaining: number; retryAfterSeconds?: number } {
  const now = Date.now();
  const record = store.get(key);

  if (!record) {
    store.set(key, { count: 1, resetAt: now + options.windowMs });
    return { allowed: true, remaining: options.maxAttempts - 1 };
  }

  // Check if actively blocked
  if (record.blockedUntil && now < record.blockedUntil) {
    const retryAfterSeconds = Math.ceil((record.blockedUntil - now) / 1000);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  // Window expired, reset counter
  if (now > record.resetAt) {
    record.count = 1;
    record.resetAt = now + options.windowMs;
    record.blockedUntil = undefined;
    return { allowed: true, remaining: options.maxAttempts - 1 };
  }

  // Increment attempts
  record.count += 1;

  if (record.count > options.maxAttempts) {
    // Exceeded maximum attempts, trigger cooldown
    const blockDuration = options.blockDurationMs || options.windowMs * 2;
    record.blockedUntil = now + blockDuration;
    const retryAfterSeconds = Math.ceil(blockDuration / 1000);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  return { allowed: true, remaining: options.maxAttempts - record.count };
}

/**
 * Reset rate limit counter on successful authentication
 */
export function resetRateLimit(key: string): void {
  store.delete(key);
}

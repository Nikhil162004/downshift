/**
 * In-memory fixed-window rate limiter.
 *
 * Good enough for a free lead-gen tool on one serverless region; on multi-region
 * deploys swap the Map for Upstash Redis (see ARCHITECTURE.md "10k reports/day").
 * Deliberately tiny, zero deps, and easy to unit test.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class FixedWindowLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();
  private readonly windowMs: number;
  private readonly limit: number;

  constructor(limit: number, windowMs: number) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, remaining: this.limit - 1, retryAfterSeconds: 0 };
    }
    entry.count += 1;
    if (entry.count > this.limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
      };
    }
    return { allowed: true, remaining: this.limit - entry.count, retryAfterSeconds: 0 };
  }

  /** Periodic cleanup so the Map doesn't grow without bound in a long-lived process. */
  prune(now = Date.now()): void {
    for (const [key, entry] of this.hits) {
      if (entry.resetAt <= now) this.hits.delete(key);
    }
  }
}

/** Best-effort client IP from proxy headers (Vercel/Netlify/Cloudflare all set x-forwarded-for). */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip") ?? "unknown";
}

// Route-level limiters (per IP).
export const intakeLimiter = new FixedWindowLimiter(10, 60 * 60 * 1000); // 10 LLM calls / hour / IP
export const leadLimiter = new FixedWindowLimiter(5, 60 * 60 * 1000); // 5 lead submissions / hour / IP
export const reportCreateLimiter = new FixedWindowLimiter(30, 60 * 60 * 1000); // 30 saves / hour / IP

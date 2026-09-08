import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

/**
 * Rate limiting + a global daily token budget for the public suggestion API.
 *
 * Route handlers run as stateless functions in production, so counters must live
 * in an external store. When Upstash credentials are absent (local dev) we fall
 * back to an in-process limiter that is good enough for a single instance.
 */

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

const BURST_LIMIT = 20; // requests
const BURST_WINDOW_S = 60; // per minute
const DAILY_LIMIT = 200; // requests per device per day
const DAILY_WINDOW_S = 60 * 60 * 24;

const DAILY_TOKEN_BUDGET = Number(process.env.DAILY_TOKEN_BUDGET ?? 0);

const hasUpstash = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
);

const redis = hasUpstash ? Redis.fromEnv() : null;

const burstLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(BURST_LIMIT, `${BURST_WINDOW_S} s`),
      prefix: 'myedit:burst',
    })
  : null;

const dailyLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(DAILY_LIMIT, `${DAILY_WINDOW_S} s`),
      prefix: 'myedit:daily',
    })
  : null;

// --- In-memory fallback -----------------------------------------------------

type Bucket = { count: number; resetAt: number };
const memoryBuckets = new Map<string, Bucket>();

function memoryConsume(key: string, limit: number, windowS: number): RateLimitResult {
  const now = Date.now();
  const bucket = memoryBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowS * 1000 });
    return { ok: true, limit, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  bucket.count += 1;
  const remaining = Math.max(0, limit - bucket.count);
  const ok = bucket.count <= limit;
  return {
    ok,
    limit,
    remaining,
    retryAfterSeconds: ok ? 0 : Math.ceil((bucket.resetAt - now) / 1000),
  };
}

// --- Public API -----------------------------------------------------------

export async function checkRateLimit(deviceId: string, ip: string): Promise<RateLimitResult> {
  const id = deviceId || `ip:${ip}`;

  if (burstLimiter && dailyLimiter) {
    const [burst, daily] = await Promise.all([
      burstLimiter.limit(id),
      dailyLimiter.limit(`${id}`),
    ]);

    if (!burst.success) {
      return {
        ok: false,
        limit: BURST_LIMIT,
        remaining: 0,
        retryAfterSeconds: Math.ceil((burst.reset - Date.now()) / 1000),
      };
    }
    if (!daily.success) {
      return {
        ok: false,
        limit: DAILY_LIMIT,
        remaining: 0,
        retryAfterSeconds: Math.ceil((daily.reset - Date.now()) / 1000),
      };
    }
    return {
      ok: true,
      limit: BURST_LIMIT,
      remaining: burst.remaining,
      retryAfterSeconds: 0,
    };
  }

  const burst = memoryConsume(`burst:${id}`, BURST_LIMIT, BURST_WINDOW_S);
  if (!burst.ok) return burst;
  return memoryConsume(`daily:${id}`, DAILY_LIMIT, DAILY_WINDOW_S);
}

function todayKey(): string {
  return `myedit:tokens:${new Date().toISOString().slice(0, 10)}`;
}

let memoryTokenDay = '';
let memoryTokenCount = 0;

export async function isDailyBudgetExhausted(): Promise<boolean> {
  if (DAILY_TOKEN_BUDGET <= 0) return false;

  if (redis) {
    const used = Number((await redis.get<number>(todayKey())) ?? 0);
    return used >= DAILY_TOKEN_BUDGET;
  }

  const day = new Date().toISOString().slice(0, 10);
  if (day !== memoryTokenDay) {
    memoryTokenDay = day;
    memoryTokenCount = 0;
  }
  return memoryTokenCount >= DAILY_TOKEN_BUDGET;
}

export async function recordTokenUsage(tokens: number): Promise<void> {
  if (DAILY_TOKEN_BUDGET <= 0 || tokens <= 0) return;

  if (redis) {
    const key = todayKey();
    const total = await redis.incrby(key, tokens);
    if (total === tokens) {
      await redis.expire(key, DAILY_WINDOW_S * 2);
    }
    return;
  }

  const day = new Date().toISOString().slice(0, 10);
  if (day !== memoryTokenDay) {
    memoryTokenDay = day;
    memoryTokenCount = 0;
  }
  memoryTokenCount += tokens;
}

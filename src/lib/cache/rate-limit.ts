import Redis from "ioredis";
import { errors } from "@/lib/validation/errors";

type Bucket = { count: number; resetAt: number };
const MAX_MEMORY_BUCKETS = 50_000;
const globalForCache = globalThis as unknown as {
  rateLimitRedis?: Redis;
  rateLimitMemory?: Map<string, Bucket>;
};

function redis() {
  if (!process.env.REDIS_URL) return null;
  if (!globalForCache.rateLimitRedis) {
    globalForCache.rateLimitRedis = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    globalForCache.rateLimitRedis.on("error", (error) => {
      console.error("Rate-limit Redis connection error", error.message);
    });
  }
  return globalForCache.rateLimitRedis;
}

function memory() {
  globalForCache.rateLimitMemory ??= new Map<string, Bucket>();
  return globalForCache.rateLimitMemory;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/** Fixed-window rate limiter. Redis-backed in deployed environments, memory-backed locally. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const now = Date.now();
  const resetAt = now + windowSeconds * 1000;
  const client = redis();
  const isProduction =
    process.env.APP_ENV === "production" ||
    (process.env.APP_ENV !== "test" && process.env.NODE_ENV === "production");

  if (!client && isProduction) {
    throw new Error("REDIS_URL must be configured for production rate limiting");
  }

  if (client) {
    try {
      const redisKey = `rl:${key}`;
      const results = await client
        .multi()
        .incr(redisKey)
        .expire(redisKey, windowSeconds, "NX")
        .ttl(redisKey)
        .exec();
      if (!results || results.some(([error]) => error)) throw new Error("Redis rate-limit transaction failed");
      const count = Number(results[0]?.[1]);
      const ttl = Number(results[2]?.[1]);
      if (!Number.isFinite(count) || !Number.isFinite(ttl)) {
        throw new Error("Redis returned an invalid rate-limit counter");
      }
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        resetAt: now + Math.max(ttl, 0) * 1000,
      };
    } catch (error) {
      if (isProduction) {
        throw new Error("Rate limiting is unavailable", { cause: error });
      }
    }
  }

  const buckets = memory();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (!bucket && buckets.size >= MAX_MEMORY_BUCKETS) {
      for (const [bucketKey, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(bucketKey);
      }
      if (buckets.size >= MAX_MEMORY_BUCKETS) {
        return { allowed: false, remaining: 0, resetAt };
      }
    }
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt };
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
  };
}

export async function clientKey(request: Request, userId?: string) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return userId ? `user:${userId}` : `ip:${forwarded ?? "unknown"}`;
}

export async function enforceRateLimit(
  request: Request,
  scope: string,
  userId: string,
  limit = 120,
  windowSeconds = 60,
) {
  const result = await rateLimit(`${scope}:${await clientKey(request, userId)}`, limit, windowSeconds);
  if (!result.allowed) throw errors.rateLimited();
}

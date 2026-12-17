import { afterEach, describe, expect, it, vi } from "vitest";
import { rateLimit } from "@/lib/cache/rate-limit";

describe("rate limiter availability", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("fails closed in production when Redis is not configured", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("REDIS_URL", "");
    await expect(rateLimit(`production-test-${Date.now()}`, 5, 60)).rejects.toThrow(
      "REDIS_URL must be configured for production rate limiting",
    );
  });

  it("uses a bounded in-memory fixed window outside production", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("REDIS_URL", "");
    const key = `unit-test-${Date.now()}`;
    await expect(rateLimit(key, 1, 60)).resolves.toMatchObject({ allowed: true, remaining: 0 });
    await expect(rateLimit(key, 1, 60)).resolves.toMatchObject({ allowed: false, remaining: 0 });
  });
});

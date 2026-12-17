/**
 * E2E servers share the local Redis instance with development, but use a
 * dedicated logical database so rate-limit counters can be cleared before each
 * run without touching development buckets or session data.
 */
const TEST_REDIS_DATABASE = "15";

export function getTestRedisUrl() {
  const raw = process.env.REDIS_URL;
  if (!raw) return raw;
  const url = new URL(raw);
  url.pathname = `/${TEST_REDIS_DATABASE}`;
  return url.toString();
}

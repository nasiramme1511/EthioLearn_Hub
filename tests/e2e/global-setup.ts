import "dotenv/config";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { chromium } from "@playwright/test";
import Redis from "ioredis";
import { getTestRedisUrl } from "./helpers/test-redis";

const BASE_URL = "http://127.0.0.1:3100";
const STUDENT_STATE_PATH = "test-results/.auth/student.json";
const ADMIN_STATE_PATH = "test-results/.auth/admin.json";

/**
 * Signs in once through the real login form and saves the browser storage
 * state for authenticated E2E tests. This avoids repeatedly consuming the
 * credential login rate limit across parallel tests.
 */
async function saveAuthState(email: string, statePath: string) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL: BASE_URL });
    const page = await context.newPage();
    let signedIn = false;
    for (let attempt = 0; attempt < 2 && !signedIn; attempt += 1) {
      await page.goto("/login");
      await page.getByLabel("Email").fill(email);
      await page
        .getByLabel("Password", { exact: true })
        .fill(process.env.SEED_DEV_PASSWORD ?? "DevPass123!");
      await page.getByRole("button", { name: "Sign in" }).click();
      try {
        await page.waitForURL(/\/dashboard$/, { timeout: 8_000 });
        signedIn = true;
      } catch (error) {
        // A freshly started production server may fail the first Redis-backed
        // rate-limit check while the connection is still opening. Retry once.
        if (attempt === 1) throw error;
        await page.waitForTimeout(750);
      }
    }

    await mkdir(dirname(statePath), { recursive: true });
    await context.storageState({ path: statePath });
    await context.close();
  } finally {
    await browser.close();
  }
}

export default async function globalSetup() {
  const redisUrl = getTestRedisUrl();
  if (redisUrl) {
    const redis = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    try {
      await redis.connect();
      // Only clears the isolated E2E database used for rate-limit buckets.
      await redis.flushdb();
    } finally {
      redis.disconnect();
    }
  }

  await saveAuthState("student@ethiolearn.local", STUDENT_STATE_PATH);
  await saveAuthState("admin@ethiolearn.local", ADMIN_STATE_PATH);
}

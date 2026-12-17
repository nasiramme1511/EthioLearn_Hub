import { describe, expect, it } from "vitest";
import {
  canConsume,
  FEATURE_KEYS,
  isSubscriptionActive,
  remainingUsage,
  resolveFeature,
  usagePeriodKey,
} from "@/modules/subscriptions/domain/entitlements";

describe("entitlements domain", () => {
  it("validates subscription active windows", () => {
    const now = new Date("2026-12-15T12:00:00Z");

    expect(isSubscriptionActive(null, now)).toBe(false);
    expect(
      isSubscriptionActive(
        { status: "ACTIVE", startsAt: new Date("2026-12-01T00:00:00Z"), endsAt: new Date("2027-01-01T00:00:00Z") },
        now,
      ),
    ).toBe(true);
    expect(
      isSubscriptionActive(
        { status: "TRIALING", startsAt: new Date("2026-12-01T00:00:00Z"), endsAt: null },
        now,
      ),
    ).toBe(true);
    expect(
      isSubscriptionActive(
        { status: "ACTIVE", startsAt: new Date("2026-12-01T00:00:00Z"), endsAt: new Date("2026-12-15T12:00:00Z") },
        now,
      ),
    ).toBe(false);
    expect(
      isSubscriptionActive(
        { status: "CANCELED", startsAt: new Date("2026-12-01T00:00:00Z"), endsAt: new Date("2027-01-01T00:00:00Z") },
        now,
      ),
    ).toBe(false);
  });

  it("resolves features and enforces limits", () => {
    const features = [
      { featureKey: FEATURE_KEYS.practicePerDay, limitValue: 20, period: "DAILY" as const, isEnabled: true },
      { featureKey: FEATURE_KEYS.fullArchive, limitValue: 0, period: null, isEnabled: true },
    ];

    const practice = resolveFeature(features, FEATURE_KEYS.practicePerDay);
    expect(practice.enabled).toBe(true);
    expect(canConsume(practice, 19)).toBe(true);
    expect(canConsume(practice, 20)).toBe(false);
    expect(remainingUsage(practice, 15)).toBe(5);
    expect(remainingUsage(practice, 25)).toBe(0);

    const archive = resolveFeature(features, FEATURE_KEYS.fullArchive);
    expect(archive.enabled).toBe(false);
    expect(canConsume(archive, 0)).toBe(false);
  });

  it("formats UTC period keys", () => {
    const date = new Date("2026-12-15T23:45:00Z");
    expect(usagePeriodKey("DAILY", date)).toBe("2026-12-15");
    expect(usagePeriodKey("MONTHLY", date)).toBe("2026-12");
  });
});

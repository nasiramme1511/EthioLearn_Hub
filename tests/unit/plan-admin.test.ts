import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/lib/auth/context";
import { updatePlanSchema } from "@/modules/subscriptions/schemas/plan-admin-schemas";

const mocks = vi.hoisted(() => ({
  listManagedPlans: vi.fn(),
  findPlan: vi.fn(),
  updatePlan: vi.fn(),
}));

vi.mock("@/modules/subscriptions/repositories/plan-admin-repository", () => mocks);

import { listManagedPlans, updateManagedPlan } from "@/modules/subscriptions/services/plan-admin-service";

function context(overrides: Partial<AuthContext> = {}): AuthContext {
  return {
    userId: "admin-id",
    email: "admin@example.test",
    name: "Admin",
    roles: ["ADMIN"],
    permissions: new Set(["settings:write"]),
    universityScope: null,
    departmentScope: null,
    isGlobal: true,
    sessionInvalidatedAt: null,
    ...overrides,
  };
}

describe("subscription plan administration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findPlan.mockResolvedValue({
      id: "plan-id",
      key: "PREMIUM",
      isDefault: false,
      isActive: true,
      priceMinor: 99900,
    });
  });

  it("restricts plan listing and updates to global settings administrators", async () => {
    const universityAdmin = context({ isGlobal: false });
    await expect(listManagedPlans(universityAdmin)).rejects.toMatchObject({ status: 403 });
    await expect(updateManagedPlan(universityAdmin, "plan-id", {
      name: "Premium",
      description: null,
      priceMinor: 99900,
      currency: "ETB",
      billingPeriod: "MONTHLY",
      isActive: true,
      features: [],
    })).rejects.toMatchObject({ status: 403 });
    expect(mocks.findPlan).not.toHaveBeenCalled();
  });

  it("keeps the default plan active and free", async () => {
    mocks.findPlan.mockResolvedValue({
      id: "free-id",
      key: "FREE",
      isDefault: true,
      isActive: true,
      priceMinor: 0,
    });

    await expect(updateManagedPlan(context(), "free-id", {
      name: "Free",
      description: null,
      priceMinor: 100,
      currency: "ETB",
      billingPeriod: "MONTHLY",
      isActive: true,
      features: [],
    })).rejects.toMatchObject({ status: 400 });
    expect(mocks.updatePlan).not.toHaveBeenCalled();
  });

  it("audits persisted plan configuration through its repository transaction", async () => {
    const input = {
      name: "Premium",
      description: "Updated benefits",
      priceMinor: 120000,
      currency: "ETB",
      billingPeriod: "YEARLY" as const,
      isActive: true,
      features: [{
        featureKey: "ai.messagesPerDay",
        limitValue: 40,
        period: "DAILY" as const,
        isEnabled: true,
        description: "AI study assistant",
      }],
    };
    mocks.updatePlan.mockResolvedValue({ id: "plan-id", ...input });

    await expect(updateManagedPlan(context(), "plan-id", input))
      .resolves.toMatchObject({ priceMinor: 120000, billingPeriod: "YEARLY" });
    expect(mocks.updatePlan).toHaveBeenCalledWith("admin-id", "plan-id", input);
  });

  it("requires usage periods for metered practice and AI features", () => {
    const parsed = updatePlanSchema.safeParse({
      name: "Premium",
      description: null,
      priceMinor: 99900,
      currency: "ETB",
      billingPeriod: "MONTHLY",
      isActive: true,
      features: [{
        featureKey: "ai.messagesPerDay",
        limitValue: 30,
        period: null,
        isEnabled: true,
        description: "AI usage",
      }],
    });
    expect(parsed.success).toBe(false);
  });
});

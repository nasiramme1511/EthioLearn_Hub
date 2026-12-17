import { describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { getSubscriptionEndDate, amountInMajorUnits, amountInMinorUnits } from "@/modules/subscriptions/domain/billing";
import { ChapaProvider } from "@/lib/payments/chapa-provider";

describe("subscription billing rules", () => {
  it("calculates monthly and yearly expiry dates without month rollover", () => {
    expect(getSubscriptionEndDate(new Date("2024-01-31T12:00:00Z"), "MONTHLY"))
      .toEqual(new Date("2024-02-29T12:00:00Z"));
    expect(getSubscriptionEndDate(new Date("2025-01-31T12:00:00Z"), "MONTHLY"))
      .toEqual(new Date("2025-02-28T12:00:00Z"));
    expect(getSubscriptionEndDate(new Date("2024-02-29T12:00:00Z"), "YEARLY"))
      .toEqual(new Date("2025-02-28T12:00:00Z"));
    expect(getSubscriptionEndDate(new Date("2024-01-01T00:00:00Z"), "LIFETIME")).toBeNull();
  });

  it("converts integer minor units with the configured currency precision", () => {
    expect(amountInMajorUnits(99900, "ETB")).toBe("999.00");
    expect(amountInMinorUnits(999, "ETB")).toBe(99900);
    expect(amountInMajorUnits(125, "JPY")).toBe("125");
    expect(amountInMinorUnits(125, "JPY")).toBe(125);
  });
});

describe("Chapa webhook signature verification", () => {
  it("accepts only the expected HMAC signature", () => {
    const secret = "local-test-secret";
    const provider = new ChapaProvider({ secretKey: "local-test-key", webhookSecret: secret, mode: "test" });
    const body = JSON.stringify({ tx_ref: "el_local_reference", status: "success" });
    const signature = createHmac("sha256", secret).update(body).digest("hex");
    const secretHash = createHmac("sha256", secret).update(secret).digest("hex");

    expect(provider.verifyWebhookSignature(body, signature)).toBe(true);
    expect(provider.verifyWebhookSignature(`{ "tx_ref": "el_local_reference", "status": "success" }`, signature)).toBe(true);
    expect(provider.verifyWebhookSignature(body, secretHash)).toBe(true);
    expect(provider.verifyWebhookSignature(body, "invalid")).toBe(false);
    expect(provider.verifyWebhookSignature(body, "")).toBe(false);
  });

  it("converts a provider verification response to minor units", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "success",
        data: { tx_ref: "el_test", status: "success", amount: "12.50", currency: "ETB", reference: "provider-ref" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const provider = new ChapaProvider({ secretKey: "local-test-key", webhookSecret: "secret", mode: "test" });

    await expect(provider.verify("el_test")).resolves.toEqual({
      reference: "el_test",
      status: "SUCCESS",
      amountMinor: 1250,
      currency: "ETB",
      transactionReference: "provider-ref",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

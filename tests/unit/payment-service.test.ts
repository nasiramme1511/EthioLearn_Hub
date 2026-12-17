import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findActivePlan: vi.fn(),
  findCurrentSubscription: vi.fn(),
  findPendingPayment: vi.fn(),
  createPayment: vi.fn(),
  setCheckoutUrl: vi.fn(),
  markInitializationFailed: vi.fn(),
  findOwnedPayment: vi.fn(),
  findPaymentByReference: vi.fn(),
  markPaymentFailed: vi.fn(),
  activateVerifiedPayment: vi.fn(),
  cancelAtPeriodEnd: vi.fn(),
  isUniqueConstraintError: vi.fn(),
  listUserBilling: vi.fn(),
}));

vi.mock("@/modules/subscriptions/repositories/billing-repository", () => mocks);

import {
  initiatePlanCheckout,
  processPaymentWebhook,
  verifyPaymentForUser,
} from "@/modules/subscriptions/services/billing-service";
import type { PaymentProvider } from "@/lib/payments/types";

const paymentRecord = {
  id: "payment-id",
  userId: "user-id",
  planId: "plan-id",
  provider: "CHAPA",
  providerReference: "el_test_ref",
  amountMinor: 99900,
  currency: "ETB",
  status: "PENDING",
  plan: { id: "plan-id", billingPeriod: "MONTHLY" },
  subscription: null,
};

function makeProvider(
  status: "SUCCESS" | "FAILED" | "PENDING" = "SUCCESS",
  amountMinor = 99900,
): PaymentProvider {
  return {
    id: "CHAPA",
    initialize: vi.fn().mockResolvedValue({ checkoutUrl: "https://checkout.example.test/session" }),
    verify: vi.fn().mockResolvedValue({
      reference: "el_test_ref",
      status,
      amountMinor,
      currency: "ETB",
      transactionReference: "chapa-transaction",
    }),
    verifyWebhookSignature: vi.fn().mockReturnValue(true),
    parseWebhook: vi.fn().mockReturnValue({
      eventId: "event-id",
      reference: "el_test_ref",
      status: "SUCCESS",
    }),
  };
}

describe("subscription payment service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findActivePlan.mockResolvedValue({
      id: "plan-id",
      isDefault: false,
      priceMinor: 99900,
      currency: "ETB",
      billingPeriod: "MONTHLY",
    });
    mocks.findCurrentSubscription.mockResolvedValue(null);
    mocks.findPendingPayment.mockResolvedValue(null);
    mocks.createPayment.mockResolvedValue(paymentRecord);
    mocks.setCheckoutUrl.mockResolvedValue({});
    mocks.markInitializationFailed.mockResolvedValue(undefined);
    mocks.findOwnedPayment.mockResolvedValue(paymentRecord);
    mocks.findPaymentByReference.mockResolvedValue(paymentRecord);
    mocks.markPaymentFailed.mockResolvedValue({});
    mocks.activateVerifiedPayment.mockResolvedValue({});
    mocks.isUniqueConstraintError.mockReturnValue(false);
  });

  it("initializes checkout with the active database plan price, not a client amount", async () => {
    const provider = makeProvider();
    const result = await initiatePlanCheckout({
      userId: "user-id",
      email: "student@example.test",
      name: "Student User",
    }, "plan-id", provider);

    expect(result.checkoutUrl).toBe("https://checkout.example.test/session");
    expect(mocks.createPayment).toHaveBeenCalledWith(expect.objectContaining({
      planId: "plan-id",
      userId: "user-id",
      amountMinor: 99900,
      currency: "ETB",
    }));
    expect(provider.initialize).toHaveBeenCalledWith(expect.objectContaining({
      amountMinor: 99900,
      currency: "ETB",
    }));
  });

  it("does not activate a payment until provider verification matches the recorded amount", async () => {
    const provider = makeProvider("SUCCESS", 100);
    await expect(verifyPaymentForUser("user-id", "el_test_ref", provider))
      .rejects.toMatchObject({ status: 409 });

    expect(provider.verify).toHaveBeenCalledWith("el_test_ref");
    expect(mocks.markPaymentFailed).toHaveBeenCalledOnce();
    expect(mocks.activateVerifiedPayment).not.toHaveBeenCalled();
  });

  it("activates only a provider-verified payment with matching reference, amount, and currency", async () => {
    const provider = makeProvider();
    await expect(verifyPaymentForUser("user-id", "el_test_ref", provider))
      .resolves.toEqual({ status: "VERIFIED" });

    expect(mocks.activateVerifiedPayment).toHaveBeenCalledWith(expect.objectContaining({
      paymentId: "payment-id",
      signatureValid: false,
      transactionReference: "chapa-transaction",
      startsAt: expect.any(Date),
    }));
  });

  it("rejects an invalid webhook signature before parsing or activating", async () => {
    const provider = makeProvider();
    vi.mocked(provider.verifyWebhookSignature).mockReturnValue(false);

    await expect(processPaymentWebhook("{\"tx_ref\":\"el_test_ref\"}", "bad-signature", provider))
      .rejects.toMatchObject({ status: 403 });
    expect(provider.parseWebhook).not.toHaveBeenCalled();
    expect(mocks.findPaymentByReference).not.toHaveBeenCalled();
    expect(mocks.activateVerifiedPayment).not.toHaveBeenCalled();
  });

  it("verifies signed webhook events with the provider before activating", async () => {
    const provider = makeProvider();
    await expect(processPaymentWebhook("{\"event\":\"charge.success\"}", "valid-signature", provider))
      .resolves.toEqual({ status: "VERIFIED" });

    expect(provider.verify).toHaveBeenCalledWith("el_test_ref");
    expect(mocks.activateVerifiedPayment).toHaveBeenCalledWith(expect.objectContaining({
      signatureValid: true,
      transactionReference: "chapa-transaction",
    }));
  });
});

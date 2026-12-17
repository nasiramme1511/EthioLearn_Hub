import { randomUUID } from "node:crypto";
import type { AuthContext } from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";
import { createChapaProviderFromEnvironment } from "@/lib/payments/chapa-provider";
import type { PaymentProvider, VerifiedProviderPayment } from "@/lib/payments/types";
import * as repository from "../repositories/billing-repository";

export async function getBillingHistory(userId: string) {
  return repository.listUserBilling(userId);
}

export async function initiatePlanCheckout(
  user: Pick<AuthContext, "userId" | "email" | "name">,
  planId: string,
  provider: PaymentProvider = createChapaProviderFromEnvironment(),
) {
  const plan = await repository.findActivePlan(planId);
  if (!plan) throw errors.notFound("Active plan not found");
  if (plan.isDefault || plan.priceMinor <= 0) {
    throw errors.badRequest("The free plan does not require checkout.");
  }
  const [currentSubscription, pendingPayment] = await Promise.all([
    repository.findCurrentSubscription(user.userId),
    repository.findPendingPayment(user.userId),
  ]);
  if (currentSubscription && currentSubscription.startsAt > new Date()) {
    throw errors.conflict("A subscription is already scheduled. Cancel it before starting another checkout.");
  }
  if (currentSubscription && !currentSubscription.endsAt) {
    throw errors.conflict("A lifetime subscription cannot be replaced by a paid plan.");
  }
  if (pendingPayment) throw errors.conflict("A payment is already awaiting provider confirmation.");
  const reference = `el_${randomUUID().replaceAll("-", "")}`;
  const payment = await repository.createPayment({
    userId: user.userId,
    planId: plan.id,
    provider: provider.id,
    reference,
    amountMinor: plan.priceMinor,
    currency: plan.currency,
  });
  const [firstName = "Student", ...rest] = (user.name ?? "Student").trim().split(/\s+/);
  const lastName = rest.join(" ") || firstName;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  let checkout: { checkoutUrl: string };
  try {
    checkout = await provider.initialize({
      reference,
      amountMinor: plan.priceMinor,
      currency: plan.currency,
      email: user.email,
      firstName,
      lastName,
      callbackUrl: new URL("/api/v1/payments/chapa/callback", appUrl).toString(),
      returnUrl: new URL(`/billing?payment=${encodeURIComponent(reference)}`, appUrl).toString(),
    });
  } catch (error) {
    await repository.markInitializationFailed(payment.id, "Provider checkout initialization failed");
    console.error("Payment checkout initialization failed", error);
    throw errors.conflict("Checkout could not be initialized. No payment was taken.");
  }
  await repository.setCheckoutUrl(payment.id, checkout.checkoutUrl);
  return { reference, checkoutUrl: checkout.checkoutUrl };
}

export async function verifyPaymentForUser(
  userId: string,
  reference: string,
  provider: PaymentProvider = createChapaProviderFromEnvironment(),
) {
  const payment = await repository.findOwnedPayment(userId, reference);
  if (!payment) throw errors.notFound("Payment not found");
  if (payment.status === "VERIFIED" && payment.subscription) return { status: "VERIFIED" as const };
  if (payment.status === "FAILED") return { status: "FAILED" as const };
  if (payment.status === "REFUNDED") throw errors.conflict("This payment has been refunded.");
  const verification = await verifyWithProvider(provider, reference);
  return completeVerification(payment, verification, provider, false, `client:${reference}`);
}

export async function processProviderCallback(
  reference: string,
  provider: PaymentProvider = createChapaProviderFromEnvironment(),
) {
  const payment = await repository.findPaymentByReference(reference);
  if (!payment || payment.provider !== provider.id) throw errors.notFound("Payment not found");
  if (payment.status === "VERIFIED" && payment.subscription) return { status: "VERIFIED" as const };
  if (payment.status === "FAILED") return { status: "FAILED" as const };
  if (payment.status === "REFUNDED") return { status: "REFUNDED" as const };
  const verification = await verifyWithProvider(provider, payment.providerReference);
  return completeVerification(payment, verification, provider, false, `callback:${reference}`);
}

export async function processPaymentWebhook(
  rawBody: string,
  signatures: string | readonly string[],
  provider: PaymentProvider = createChapaProviderFromEnvironment(),
) {
  const signatureList = typeof signatures === "string" ? [signatures] : signatures;
  if (!signatureList.some((signature) => provider.verifyWebhookSignature(rawBody, signature))) {
    throw errors.forbidden("Payment webhook signature is invalid.");
  }
  const event = provider.parseWebhook(rawBody);
  const payment = await repository.findPaymentByReference(event.reference);
  if (!payment || payment.provider !== provider.id) throw errors.notFound("Payment not found");
  if (payment.status === "VERIFIED" && payment.subscription) {
    return { status: "VERIFIED" as const, duplicate: true };
  }
  if (payment.status === "FAILED") return { status: "FAILED" as const, duplicate: true };
  if (payment.status === "REFUNDED") return { status: "REFUNDED" as const, duplicate: true };

  if (event.status === "FAILED") {
    try {
      await repository.markPaymentFailed({
        paymentId: payment.id,
        provider: provider.id,
        providerEventId: `webhook:${event.eventId}`,
        reason: "Provider reported a failed transaction",
        signatureValid: true,
      });
    } catch (error) {
      if (!repository.isUniqueConstraintError(error)) throw error;
    }
    return { status: "FAILED" as const, duplicate: false };
  }
  if (event.status !== "SUCCESS") return { status: "PENDING" as const, duplicate: false };

  try {
    const verification = await verifyWithProvider(provider, payment.providerReference);
    return await completeVerification(payment, verification, provider, true, event.eventId);
  } catch (error) {
    if (!repository.isUniqueConstraintError(error)) throw error;
    const latest = await repository.findPaymentByReference(payment.providerReference);
    if (latest?.status === "VERIFIED") return { status: "VERIFIED" as const, duplicate: true };
    throw error;
  }
}

export async function cancelSubscriptionAtPeriodEnd(userId: string, subscriptionId: string) {
  return repository.cancelAtPeriodEnd(userId, subscriptionId);
}

async function verifyWithProvider(provider: PaymentProvider, reference: string): Promise<VerifiedProviderPayment> {
  try {
    return await provider.verify(reference);
  } catch (error) {
    console.error("Payment provider verification failed", error);
    throw errors.conflict("Payment verification is temporarily unavailable.");
  }
}

async function completeVerification(
  payment: NonNullable<Awaited<ReturnType<typeof repository.findPaymentByReference>>>,
  verification: VerifiedProviderPayment,
  provider: PaymentProvider,
  signatureValid: boolean,
  eventId: string,
) {
  if (
    verification.reference !== payment.providerReference ||
    verification.amountMinor !== payment.amountMinor ||
    verification.currency.toUpperCase() !== payment.currency.toUpperCase()
  ) {
    try {
      await repository.markPaymentFailed({
        paymentId: payment.id,
        provider: provider.id,
        providerEventId: `mismatch:${eventId}`,
        reason: "Provider verification did not match the recorded payment",
        signatureValid,
      });
    } catch (error) {
      if (!repository.isUniqueConstraintError(error)) throw error;
    }
    throw errors.conflict("Verified payment details do not match the checkout.");
  }
  if (verification.status === "FAILED") {
    await repository.markPaymentFailed({
      paymentId: payment.id,
      provider: provider.id,
      providerEventId: `verification-failed:${eventId}`,
      reason: "Provider verification reported a failed transaction",
      signatureValid,
    });
    return { status: "FAILED" as const };
  }
  if (verification.status !== "SUCCESS") return { status: "PENDING" as const };
  if (!payment.plan) throw errors.conflict("The payment has no associated plan.");

  const startsAt = new Date();
  try {
    await repository.activateVerifiedPayment({
      paymentId: payment.id,
      providerEventId: eventId,
      signatureValid,
      transactionReference: verification.transactionReference,
      startsAt,
    });
  } catch (error) {
    if (!repository.isUniqueConstraintError(error)) throw error;
    const latest = await repository.findPaymentByReference(payment.providerReference);
    if (latest?.status !== "VERIFIED") throw error;
  }
  return { status: "VERIFIED" as const };
}

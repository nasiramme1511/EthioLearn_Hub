import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";
import { getSubscriptionEndDate } from "../domain/billing";

const paymentInclude = {
  plan: true,
  subscription: true,
} satisfies Prisma.PaymentInclude;

export async function listUserBilling(userId: string) {
  await prisma.subscription.updateMany({
    where: {
      userId,
      status: { in: ["ACTIVE", "TRIALING"] },
      endsAt: { lte: new Date() },
    },
    data: { status: "EXPIRED" },
  });
  const [subscriptions, payments] = await Promise.all([
    prisma.subscription.findMany({
      where: { userId },
      include: { plan: { select: { id: true, key: true, name: true, billingPeriod: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.payment.findMany({
      where: { userId },
      select: {
        id: true,
        planId: true,
        providerReference: true,
        amountMinor: true,
        currency: true,
        status: true,
        paidAt: true,
        failureReason: true,
        createdAt: true,
        plan: { select: { key: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  return { subscriptions, payments };
}

export function findActivePlan(planId: string) {
  return prisma.plan.findFirst({
    where: { id: planId, isActive: true },
    include: { features: true },
  });
}

export function findCurrentSubscription(userId: string, now = new Date()) {
  return prisma.subscription.findFirst({
    where: {
      userId,
      status: { in: ["ACTIVE", "TRIALING"] },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    },
    orderBy: { startsAt: "desc" },
  });
}

export function findPendingPayment(userId: string) {
  return prisma.payment.findFirst({
    where: { userId, status: { in: ["INITIATED", "PENDING"] } },
    select: { id: true },
  });
}

export async function createPayment(input: {
  userId: string;
  planId: string;
  provider: string;
  reference: string;
  amountMinor: number;
  currency: string;
}) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        userId: input.userId,
        planId: input.planId,
        provider: input.provider,
        providerReference: input.reference,
        amountMinor: input.amountMinor,
        currency: input.currency,
        status: "INITIATED",
      },
    });
    await tx.paymentEvent.create({
      data: {
        paymentId: payment.id,
        provider: input.provider,
        providerEventId: `initialized:${input.reference}`,
        type: "INITIALIZED",
        payload: { planId: input.planId, amountMinor: input.amountMinor, currency: input.currency },
      },
    });
    return payment;
  });
}

export async function setCheckoutUrl(paymentId: string, checkoutUrl: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { id: paymentId },
      data: { checkoutUrl, status: "PENDING" },
    });
    await tx.paymentEvent.create({
      data: {
        paymentId,
        provider: payment.provider,
        providerEventId: `checkout:${payment.providerReference}`,
        type: "CHECKOUT_REDIRECT",
      },
    });
    return payment;
  });
}

export async function markInitializationFailed(paymentId: string, reason: string) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.update({
      where: { id: paymentId },
      data: { status: "FAILED", failureReason: reason },
    });
    await tx.paymentEvent.create({
      data: {
        paymentId,
        provider: payment.provider,
        providerEventId: `initialization-failed:${payment.providerReference}`,
        type: "FAILED",
        payload: { reason },
      },
    });
  });
}

export function findOwnedPayment(userId: string, reference: string) {
  return prisma.payment.findFirst({
    where: { userId, providerReference: reference },
    include: paymentInclude,
  });
}

export function findPaymentByReference(reference: string) {
  return prisma.payment.findUnique({
    where: { providerReference: reference },
    include: paymentInclude,
  });
}

export async function markPaymentFailed(input: {
  paymentId: string;
  provider: string;
  providerEventId: string;
  reason: string;
  signatureValid: boolean;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.payment.updateMany({
      where: { id: input.paymentId, status: { in: ["INITIATED", "PENDING"] } },
      data: { status: "FAILED", failureReason: input.reason },
    });
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: input.paymentId } });
    await tx.paymentEvent.create({
      data: {
        paymentId: payment.id,
        provider: input.provider,
        providerEventId: input.providerEventId,
        type: "FAILED",
        signatureValid: input.signatureValid,
        payload: { reason: input.reason },
      },
    });
    return payment;
  });
}

export async function activateVerifiedPayment(input: {
  paymentId: string;
  providerEventId: string;
  signatureValid: boolean;
  transactionReference: string | null;
  startsAt: Date;
}) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: input.paymentId },
      include: paymentInclude,
    });
    if (!payment || !payment.planId || !payment.plan) throw errors.notFound("Payment or plan not found");
    if (payment.status === "VERIFIED" && payment.subscription) return payment;
    if (payment.status !== "INITIATED" && payment.status !== "PENDING") {
      throw errors.conflict("This payment cannot be activated.");
    }

    const currentSubscription = await tx.subscription.findFirst({
      where: {
        userId: payment.userId,
        status: { in: ["ACTIVE", "TRIALING"] },
        OR: [{ endsAt: null }, { endsAt: { gt: input.startsAt } }],
      },
      orderBy: { startsAt: "desc" },
    });
    if (currentSubscription && !currentSubscription.endsAt) {
      throw errors.conflict("A lifetime subscription cannot be replaced by a paid plan.");
    }
    const startsAt =
      currentSubscription?.endsAt && currentSubscription.endsAt > input.startsAt
        ? currentSubscription.endsAt
        : input.startsAt;

    const subscription = await tx.subscription.create({
      data: {
        userId: payment.userId,
        planId: payment.planId,
        provider: payment.provider,
        providerReference: input.transactionReference,
        status: "ACTIVE",
        startsAt,
        endsAt: getSubscriptionEndDate(startsAt, payment.plan.billingPeriod),
        autoRenew: false,
      },
    });
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "VERIFIED",
        subscriptionId: subscription.id,
        paidAt: input.startsAt,
        failureReason: null,
        metadata: { transactionReference: input.transactionReference },
      },
    });
    await tx.paymentEvent.createMany({
      data: [
        {
          paymentId: payment.id,
          provider: payment.provider,
          providerEventId: `verified:${input.providerEventId}`,
          type: "VERIFICATION_SUCCESS",
          signatureValid: input.signatureValid,
          payload: { transactionReference: input.transactionReference },
        },
        {
          paymentId: payment.id,
          provider: payment.provider,
          providerEventId: `activated:${payment.providerReference}`,
          type: "ACTIVATED",
          signatureValid: input.signatureValid,
          payload: { subscriptionId: subscription.id, planId: payment.planId },
        },
      ],
    });
    return tx.payment.findUniqueOrThrow({
      where: { id: payment.id },
      include: paymentInclude,
    });
  });
}

export async function cancelAtPeriodEnd(userId: string, subscriptionId: string) {
  const now = new Date();
  const subscription = await prisma.subscription.findFirst({
    where: {
      id: subscriptionId,
      userId,
      status: { in: ["ACTIVE", "TRIALING"] },
    },
  });
  if (!subscription) throw errors.notFound("Active subscription not found");
  if (!subscription.endsAt) throw errors.conflict("This subscription does not have a scheduled end date.");
  if (subscription.canceledAt) return subscription;
  return prisma.subscription.update({
    where: { id: subscription.id },
    data: subscription.startsAt > now
      ? { status: "CANCELED", canceledAt: now, endsAt: now, autoRenew: false }
      : { canceledAt: now, autoRenew: false },
  });
}

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export type BillingPayment = Awaited<ReturnType<typeof findPaymentByReference>>;

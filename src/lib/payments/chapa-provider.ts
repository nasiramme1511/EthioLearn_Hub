import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { amountInMajorUnits, amountInMinorUnits } from "@/modules/subscriptions/domain/billing";
import type {
  InitializePaymentInput,
  PaymentProvider,
  ProviderWebhookEvent,
  VerifiedProviderPayment,
} from "./types";

const responseSchema = z.object({
  status: z.string().optional(),
  message: z.string().optional(),
  data: z.object({
    checkout_url: z.string().url().optional(),
    tx_ref: z.string().optional(),
    status: z.string().optional(),
    amount: z.union([z.string(), z.number()]).optional(),
    currency: z.string().optional(),
    reference: z.string().optional(),
  }).optional(),
});

const webhookSchema = z.object({
  event: z.string().max(80).optional(),
  event_id: z.string().trim().min(1).max(160).optional(),
  id: z.string().trim().min(1).max(160).optional(),
  reference: z.string().trim().min(1).max(160).optional(),
  tx_ref: z.string().trim().min(1).max(64),
  status: z.string().max(40).optional(),
});

export interface ChapaProviderConfig {
  secretKey: string;
  webhookSecret: string;
  mode: "test" | "live";
}

export class ChapaProvider implements PaymentProvider {
  readonly id = "CHAPA";

  constructor(private readonly config: ChapaProviderConfig) {}

  async initialize(input: InitializePaymentInput): Promise<{ checkoutUrl: string }> {
    const body = {
      amount: amountInMajorUnits(input.amountMinor, input.currency),
      currency: input.currency,
      email: input.email,
      first_name: input.firstName,
      last_name: input.lastName,
      tx_ref: input.reference,
      callback_url: input.callbackUrl,
      return_url: input.returnUrl,
    };
    const payload = await this.request(
      "https://api.chapa.co/v1/transaction/initialize",
      { method: "POST", body: JSON.stringify(body) },
    );
    const checkoutUrl = payload.data?.checkout_url;
    if (payload.status !== "success" || !checkoutUrl) {
      throw new Error("Chapa did not return a checkout URL.");
    }
    return { checkoutUrl };
  }

  async verify(reference: string): Promise<VerifiedProviderPayment> {
    const payload = await this.request(
      `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(reference)}`,
      { method: "GET" },
    );
    const data = payload.data;
    const status = normalizeStatus(data?.status);
    const amount = Number(data?.amount);
    if (!data?.tx_ref || !Number.isFinite(amount) || !data.currency || !status) {
      throw new Error("Chapa returned an invalid transaction verification response.");
    }
    return {
      reference: data.tx_ref,
      status,
      amountMinor: amountInMinorUnits(amount, data.currency),
      currency: data.currency,
      transactionReference: data.reference ?? null,
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!this.config.webhookSecret || !signature) return false;
    let signedBody: string;
    try {
      signedBody = JSON.stringify(JSON.parse(rawBody));
    } catch {
      return false;
    }
    const expectedPayloadSignature = createHmac("sha256", this.config.webhookSecret)
      .update(signedBody)
      .digest("hex");
    const expectedSecretSignature = createHmac("sha256", this.config.webhookSecret)
      .update(this.config.webhookSecret)
      .digest("hex");
    return safeSignatureEqual(expectedPayloadSignature, signature) ||
      safeSignatureEqual(expectedSecretSignature, signature);
  }

  parseWebhook(rawBody: string): ProviderWebhookEvent {
    const payload = webhookSchema.parse(JSON.parse(rawBody));
    const status = normalizeStatus(payload.status ?? payload.event);
    if (!status) throw new Error("Chapa webhook has an unsupported transaction status.");
    return {
      eventId: payload.event_id ?? payload.id ?? payload.reference ?? payload.tx_ref,
      reference: payload.tx_ref,
      status,
    };
  }

  private async request(url: string, init: RequestInit) {
    const response = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.config.secretKey}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const rawPayload: unknown = await response.json();
    const parsed = responseSchema.safeParse(rawPayload);
    if (!response.ok || !parsed.success) {
      throw new Error("Chapa payment request failed.");
    }
    return parsed.data;
  }
}

function safeSignatureEqual(expected: string, received: string) {
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  return expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer);
}

function normalizeStatus(value: string | undefined): VerifiedProviderPayment["status"] | null {
  switch (value?.toLowerCase()) {
    case "success":
    case "successful":
    case "charge.success":
      return "SUCCESS";
    case "failed":
    case "failure":
    case "charge.failed":
      return "FAILED";
    case "pending":
      return "PENDING";
    default:
      return null;
  }
}

export function createChapaProviderFromEnvironment(): ChapaProvider {
  if (process.env.PAYMENTS_ENABLED !== "true") {
    throw new Error("Payments are not enabled.");
  }
  const mode = process.env.CHAPA_MODE === "live" ? "live" : "test";
  const secretKey =
    mode === "live" ? process.env.CHAPA_LIVE_SECRET_KEY : process.env.CHAPA_TEST_SECRET_KEY;
  const webhookSecret = process.env.CHAPA_WEBHOOK_SECRET;
  if (!secretKey || !webhookSecret) {
    throw new Error("Chapa payment credentials are not configured.");
  }
  return new ChapaProvider({ secretKey, webhookSecret, mode });
}

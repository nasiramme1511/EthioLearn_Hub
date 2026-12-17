export interface InitializePaymentInput {
  reference: string;
  amountMinor: number;
  currency: string;
  email: string;
  firstName: string;
  lastName: string;
  callbackUrl: string;
  returnUrl: string;
}

export interface VerifiedProviderPayment {
  reference: string;
  status: "SUCCESS" | "FAILED" | "PENDING";
  amountMinor: number;
  currency: string;
  transactionReference: string | null;
}

export interface ProviderWebhookEvent {
  eventId: string;
  reference: string;
  status: "SUCCESS" | "FAILED" | "PENDING";
}

export interface PaymentProvider {
  readonly id: string;
  initialize(input: InitializePaymentInput): Promise<{ checkoutUrl: string }>;
  verify(reference: string): Promise<VerifiedProviderPayment>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  parseWebhook(rawBody: string): ProviderWebhookEvent;
}

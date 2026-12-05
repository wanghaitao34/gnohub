import type { Currency } from "@/config/regions/types";

export interface CreatePaymentInput {
  orderId: string;
  amountMinor: number;
  currency: Currency;
  description: string;
  /** Prefills the provider's checkout form. */
  customerEmail?: string | null;
  /** Interface locale, so the hosted checkout matches the site's language where supported. */
  locale?: string;
  /** Where the provider sends the buyer back after paying or cancelling. */
  successUrl: string;
  cancelUrl: string;
}

export interface CreatePaymentResult {
  /** The provider's own id for this payment attempt. */
  providerPaymentId: string;
  /** Hosted checkout URL to redirect to, or a QR code payload for in-person style payments. */
  redirectUrl?: string;
  qrCode?: string;
}

/** A verified provider event, normalized. Only produced after the signature check passed. */
export interface PaymentEvent {
  /** Unique per provider; used to make webhook handling idempotent. */
  providerEventId: string;
  type: "payment.succeeded" | "payment.failed" | "payment.refunded";
  orderId: string;
  amountMinor: number;
  currency: Currency;
}

export interface PaymentProvider {
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /**
   * Verify the webhook signature with the provider's secret and parse the event.
   * Must throw if the signature is missing or invalid. Returns null for verified
   * events that do not concern an order (the caller acknowledges and ignores them).
   */
  verifyWebhook(rawBody: string, headers: Headers): Promise<PaymentEvent | null>;
  refund(providerPaymentId: string, amountMinor?: number): Promise<void>;
}

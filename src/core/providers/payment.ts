import type { Currency } from "@/config/regions/types";

export type BillingInterval = "month" | "year";

/**
 * Start a hosted checkout for a membership subscription. Amount, currency and
 * interval come from the server's price row, never from the client.
 */
export interface SubscriptionCheckoutInput {
  userId: string;
  /** Our price row; echoed back on the provider's subscription so webhooks can match it. */
  priceId: string;
  amountMinor: number;
  currency: Currency;
  interval: BillingInterval;
  /** Shown on the checkout page and on receipts. */
  productName: string;
  /** Reuse the person's existing customer at the provider, so they keep one billing history. */
  customerId?: string | null;
  /** Prefills the checkout form when there is no customer yet. */
  customerEmail?: string | null;
  /** Interface locale, so the hosted checkout matches the site's language where supported. */
  locale?: string;
  successUrl: string;
  cancelUrl: string;
}

/** A subscription's state at the provider, normalized. Only produced after the signature check passed. */
export interface SubscriptionSnapshot {
  providerSubscriptionId: string;
  providerCustomerId: string | null;
  /** Our user id and price id, as attached when the checkout was created. */
  userId: string | null;
  priceId: string | null;
  /** The provider's status: active, trialing, past_due, canceled, unpaid, incomplete… */
  status: string;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  /** When the provider produced this state; later states win over earlier ones. */
  observedAt: Date;
}

export interface SubscriptionEvent {
  providerEventId: string;
  subscription: SubscriptionSnapshot;
}

/** A discount code people type at checkout. Held at the provider, which applies it. */
export interface Coupon {
  id: string;
  code: string;
  active: boolean;
  percentOff: number | null;
  amountOffMinor: number | null;
  currency: Currency | null;
  /** once: the first payment only; repeating: the first `durationInMonths` months; forever: every payment. */
  duration: "once" | "repeating" | "forever";
  durationInMonths: number | null;
  timesRedeemed: number;
  maxRedemptions: number | null;
  expiresAt: Date | null;
}

export type CouponInput = Pick<Coupon, "code" | "duration" | "durationInMonths" | "maxRedemptions" | "expiresAt"> &
  ({ percentOff: number; amountOffMinor?: undefined; currency?: undefined } | { percentOff?: undefined; amountOffMinor: number; currency: Currency });

export interface PaymentProvider {
  createSubscriptionCheckout(input: SubscriptionCheckoutInput): Promise<{ redirectUrl: string }>;
  /** The provider's self-service page: change card, see invoices, cancel. */
  createBillingPortal(customerId: string, returnUrl: string, locale?: string): Promise<{ url: string }>;
  /** Stop billing right away, e.g. when the account is deleted. */
  cancelSubscription(providerSubscriptionId: string): Promise<void>;
  /**
   * Verify the webhook signature with the provider's secret and parse the event.
   * Must throw if the signature is missing or invalid. Returns null for verified
   * events that do not concern a subscription (the caller acknowledges and ignores them).
   */
  verifyWebhook(rawBody: string, headers: Headers): Promise<SubscriptionEvent | null>;
  listCoupons(): Promise<Coupon[]>;
  createCoupon(input: CouponInput): Promise<void>;
  deactivateCoupon(id: string): Promise<void>;
}

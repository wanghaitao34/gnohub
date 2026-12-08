import "server-only";
import Stripe from "stripe";
import type { CouponInput, PaymentProvider, SubscriptionCheckoutInput } from "@/core/providers/payment";
import { toCoupon, toSubscriptionEvent } from "./stripe-events";

/**
 * Stripe Billing for gnohub.com: subscriptions through hosted Checkout, the
 * customer portal for self-service, and promotion codes for discounts.
 *
 * Environment:
 * - STRIPE_SECRET_KEY: server-only API key (sk_test_… in test mode).
 * - STRIPE_WEBHOOK_SECRET: signing secret of the webhook endpoint (whsec_…).
 * - STRIPE_API_BASE: optional, e.g. http://localhost:12111 for stripe-mock in development and CI.
 */
function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;

let client: Stripe | undefined;
function stripe() {
  if (client) return client;
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  client = new Stripe(requireEnv("STRIPE_SECRET_KEY"), {
    maxNetworkRetries: 2,
    ...(base && {
      host: base.hostname,
      port: Number(base.port) || undefined,
      protocol: base.protocol.replace(":", "") as "http" | "https",
    }),
  });
  return client;
}

const checkoutLocales = new Set(["en", "zh", "zh-HK", "zh-TW", "ja"]);
function checkoutLocale(locale?: string): Stripe.Checkout.SessionCreateParams.Locale {
  if (!locale) return "auto";
  if (checkoutLocales.has(locale)) return locale as Stripe.Checkout.SessionCreateParams.Locale;
  if (locale.startsWith("zh-")) return "zh";
  return "auto";
}

export const stripePayments: PaymentProvider = {
  async createSubscriptionCheckout(input: SubscriptionCheckoutInput) {
    const metadata = { userId: input.userId, priceId: input.priceId };
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: input.currency.toLowerCase(),
            unit_amount: input.amountMinor,
            recurring: { interval: input.interval },
            product_data: { name: input.productName },
          },
        },
      ],
      // Coupons made in the back office (Stripe promotion codes) are typed here.
      allow_promotion_codes: true,
      client_reference_id: input.userId,
      metadata,
      subscription_data: { metadata },
      ...(input.customerId ? { customer: input.customerId } : { customer_email: input.customerEmail ?? undefined }),
      locale: checkoutLocale(input.locale),
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
    });
    if (!session.url) throw new Error("Stripe returned a Checkout Session without a URL");
    return { redirectUrl: session.url };
  },

  async createBillingPortal(customerId: string, returnUrl: string, locale?: string) {
    const session = await stripe().billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
      locale: checkoutLocale(locale) as Stripe.BillingPortal.SessionCreateParams.Locale,
    });
    return { url: session.url };
  },

  async cancelSubscription(providerSubscriptionId: string) {
    await stripe().subscriptions.cancel(providerSubscriptionId);
  },

  async verifyWebhook(rawBody: string, headers: Headers) {
    const signature = headers.get("stripe-signature");
    if (!signature) throw new Error("Missing Stripe-Signature header");
    const event = await stripe().webhooks.constructEventAsync(rawBody, signature, requireEnv("STRIPE_WEBHOOK_SECRET"));
    return toSubscriptionEvent(event);
  },

  async listCoupons() {
    const page = await stripe().promotionCodes.list({ limit: 100, expand: ["data.promotion.coupon"] });
    return page.data.flatMap((p) => toCoupon(p) ?? []);
  },

  async createCoupon(input: CouponInput) {
    const coupon = await stripe().coupons.create({
      name: input.code,
      duration: input.duration,
      ...(input.duration === "repeating" ? { duration_in_months: input.durationInMonths ?? 1 } : {}),
      ...(input.percentOff !== undefined
        ? { percent_off: input.percentOff }
        : { amount_off: input.amountOffMinor, currency: input.currency.toLowerCase() }),
    });
    await stripe().promotionCodes.create({
      promotion: { type: "coupon", coupon: coupon.id },
      code: input.code,
      max_redemptions: input.maxRedemptions ?? undefined,
      expires_at: input.expiresAt ? Math.floor(input.expiresAt.getTime() / 1000) : undefined,
    });
  },

  async deactivateCoupon(id: string) {
    await stripe().promotionCodes.update(id, { active: false });
  },
};

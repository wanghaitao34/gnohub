import "server-only";
import Stripe from "stripe";
import type { CreatePaymentInput, PaymentProvider } from "@/core/providers/payment";
import { toPaymentEvent } from "./stripe-events";

/**
 * Stripe Checkout (hosted payment page) for gnohub.com.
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
  async createPayment(input: CreatePaymentInput) {
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: input.currency.toLowerCase(),
              unit_amount: input.amountMinor,
              product_data: { name: input.description },
            },
          },
        ],
        // Card, Alipay, WeChat Pay and any other methods come from the Dashboard's payment
        // method settings. WeChat Pay on a web page needs this to show its QR code.
        payment_method_options: { wechat_pay: { client: "web" } },
        client_reference_id: input.orderId,
        metadata: { orderId: input.orderId },
        payment_intent_data: { metadata: { orderId: input.orderId } },
        customer_email: input.customerEmail ?? undefined,
        locale: checkoutLocale(input.locale),
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
      },
      // One Checkout Session per order, even if the request is retried.
      { idempotencyKey: `checkout-${input.orderId}` },
    );
    if (!session.url) throw new Error("Stripe returned a Checkout Session without a URL");
    return { providerPaymentId: session.id, redirectUrl: session.url };
  },

  async verifyWebhook(rawBody: string, headers: Headers) {
    const signature = headers.get("stripe-signature");
    if (!signature) throw new Error("Missing Stripe-Signature header");
    const event = await stripe().webhooks.constructEventAsync(rawBody, signature, requireEnv("STRIPE_WEBHOOK_SECRET"));
    return toPaymentEvent(event, (id) => stripe().paymentIntents.retrieve(id));
  },

  async refund(providerPaymentId: string, amountMinor?: number) {
    const session = await stripe().checkout.sessions.retrieve(providerPaymentId);
    if (typeof session.payment_intent !== "string") throw new Error("Checkout Session has no payment");
    await stripe().refunds.create({ payment_intent: session.payment_intent, amount: amountMinor });
  },
};

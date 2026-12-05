import type Stripe from "stripe";
import type { Currency } from "@/config/regions/types";
import type { PaymentEvent } from "@/core/providers/payment";

const toCurrency = (c: string) => c.toUpperCase() as Currency;

/** Turn a verified Stripe event into a payment event, or null when it is not about an order. */
export async function toPaymentEvent(
  event: Stripe.Event,
  retrievePaymentIntent: (id: string) => Promise<Pick<Stripe.PaymentIntent, "metadata">>,
): Promise<PaymentEvent | null> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = event.data.object;
      const orderId = session.metadata?.orderId;
      if (!orderId || session.amount_total == null || !session.currency) return null;
      let type: PaymentEvent["type"];
      if (event.type === "checkout.session.async_payment_failed" || event.type === "checkout.session.expired") {
        type = "payment.failed";
      } else if (session.payment_status === "paid") {
        type = "payment.succeeded";
      } else {
        return null; // Completed but awaiting an asynchronous payment method; a later event settles it.
      }
      return { providerEventId: event.id, type, orderId, amountMinor: session.amount_total, currency: toCurrency(session.currency) };
    }
    case "charge.refunded": {
      const charge = event.data.object;
      // Only a full refund withdraws access; partial refunds are goodwill and keep it.
      if (!charge.refunded || typeof charge.payment_intent !== "string") return null;
      const intent = await retrievePaymentIntent(charge.payment_intent);
      const orderId = intent.metadata?.orderId;
      if (!orderId) return null;
      return { providerEventId: event.id, type: "payment.refunded", orderId, amountMinor: charge.amount, currency: toCurrency(charge.currency) };
    }
    default:
      return null;
  }
}

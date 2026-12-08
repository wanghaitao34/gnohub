import { applySubscription } from "@/core/billing/billing";
import { db } from "@/db/client";
import { stripePayments } from "@/server/payments/stripe";

/**
 * Stripe webhook endpoint. Only signature-verified events are applied. Applying
 * is idempotent and order-safe (see applySubscription), so redeliveries and late
 * events are harmless. Answers 2xx for events it has handled or chooses to ignore,
 * so Stripe stops retrying them; a database error answers 500 and Stripe retries.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  let event;
  try {
    event = await stripePayments.verifyWebhook(rawBody, request.headers);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  if (!event) return Response.json({ received: true });

  const result = await applySubscription(db, "stripe", event.subscription);
  if (result === "unknown-price") {
    console.error(`Stripe event ${event.providerEventId} not applied: ${result}`);
  }
  return Response.json({ received: true, result });
}

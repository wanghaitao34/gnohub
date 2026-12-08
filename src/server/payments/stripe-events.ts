import type Stripe from "stripe";
import type { Currency } from "@/config/regions/types";
import type { Coupon, SubscriptionEvent, SubscriptionSnapshot } from "@/core/providers/payment";

const subscriptionEvents = new Set<string>([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

const idOf = (value: string | { id: string } | null | undefined) => (typeof value === "string" ? value : (value?.id ?? null));

/** A Stripe subscription as our snapshot. The paid period ends with its items' latest period end. */
export function toSubscriptionSnapshot(sub: Stripe.Subscription, observedAt: Date): SubscriptionSnapshot | null {
  const periodEnd = Math.max(0, ...sub.items.data.map((item) => item.current_period_end ?? 0));
  if (!periodEnd) return null;
  return {
    providerSubscriptionId: sub.id,
    providerCustomerId: idOf(sub.customer),
    userId: sub.metadata?.userId ?? null,
    priceId: sub.metadata?.priceId ?? null,
    status: sub.status,
    currentPeriodEnd: new Date(periodEnd * 1000),
    // Cancelling in the portal sets cancel_at_period_end, or cancel_at on newer API versions.
    cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at != null,
    observedAt,
  };
}

/**
 * Turn a verified Stripe event into a subscription event, or null when it is not
 * about a subscription. Each customer.subscription.* event carries the whole
 * subscription, so the state never has to be fetched again.
 */
export function toSubscriptionEvent(event: Stripe.Event): SubscriptionEvent | null {
  if (!subscriptionEvents.has(event.type)) return null;
  const snapshot = toSubscriptionSnapshot(event.data.object as Stripe.Subscription, new Date(event.created * 1000));
  return snapshot ? { providerEventId: event.id, subscription: snapshot } : null;
}

export function toCoupon(promo: Stripe.PromotionCode): Coupon | null {
  const coupon = promo.promotion.coupon;
  if (!coupon || typeof coupon === "string") return null;
  return {
    id: promo.id,
    code: promo.code,
    active: promo.active && coupon.valid,
    percentOff: coupon.percent_off ?? null,
    amountOffMinor: coupon.amount_off ?? null,
    currency: coupon.currency ? (coupon.currency.toUpperCase() as Currency) : null,
    duration: (["repeating", "forever"] as const).find((d) => d === coupon.duration) ?? "once",
    durationInMonths: coupon.duration_in_months ?? null,
    timesRedeemed: promo.times_redeemed,
    maxRedemptions: promo.max_redemptions ?? null,
    expiresAt: promo.expires_at ? new Date(promo.expires_at * 1000) : null,
  };
}

import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { toCoupon, toSubscriptionEvent } from "./stripe-events";

const subscription = (over: Partial<Stripe.Subscription> = {}) =>
  ({
    id: "sub_1",
    object: "subscription",
    customer: "cus_1",
    status: "active",
    cancel_at_period_end: false,
    cancel_at: null,
    metadata: { userId: "u1", priceId: "p1" },
    items: { data: [{ current_period_end: 1_800_000_000 }, { current_period_end: 1_790_000_000 }] },
    ...over,
  }) as unknown as Stripe.Subscription;

const event = (type: string, object: unknown, created = 1_780_000_000) =>
  ({ id: "evt_1", object: "event", type, created, data: { object } }) as unknown as Stripe.Event;

describe("toSubscriptionEvent", () => {
  it("reads the whole subscription from customer.subscription.* events", () => {
    expect(toSubscriptionEvent(event("customer.subscription.updated", subscription()))).toEqual({
      providerEventId: "evt_1",
      subscription: {
        providerSubscriptionId: "sub_1",
        providerCustomerId: "cus_1",
        userId: "u1",
        priceId: "p1",
        status: "active",
        currentPeriodEnd: new Date(1_800_000_000 * 1000),
        cancelAtPeriodEnd: false,
        observedAt: new Date(1_780_000_000 * 1000),
      },
    });
  });

  it("treats a scheduled cancellation as not renewing", () => {
    const e = toSubscriptionEvent(event("customer.subscription.updated", subscription({ cancel_at: 1_800_000_000 })));
    expect(e?.subscription.cancelAtPeriodEnd).toBe(true);
  });

  it("ignores events that are not about subscriptions", () => {
    expect(toSubscriptionEvent(event("checkout.session.completed", { object: "checkout.session" }))).toBeNull();
    expect(toSubscriptionEvent(event("invoice.paid", { object: "invoice" }))).toBeNull();
  });
});

describe("toCoupon", () => {
  it("combines the promotion code and its coupon", () => {
    const promo = {
      id: "promo_1",
      code: "WELCOME20",
      active: true,
      times_redeemed: 3,
      max_redemptions: 100,
      expires_at: null,
      promotion: { type: "coupon", coupon: { valid: true, percent_off: 20, amount_off: null, currency: null, duration: "repeating", duration_in_months: 3 } },
    } as unknown as Stripe.PromotionCode;
    expect(toCoupon(promo)).toEqual({
      id: "promo_1",
      code: "WELCOME20",
      active: true,
      percentOff: 20,
      amountOffMinor: null,
      currency: null,
      duration: "repeating",
      durationInMonths: 3,
      timesRedeemed: 3,
      maxRedemptions: 100,
      expiresAt: null,
    });
  });
});

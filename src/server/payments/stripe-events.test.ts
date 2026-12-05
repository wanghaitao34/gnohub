import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { toPaymentEvent } from "./stripe-events";

const event = (type: string, object: object) => ({ id: "evt_1", type, data: { object } }) as unknown as Stripe.Event;
const session = (over: object = {}) => ({
  metadata: { orderId: "order-1" },
  amount_total: 4900,
  currency: "usd",
  payment_status: "paid",
  ...over,
});
const noLookup = () => Promise.reject(new Error("unexpected lookup"));

describe("Stripe events to payment events", () => {
  it("maps a paid checkout to payment.succeeded with upper-case currency", async () => {
    expect(await toPaymentEvent(event("checkout.session.completed", session()), noLookup)).toEqual({
      providerEventId: "evt_1",
      type: "payment.succeeded",
      orderId: "order-1",
      amountMinor: 4900,
      currency: "USD",
    });
  });

  it("waits for asynchronous payment methods to settle", async () => {
    expect(await toPaymentEvent(event("checkout.session.completed", session({ payment_status: "unpaid" })), noLookup)).toBeNull();
    const settled = await toPaymentEvent(event("checkout.session.async_payment_succeeded", session()), noLookup);
    expect(settled?.type).toBe("payment.succeeded");
  });

  it("maps failed and expired checkouts to payment.failed", async () => {
    for (const type of ["checkout.session.async_payment_failed", "checkout.session.expired"]) {
      const e = await toPaymentEvent(event(type, session({ payment_status: "unpaid" })), noLookup);
      expect(e?.type).toBe("payment.failed");
    }
  });

  it("maps a full refund using the order id on the payment intent", async () => {
    const lookup = vi.fn(async () => ({ metadata: { orderId: "order-1" } }));
    const charge = { refunded: true, payment_intent: "pi_1", amount: 4900, currency: "usd" };
    expect(await toPaymentEvent(event("charge.refunded", charge), lookup)).toMatchObject({
      type: "payment.refunded",
      orderId: "order-1",
    });
    expect(lookup).toHaveBeenCalledWith("pi_1");
  });

  it("ignores partial refunds, unrelated events and sessions without an order", async () => {
    expect(await toPaymentEvent(event("charge.refunded", { refunded: false, payment_intent: "pi_1" }), noLookup)).toBeNull();
    expect(await toPaymentEvent(event("customer.created", {}), noLookup)).toBeNull();
    expect(await toPaymentEvent(event("checkout.session.completed", session({ metadata: {} })), noLookup)).toBeNull();
  });
});

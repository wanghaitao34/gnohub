/**
 * Integration tests against a migrated and seeded PostgreSQL database
 * (npm run db:migrate && npm run db:seed); skipped when DATABASE_URL is not set.
 */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PaymentEvent } from "@/core/providers/payment";
import * as s from "@/db/schema";
import { deleteAccount, ensureAccount } from "../account/account";
import { applyPaymentEvent, createOrder, enrollFree, findOffer, getOrderForUser, hasAccess } from "./commerce";

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("commerce", () => {
  const client = postgres(url ?? "", { max: 2 });
  const db = drizzle(client, { schema: s });
  const userIds: string[] = [];
  let paidCourse: string;
  let freeCourse: string;

  async function newUser() {
    const id = randomUUID();
    userIds.push(id);
    await ensureAccount(db, { id, email: `${id}@example.com`, phone: null }, { locale: "en", market: "INTL" });
    return id;
  }

  async function paidOrder(userId: string) {
    const r = await createOrder(db, { userId, courseId: paidCourse, market: "INTL", provider: "stripe" });
    if (!r.ok) throw new Error(r.error);
    return r.order;
  }

  const ev = (order: { id: string; amountMinor: number; currency: string }, over: Partial<PaymentEvent> = {}): PaymentEvent => ({
    providerEventId: `evt_${randomUUID()}`,
    type: "payment.succeeded",
    orderId: order.id,
    amountMinor: order.amountMinor,
    currency: order.currency as PaymentEvent["currency"],
    ...over,
  });

  beforeAll(async () => {
    const courses = await db.select({ id: s.courses.id, slug: s.courses.slug }).from(s.courses);
    for (const c of courses) {
      const offer = await findOffer(db, c.id, "INTL");
      if (offer?.amountMinor === 0) freeCourse ??= c.id;
      else if (offer) paidCourse ??= c.id;
    }
  });

  afterAll(async () => {
    for (const id of userIds) {
      const orders = await db.select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.userId, id));
      for (const o of orders) await db.delete(s.payments).where(eq(s.payments.orderId, o.id));
      await db.delete(s.orders).where(eq(s.orders.userId, id));
      await db.delete(s.users).where(eq(s.users.id, id));
    }
    await client.end();
  });

  it("prices an order from the buyer's market, not from the request", async () => {
    const user = await newUser();
    const hk = await createOrder(db, { userId: user, courseId: paidCourse, market: "HK", provider: "stripe" });
    expect(hk.ok && hk.order.currency).toBe("HKD");
    const jp = await createOrder(db, { userId: user, courseId: paidCourse, market: "JP", provider: "stripe" });
    expect(jp).toEqual({ ok: false, error: "not-for-sale" });
  });

  it("grants access once a matching payment succeeds, exactly once", async () => {
    const user = await newUser();
    const order = await paidOrder(user);
    expect(await hasAccess(db, user, paidCourse)).toBe(false);

    const event = ev(order);
    expect(await applyPaymentEvent(db, "stripe", event)).toBe("applied");
    expect(await applyPaymentEvent(db, "stripe", event)).toBe("duplicate");
    expect(await hasAccess(db, user, paidCourse)).toBe(true);
    expect((await getOrderForUser(db, order.id, user))?.status).toBe("paid");
    const recorded = await db.select().from(s.payments).where(eq(s.payments.orderId, order.id));
    expect(recorded).toHaveLength(1);

    // Already owned: no second order.
    expect(await createOrder(db, { userId: user, courseId: paidCourse, market: "INTL", provider: "stripe" })).toEqual({
      ok: false,
      error: "already-enrolled",
    });
  });

  it("refuses events whose amount or currency differ from the order", async () => {
    const user = await newUser();
    const order = await paidOrder(user);
    expect(await applyPaymentEvent(db, "stripe", ev(order, { amountMinor: 1 }))).toBe("amount-mismatch");
    expect(await applyPaymentEvent(db, "stripe", ev(order, { currency: "HKD" }))).toBe("amount-mismatch");
    expect(await applyPaymentEvent(db, "stripe", ev(order, { orderId: randomUUID() }))).toBe("unknown-order");
    expect(await hasAccess(db, user, paidCourse)).toBe(false);
  });

  it("does not let a late failure undo a payment, and a refund withdraws access", async () => {
    const user = await newUser();
    const order = await paidOrder(user);
    await applyPaymentEvent(db, "stripe", ev(order));
    expect(await applyPaymentEvent(db, "stripe", ev(order, { type: "payment.failed" }))).toBe("no-change");
    expect(await applyPaymentEvent(db, "stripe", ev(order, { type: "payment.refunded" }))).toBe("applied");
    expect(await hasAccess(db, user, paidCourse)).toBe(false);
    expect((await getOrderForUser(db, order.id, user))?.status).toBe("refunded");
  });

  it("marks an unpaid order failed", async () => {
    const user = await newUser();
    const order = await paidOrder(user);
    expect(await applyPaymentEvent(db, "stripe", ev(order, { type: "payment.failed" }))).toBe("applied");
    expect((await getOrderForUser(db, order.id, user))?.status).toBe("failed");
  });

  it("shows an order only to its buyer", async () => {
    const buyer = await newUser();
    const other = await newUser();
    const order = await paidOrder(buyer);
    expect(await getOrderForUser(db, order.id, other)).toBeNull();
  });

  it("joins free courses without an order and refuses paid ones", async () => {
    const user = await newUser();
    expect(await enrollFree(db, user, freeCourse, "INTL")).toBeNull();
    expect(await hasAccess(db, user, freeCourse)).toBe(true);
    expect(await enrollFree(db, user, freeCourse, "INTL")).toBe("already-enrolled");
    expect(await enrollFree(db, user, paidCourse, "INTL")).toBe("not-free");
  });

  it("keeps orders but drops access and the link to the person when the account is deleted", async () => {
    const user = await newUser();
    const order = await paidOrder(user);
    await applyPaymentEvent(db, "stripe", ev(order));
    await deleteAccount(db, { deleteUser: async () => {} }, user);
    const [kept] = await db.select().from(s.orders).where(eq(s.orders.id, order.id));
    expect(kept).toMatchObject({ status: "paid", userId: null });
    expect(await hasAccess(db, user, paidCourse)).toBe(false);
    await db.delete(s.payments).where(eq(s.payments.orderId, order.id));
    await db.delete(s.orders).where(eq(s.orders.id, order.id));
  });
});

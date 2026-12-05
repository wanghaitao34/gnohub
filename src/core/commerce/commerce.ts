import { and, eq, isNull } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Currency } from "@/config/regions/types";
import type { PaymentEvent } from "@/core/providers/payment";
import * as s from "@/db/schema";

type Db = PostgresJsDatabase<typeof s>;

/** What a course costs in a market: its single-course product and the active price there. */
export interface Offer {
  courseId: string;
  productId: string;
  priceId: string;
  amountMinor: number;
  compareAtMinor: number | null;
  currency: Currency;
}

export async function findOffer(db: Db, courseId: string, market: string): Promise<Offer | null> {
  const [row] = await db
    .select({
      productId: s.products.id,
      priceId: s.prices.id,
      amountMinor: s.prices.amountMinor,
      compareAtMinor: s.prices.compareAtMinor,
      currency: s.prices.currency,
    })
    .from(s.productItems)
    .innerJoin(s.products, eq(s.products.id, s.productItems.productId))
    .innerJoin(s.prices, eq(s.prices.productId, s.products.id))
    .where(
      and(
        eq(s.productItems.courseId, courseId),
        eq(s.products.type, "course"),
        eq(s.products.active, true),
        eq(s.prices.market, market),
        eq(s.prices.active, true),
      ),
    )
    .limit(1);
  return row ? { courseId, ...row, currency: row.currency as Currency } : null;
}

export async function hasAccess(db: Db, userId: string, courseId: string): Promise<boolean> {
  const row = await db.query.enrollments.findFirst({
    columns: { userId: true },
    where: and(
      eq(s.enrollments.userId, userId),
      eq(s.enrollments.courseId, courseId),
      isNull(s.enrollments.revokedAt),
    ),
  });
  return !!row;
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

async function grantAccess(
  tx: Db | Tx,
  userId: string,
  courseId: string,
  source: "purchase" | "free",
  orderId: string | null,
) {
  await tx
    .insert(s.enrollments)
    .values({ userId, courseId, source, orderId })
    .onConflictDoUpdate({
      target: [s.enrollments.userId, s.enrollments.courseId],
      set: { source, orderId, revokedAt: null, updatedAt: new Date() },
    });
}

export type EnrollError = "not-for-sale" | "already-enrolled" | "not-free" | "free";

/** Join a course whose price in this market is zero. */
export async function enrollFree(db: Db, userId: string, courseId: string, market: string): Promise<EnrollError | null> {
  const offer = await findOffer(db, courseId, market);
  if (!offer) return "not-for-sale";
  if (offer.amountMinor !== 0) return "not-free";
  if (await hasAccess(db, userId, courseId)) return "already-enrolled";
  await grantAccess(db, userId, courseId, "free", null);
  return null;
}

/**
 * Start a purchase: a pending order at the market's current price. The amount
 * and currency are copied from the price, never taken from the client.
 */
export async function createOrder(
  db: Db,
  input: { userId: string; courseId: string; market: string; provider: string },
): Promise<{ ok: true; order: typeof s.orders.$inferSelect; offer: Offer } | { ok: false; error: EnrollError }> {
  const offer = await findOffer(db, input.courseId, input.market);
  if (!offer) return { ok: false, error: "not-for-sale" };
  if (offer.amountMinor === 0) return { ok: false, error: "free" };
  if (await hasAccess(db, input.userId, input.courseId)) return { ok: false, error: "already-enrolled" };
  const [order] = await db
    .insert(s.orders)
    .values({
      userId: input.userId,
      productId: offer.productId,
      priceId: offer.priceId,
      market: input.market,
      currency: offer.currency,
      amountMinor: offer.amountMinor,
      provider: input.provider,
    })
    .returning();
  return { ok: true, order, offer };
}

export async function attachProviderPayment(db: Db, orderId: string, providerPaymentId: string) {
  await db
    .update(s.orders)
    .set({ providerPaymentId, updatedAt: new Date() })
    .where(eq(s.orders.id, orderId));
}

/** An order as its buyer sees it, with the slug of the course it bought. Null for other people's orders. */
export async function getOrderForUser(db: Db, orderId: string, userId: string) {
  const [row] = await db
    .select({
      id: s.orders.id,
      status: s.orders.status,
      amountMinor: s.orders.amountMinor,
      currency: s.orders.currency,
      courseSlug: s.courses.slug,
    })
    .from(s.orders)
    .innerJoin(s.productItems, eq(s.productItems.productId, s.orders.productId))
    .innerJoin(s.courses, eq(s.courses.id, s.productItems.courseId))
    .where(and(eq(s.orders.id, orderId), eq(s.orders.userId, userId)))
    .limit(1);
  return row ? { ...row, currency: row.currency as Currency } : null;
}

export type ApplyResult =
  | "applied"
  | "duplicate"
  | "unknown-order"
  | "amount-mismatch"
  | "no-change";

/**
 * Apply a verified payment event exactly once. The event is recorded under its
 * provider event id first; a redelivery hits the unique key and changes nothing.
 * Access follows the order: granted when paid, withdrawn when refunded.
 */
export async function applyPaymentEvent(db: Db, provider: string, event: PaymentEvent): Promise<ApplyResult> {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(s.orders)
      .where(and(eq(s.orders.id, event.orderId), eq(s.orders.provider, provider)))
      .for("update");
    if (!order) return "unknown-order";
    if (order.amountMinor !== event.amountMinor || order.currency !== event.currency) return "amount-mismatch";

    const inserted = await tx
      .insert(s.payments)
      .values({
        orderId: order.id,
        provider,
        providerEventId: event.providerEventId,
        type: event.type,
        currency: event.currency,
        amountMinor: event.amountMinor,
      })
      .onConflictDoNothing({ target: [s.payments.provider, s.payments.providerEventId] })
      .returning({ id: s.payments.id });
    if (inserted.length === 0) return "duplicate";

    const courseIds = (
      await tx
        .select({ courseId: s.productItems.courseId })
        .from(s.productItems)
        .where(eq(s.productItems.productId, order.productId))
    ).map((r) => r.courseId);
    const now = new Date();

    if (event.type === "payment.succeeded") {
      if (order.status === "paid" || order.status === "refunded") return "no-change";
      await tx.update(s.orders).set({ status: "paid", paidAt: now, updatedAt: now }).where(eq(s.orders.id, order.id));
      // The buyer may have deleted their account meanwhile; the order is kept, nobody gets access.
      if (order.userId) {
        for (const courseId of courseIds) await grantAccess(tx, order.userId, courseId, "purchase", order.id);
      }
      return "applied";
    }

    if (event.type === "payment.failed") {
      if (order.status !== "pending") return "no-change";
      await tx.update(s.orders).set({ status: "failed", updatedAt: now }).where(eq(s.orders.id, order.id));
      return "applied";
    }

    // payment.refunded
    if (order.status !== "paid") return "no-change";
    await tx.update(s.orders).set({ status: "refunded", updatedAt: now }).where(eq(s.orders.id, order.id));
    await tx
      .update(s.enrollments)
      .set({ revokedAt: now, updatedAt: now })
      .where(and(eq(s.enrollments.orderId, order.id), isNull(s.enrollments.revokedAt)));
    return "applied";
  });
}

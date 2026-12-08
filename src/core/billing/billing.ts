import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Currency } from "@/config/regions/types";
import type { BillingInterval, SubscriptionSnapshot } from "@/core/providers/payment";
import * as s from "@/db/schema";

/**
 * Membership: one subscription plan unlocks every course. Content (courses),
 * commerce (the plan's product and prices) and access (subscriptions, passes)
 * stay separate tables; this module joins them.
 */

type Db = PostgresJsDatabase<typeof s>;

export const intervals: readonly BillingInterval[] = ["month", "year"];

export interface PlanPrice {
  id: string;
  market: string;
  currency: Currency;
  amountMinor: number;
  interval: BillingInterval;
}

/** The membership plan's product. Created by migration 0007; there is one. */
async function planProductId(db: Db): Promise<string | null> {
  const [row] = await db
    .select({ id: s.products.id })
    .from(s.products)
    .where(and(eq(s.products.type, "subscription"), eq(s.products.active, true)))
    .limit(1);
  return row?.id ?? null;
}

/** Active plan prices of every market, for the back office. */
export async function listPlanPrices(db: Db): Promise<PlanPrice[]> {
  const rows = await db
    .select({ id: s.prices.id, market: s.prices.market, currency: s.prices.currency, amountMinor: s.prices.amountMinor, interval: s.prices.interval })
    .from(s.prices)
    .innerJoin(s.products, eq(s.products.id, s.prices.productId))
    .where(and(eq(s.products.type, "subscription"), eq(s.products.active, true), eq(s.prices.active, true)));
  return rows.flatMap((r) => (r.interval === "once" ? [] : [{ ...r, currency: r.currency as Currency, interval: r.interval }]));
}

/**
 * The plan's prices in a market. A market without its own prices uses the
 * fallback market's (the region's default), so nobody is left unable to subscribe.
 */
export async function findPlanPrices(db: Db, market: string, fallbackMarket: string): Promise<Partial<Record<BillingInterval, PlanPrice>>> {
  const all = await listPlanPrices(db);
  const own = all.filter((p) => p.market === market);
  const chosen = own.length ? own : all.filter((p) => p.market === fallbackMarket);
  return Object.fromEntries(chosen.map((p) => [p.interval, p]));
}

/**
 * Set or remove the plan's price for a market and interval. A change is a new row
 * and the old one is only deactivated: subscriptions keep pointing at what they
 * signed up for, and existing subscribers keep their price.
 */
export async function setPlanPrice(
  db: Db,
  p: { market: string; currency: Currency; interval: BillingInterval; amountMinor: number | null },
): Promise<"changed" | "unchanged"> {
  return db.transaction(async (tx) => {
    const productId = await planProductId(tx as unknown as Db);
    if (!productId) throw new Error("The membership plan is missing; run the migrations");
    const [current] = await tx
      .select()
      .from(s.prices)
      .where(and(eq(s.prices.productId, productId), eq(s.prices.market, p.market), eq(s.prices.interval, p.interval), eq(s.prices.active, true)))
      .for("update");
    const unchanged = current ? current.amountMinor === p.amountMinor && current.currency === p.currency : p.amountMinor === null;
    if (unchanged) return "unchanged";
    const now = new Date();
    if (current) await tx.update(s.prices).set({ active: false, updatedAt: now }).where(eq(s.prices.id, current.id));
    if (p.amountMinor !== null) {
      await tx.insert(s.prices).values({ productId, market: p.market, currency: p.currency, amountMinor: p.amountMinor, interval: p.interval });
    }
    return "changed";
  });
}

/** A plan price by id, active or not (a webhook may name one that has since been replaced). */
export async function getPlanPrice(db: Db, priceId: string): Promise<PlanPrice | null> {
  if (!isUuid(priceId)) return null;
  const [row] = await db
    .select({ id: s.prices.id, market: s.prices.market, currency: s.prices.currency, amountMinor: s.prices.amountMinor, interval: s.prices.interval })
    .from(s.prices)
    .innerJoin(s.products, eq(s.products.id, s.prices.productId))
    .where(and(eq(s.prices.id, priceId), eq(s.products.type, "subscription")))
    .limit(1);
  if (!row || row.interval === "once") return null;
  return { ...row, currency: row.currency as Currency, interval: row.interval };
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => uuidPattern.test(value);

/**
 * Provider statuses that keep the courses open until the paid period ends.
 * past_due: a renewal failed and the provider is retrying; access stays meanwhile.
 */
export const accessStatuses = ["active", "trialing", "past_due"] as const;

export function subscriptionGivesAccess(sub: { status: string; currentPeriodEnd: Date }, now: Date): boolean {
  return (accessStatuses as readonly string[]).includes(sub.status) && sub.currentPeriodEnd > now;
}

export type Membership =
  | {
      kind: "subscription";
      interval: BillingInterval;
      status: string;
      endsAt: Date;
      /** True when it will not renew: access ends at endsAt. */
      cancelAtPeriodEnd: boolean;
    }
  /** endsAt null: a member forever (from a permanent redeem code). */
  | { kind: "pass"; endsAt: Date | null };

/**
 * What currently lets the person watch every course, if anything. A pass that never
 * ends wins (nothing to renew or pay), then a subscription, then a pass for a period.
 */
export async function getMembership(db: Db, userId: string, now = new Date()): Promise<Membership | null> {
  const [forever] = await db
    .select({ id: s.accessPasses.id })
    .from(s.accessPasses)
    .where(and(eq(s.accessPasses.userId, userId), isNull(s.accessPasses.endsAt)))
    .limit(1);
  if (forever) return { kind: "pass", endsAt: null };
  const [sub] = await db
    .select({
      status: s.subscriptions.status,
      endsAt: s.subscriptions.currentPeriodEnd,
      cancelAtPeriodEnd: s.subscriptions.cancelAtPeriodEnd,
      interval: s.prices.interval,
    })
    .from(s.subscriptions)
    .innerJoin(s.prices, eq(s.prices.id, s.subscriptions.priceId))
    .where(
      and(
        eq(s.subscriptions.userId, userId),
        inArray(s.subscriptions.status, [...accessStatuses]),
        gt(s.subscriptions.currentPeriodEnd, now),
      ),
    )
    .orderBy(desc(s.subscriptions.currentPeriodEnd))
    .limit(1);
  if (sub) {
    return {
      kind: "subscription",
      interval: sub.interval === "year" ? "year" : "month",
      status: sub.status,
      endsAt: sub.endsAt,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    };
  }
  const [pass] = await db
    .select({ endsAt: sql<Date>`max(${s.accessPasses.endsAt})`.mapWith(s.accessPasses.endsAt) })
    .from(s.accessPasses)
    .where(and(eq(s.accessPasses.userId, userId), gt(s.accessPasses.endsAt, now)));
  return pass?.endsAt ? { kind: "pass", endsAt: pass.endsAt } : null;
}

/** The person's customer at the provider, from their latest subscription, for the billing portal and new checkouts. */
export async function getBillingCustomerId(db: Db, userId: string, provider: string): Promise<string | null> {
  const [row] = await db
    .select({ customerId: s.subscriptions.providerCustomerId })
    .from(s.subscriptions)
    .where(and(eq(s.subscriptions.userId, userId), eq(s.subscriptions.provider, provider)))
    .orderBy(desc(s.subscriptions.createdAt))
    .limit(1);
  return row?.customerId ?? null;
}

/** Subscriptions still billing the person (to cancel when the account is deleted). */
export async function listBillingSubscriptions(db: Db, userId: string, provider: string): Promise<string[]> {
  const rows = await db
    .select({ id: s.subscriptions.providerSubscriptionId, status: s.subscriptions.status })
    .from(s.subscriptions)
    .where(and(eq(s.subscriptions.userId, userId), eq(s.subscriptions.provider, provider)));
  return rows.filter((r) => !["canceled", "incomplete_expired"].includes(r.status)).map((r) => r.id);
}

export type ApplySubscriptionResult = "applied" | "stale" | "unknown-price";

/**
 * Mirror a verified provider subscription state. Idempotent: the same state again
 * changes nothing, and a state older than the one stored (an event delivered late)
 * is ignored, so the row always follows the provider's latest state.
 */
export async function applySubscription(db: Db, provider: string, sub: SubscriptionSnapshot): Promise<ApplySubscriptionResult> {
  const price = sub.priceId ? await getPlanPrice(db, sub.priceId) : null;
  if (!price) return "unknown-price";
  // The person may have deleted their account meanwhile; the record is kept without them.
  const userId =
    sub.userId && isUuid(sub.userId) && (await db.query.users.findFirst({ columns: { id: true }, where: eq(s.users.id, sub.userId) }))
      ? sub.userId
      : null;
  const values = {
    userId,
    priceId: price.id,
    provider,
    providerSubscriptionId: sub.providerSubscriptionId,
    providerCustomerId: sub.providerCustomerId,
    status: sub.status,
    currentPeriodEnd: sub.currentPeriodEnd,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    providerUpdatedAt: sub.observedAt,
  };
  const written = await db
    .insert(s.subscriptions)
    .values(values)
    .onConflictDoUpdate({
      target: [s.subscriptions.provider, s.subscriptions.providerSubscriptionId],
      set: {
        // A row detached by account deletion stays detached.
        priceId: values.priceId,
        providerCustomerId: values.providerCustomerId,
        status: values.status,
        currentPeriodEnd: values.currentPeriodEnd,
        cancelAtPeriodEnd: values.cancelAtPeriodEnd,
        providerUpdatedAt: values.providerUpdatedAt,
        updatedAt: new Date(),
      },
      setWhere: sql`${s.subscriptions.providerUpdatedAt} <= excluded.provider_updated_at`,
    })
    .returning({ id: s.subscriptions.id });
  return written.length ? "applied" : "stale";
}

import { desc, eq, ilike, or, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Currency } from "@/config/regions/types";
import { accessStatuses } from "@/core/billing/billing";
import { escapeLike } from "@/core/catalog/translation";
import * as s from "@/db/schema";

/** Read-only back-office lists of accounts and subscriptions. Callers must have checked admin rights. */

type Db = PostgresJsDatabase<typeof s>;

export const PAGE_SIZE = 100;

const accessList = sql.raw(accessStatuses.map((v) => `'${v}'`).join(", "));

export async function listUsers(db: Db, search?: string) {
  const term = search?.trim();
  const pattern = term ? `%${escapeLike(term)}%` : null;
  return db
    .select({
      id: s.users.id,
      email: s.users.email,
      phone: s.users.phone,
      displayName: s.users.displayName,
      market: s.users.market,
      createdAt: s.users.createdAt,
      // Until when the person can watch every course, from a subscription or a redeem code. Null: not a member.
      memberUntil: sql<Date | null>`(select max(t.ends) from (
          select sub.current_period_end as ends from subscriptions sub
            where sub.user_id = users.id and sub.status in (${accessList}) and sub.current_period_end > now()
          union all
          select p.ends_at from access_passes p where p.user_id = users.id and p.ends_at > now()
        ) t)`.mapWith(s.subscriptions.currentPeriodEnd),
      // A pass without an end: member forever.
      memberForever: sql<boolean>`exists (select 1 from access_passes p where p.user_id = users.id and p.ends_at is null)`.mapWith(Boolean),
    })
    .from(s.users)
    .where(pattern ? or(ilike(s.users.email, pattern), ilike(s.users.displayName, pattern), ilike(s.users.phone, pattern)) : undefined)
    .orderBy(desc(s.users.createdAt))
    .limit(PAGE_SIZE);
}

/** Subscriptions, newest first, with the subscriber and the plan price they signed up at. */
export async function listSubscriptions(db: Db) {
  const rows = await db
    .select({
      id: s.subscriptions.id,
      createdAt: s.subscriptions.createdAt,
      status: s.subscriptions.status,
      currentPeriodEnd: s.subscriptions.currentPeriodEnd,
      cancelAtPeriodEnd: s.subscriptions.cancelAtPeriodEnd,
      providerSubscriptionId: s.subscriptions.providerSubscriptionId,
      interval: s.prices.interval,
      amountMinor: s.prices.amountMinor,
      currency: s.prices.currency,
      email: s.users.email,
      phone: s.users.phone,
    })
    .from(s.subscriptions)
    .innerJoin(s.prices, eq(s.prices.id, s.subscriptions.priceId))
    .leftJoin(s.users, eq(s.users.id, s.subscriptions.userId))
    .orderBy(desc(s.subscriptions.createdAt))
    .limit(PAGE_SIZE);
  return rows.map((r) => ({ ...r, currency: r.currency as Currency, subscriber: r.email ?? r.phone }));
}

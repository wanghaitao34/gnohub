import { desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Currency } from "@/config/regions/types";
import { escapeLike, pickTranslation } from "@/core/catalog/translation";
import * as s from "@/db/schema";

/** Read-only back-office lists of accounts and orders. Callers must have checked admin rights. */

type Db = PostgresJsDatabase<typeof s>;

export const PAGE_SIZE = 100;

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
      courses: sql<number>`(select count(*)::int from enrollments e where e.user_id = users.id and e.revoked_at is null)`,
      paidOrders: sql<number>`(select count(*)::int from orders o where o.user_id = users.id and o.status = 'paid')`,
    })
    .from(s.users)
    .where(pattern ? or(ilike(s.users.email, pattern), ilike(s.users.displayName, pattern), ilike(s.users.phone, pattern)) : undefined)
    .orderBy(desc(s.users.createdAt))
    .limit(PAGE_SIZE);
}

export type OrderStatus = (typeof s.orderStatus.enumValues)[number];

export async function listOrders(
  db: Db,
  { status, locale, fallbacks }: { status?: OrderStatus; locale: string; fallbacks: readonly string[] },
) {
  const rows = await db
    .select({
      id: s.orders.id,
      createdAt: s.orders.createdAt,
      paidAt: s.orders.paidAt,
      status: s.orders.status,
      amountMinor: s.orders.amountMinor,
      currency: s.orders.currency,
      market: s.orders.market,
      provider: s.orders.provider,
      providerPaymentId: s.orders.providerPaymentId,
      productId: s.orders.productId,
      email: s.users.email,
      phone: s.users.phone,
    })
    .from(s.orders)
    .leftJoin(s.users, eq(s.users.id, s.orders.userId))
    .where(status ? eq(s.orders.status, status) : undefined)
    .orderBy(desc(s.orders.createdAt))
    .limit(PAGE_SIZE);
  if (!rows.length) return [];

  // What was bought: the titles of the courses in each product.
  const productIds = [...new Set(rows.map((r) => r.productId))];
  const items = await db
    .select({ productId: s.productItems.productId, courseId: s.productItems.courseId, slug: s.courses.slug })
    .from(s.productItems)
    .innerJoin(s.courses, eq(s.courses.id, s.productItems.courseId))
    .where(inArray(s.productItems.productId, productIds));
  const courseIds = [...new Set(items.map((i) => i.courseId))];
  const translations = courseIds.length
    ? await db
        .select({ courseId: s.courseTranslations.courseId, locale: s.courseTranslations.locale, title: s.courseTranslations.title })
        .from(s.courseTranslations)
        .where(inArray(s.courseTranslations.courseId, courseIds))
    : [];
  const titleOf = (courseId: string, slug: string) =>
    pickTranslation(translations.filter((t) => t.courseId === courseId), locale, fallbacks)?.title ?? slug;

  return rows.map(({ productId, ...r }) => ({
    ...r,
    currency: r.currency as Currency,
    buyer: r.email ?? r.phone,
    courses: items.filter((i) => i.productId === productId).map((i) => titleOf(i.courseId, i.slug)),
  }));
}

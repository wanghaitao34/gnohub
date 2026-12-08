import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * Content (courses, chapters, lessons), commerce (products, prices) and access
 * (enrollments, later) are modelled separately so bundles, subscriptions and
 * team licences can be added without touching course content.
 * Display text lives in *_translations tables, one row per interface locale.
 *
 * Every table enables row level security with no policies: on Supabase this keeps
 * the public Data API (anon / authenticated roles) from reading or writing them.
 * The app connects as the database owner on the server, which RLS does not restrict.
 */

export const courseStatus = pgEnum("course_status", ["draft", "published"]);
export const courseLevel = pgEnum("course_level", ["beginner", "intermediate", "advanced"]);
export const courseCategory = pgEnum("course_category", ["ai", "programming", "design-product", "growth"]);
export const productType = pgEnum("product_type", ["course", "bundle", "subscription"]);
/** How often a price is charged: once (a course) or every month / year (a subscription). */
export const billingInterval = pgEnum("billing_interval", ["once", "month", "year"]);
export const orderStatus = pgEnum("order_status", ["pending", "paid", "failed", "refunded"]);
export const paymentEventType = pgEnum("payment_event_type", ["payment.succeeded", "payment.failed", "payment.refunded"]);
export const enrollmentSource = pgEnum("enrollment_source", ["purchase", "free"]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

export const courses = pgTable("courses", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  status: courseStatus("status").notNull().default("draft"),
  category: courseCategory("category").notNull(),
  level: courseLevel("level").notNull(),
  /** Language the course is taught in (BCP 47), independent of the interface locale. */
  courseLanguage: text("course_language").notNull(),
  instructorName: text("instructor_name").notNull(),
  /** Storage key of an uploaded cover; null uses the generated cover. */
  coverImageKey: text("cover_image_key"),
  featured: boolean("featured").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  ...timestamps,
}).enableRLS();

export const courseTranslations = pgTable(
  "course_translations",
  {
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull(),
    description: text("description").notNull(),
    instructorTitle: text("instructor_title").notNull(),
    /** "What you'll learn" bullet points. */
    outcomes: text("outcomes").array().notNull().default(sql`'{}'::text[]`),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.courseId, t.locale] })],
).enableRLS();

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("chapters_course_position").on(t.courseId, t.position)],
).enableRLS();

export const chapterTranslations = pgTable(
  "chapter_translations",
  {
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    title: text("title").notNull(),
  },
  (t) => [primaryKey({ columns: [t.chapterId, t.locale] })],
).enableRLS();

/**
 * A video held by the region's video provider (Cloudflare Stream on gnohub.com).
 * Only the provider's id is stored; playback always goes through a short-lived
 * credential issued after the server has checked access.
 */
export const videoAssets = pgTable(
  "video_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    providerAssetId: text("provider_asset_id").notNull(),
    durationSeconds: integer("duration_seconds"),
    ...timestamps,
  },
  (t) => [uniqueIndex("video_assets_provider_asset").on(t.provider, t.providerAssetId)],
).enableRLS();

export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    /** Free preview: playable without an enrollment. */
    isPreview: boolean("is_preview").notNull().default(false),
    /** Null until the lesson's video is uploaded. */
    videoAssetId: uuid("video_asset_id").references(() => videoAssets.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [uniqueIndex("lessons_chapter_position").on(t.chapterId, t.position)],
).enableRLS();

export const lessonTranslations = pgTable(
  "lesson_translations",
  {
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    title: text("title").notNull(),
  },
  (t) => [primaryKey({ columns: [t.lessonId, t.locale] })],
).enableRLS();

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: productType("type").notNull(),
  active: boolean("active").notNull().default(true),
  ...timestamps,
}).enableRLS();

export const productItems = pgTable(
  "product_items",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.courseId] }), index("product_items_course").on(t.courseId)],
).enableRLS();

/**
 * One active price per product, market and billing interval. A changed price is a
 * new row; the old one is deactivated, so records that point at it keep their terms.
 */
export const prices = pgTable(
  "prices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    market: text("market").notNull(),
    currency: text("currency").notNull(),
    /** Integer amount in the currency's minor unit (cents). 0 = free. */
    amountMinor: integer("amount_minor").notNull(),
    /** Optional struck-through reference price. */
    compareAtMinor: integer("compare_at_minor"),
    interval: billingInterval("interval").notNull().default("once"),
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("prices_one_active_per_market")
      .on(t.productId, t.market, t.interval)
      .where(sql`${t.active}`),
  ],
).enableRLS();

/**
 * A person with an account in this region's deployment. The id is the identity
 * provider's user id; credentials never live here. Personal data stays in the
 * region's own database and is removed when the account is deleted.
 * Interface locale and market are separate preferences: neither implies the other.
 */
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  email: text("email"),
  phone: text("phone"),
  displayName: text("display_name"),
  locale: text("locale").notNull(),
  market: text("market").notNull(),
  ...timestamps,
}).enableRLS();

/**
 * A purchase of one product at the price and currency of the buyer's market,
 * copied at order time so later price changes never alter it. Orders are
 * financial records: deleting an account detaches them (user_id becomes null)
 * instead of deleting them.
 */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    priceId: uuid("price_id")
      .notNull()
      .references(() => prices.id, { onDelete: "restrict" }),
    market: text("market").notNull(),
    currency: text("currency").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    status: orderStatus("status").notNull().default("pending"),
    /** Payment provider (e.g. stripe) and its id for the checkout attempt. */
    provider: text("provider").notNull(),
    providerPaymentId: text("provider_payment_id"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("orders_user").on(t.userId)],
).enableRLS();

/**
 * Verified payment provider events, one row per provider event id. The unique
 * key makes webhook handling idempotent: a redelivered event is recorded once.
 */
export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    provider: text("provider").notNull(),
    providerEventId: text("provider_event_id").notNull(),
    type: paymentEventType("type").notNull(),
    currency: text("currency").notNull(),
    amountMinor: integer("amount_minor").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("payments_provider_event").on(t.provider, t.providerEventId)],
).enableRLS();

/** Access: which user may study which course, and why. Removed with the account. */
export const enrollments = pgTable(
  "enrollments",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    source: enrollmentSource("source").notNull(),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    /** Set when access is withdrawn, e.g. after a refund. */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] })],
).enableRLS();

/**
 * A recurring subscription held at the payment provider (Stripe Billing on gnohub.com).
 * The provider is the source of truth; this row mirrors its latest state from signed
 * webhooks. `providerUpdatedAt` is the time of the event the row was written from, so
 * an older event delivered late never overwrites a newer state. Like orders, it is a
 * financial record: deleting the account detaches it instead of deleting it.
 */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    priceId: uuid("price_id")
      .notNull()
      .references(() => prices.id, { onDelete: "restrict" }),
    provider: text("provider").notNull(),
    providerSubscriptionId: text("provider_subscription_id").notNull(),
    providerCustomerId: text("provider_customer_id"),
    /** The provider's status, e.g. active, trialing, past_due, canceled. */
    status: text("status").notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    providerUpdatedAt: timestamp("provider_updated_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("subscriptions_provider_subscription").on(t.provider, t.providerSubscriptionId),
    index("subscriptions_user").on(t.userId),
  ],
).enableRLS();

/**
 * Codes that give free membership for a number of months, or forever when `months`
 * is null (gifts, partners, giveaways).
 * Stored normalized (upper case, no spaces). Discounts on paid plans are coupons at
 * the payment provider instead.
 */
export const redeemCodes = pgTable("redeem_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  /** Null: the membership never ends. */
  months: integer("months"),
  maxRedemptions: integer("max_redemptions").notNull().default(1),
  redemptionCount: integer("redemption_count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
  note: text("note"),
  ...timestamps,
}).enableRLS();

/** Free membership for a period, or forever when `endsAt` is null, e.g. from a redeem code. Removed with the account. */
export const accessPasses = pgTable(
  "access_passes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    redeemCodeId: uuid("redeem_code_id").references(() => redeemCodes.id, { onDelete: "set null" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("access_passes_user").on(t.userId),
    // One redemption of a code per person.
    uniqueIndex("access_passes_code_user").on(t.redeemCodeId, t.userId),
  ],
).enableRLS();

/**
 * Where a person is in each lesson: the last position reached and, once they have
 * watched (nearly) all of it, when they finished. One row per person and lesson,
 * written while they watch. Personal data: removed with the account.
 */
export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    positionSeconds: integer("position_seconds").notNull().default(0),
    /** Set once and kept, even if the lesson is watched again from the start. */
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] }), index("lesson_progress_user_updated").on(t.userId, t.updatedAt)],
).enableRLS();

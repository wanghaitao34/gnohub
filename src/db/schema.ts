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
 */

export const courseStatus = pgEnum("course_status", ["draft", "published"]);
export const courseLevel = pgEnum("course_level", ["beginner", "intermediate", "advanced"]);
export const courseCategory = pgEnum("course_category", ["ai", "programming", "design-product", "growth"]);
export const productType = pgEnum("product_type", ["course", "bundle"]);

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
});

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
);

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
);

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
);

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
    ...timestamps,
  },
  (t) => [uniqueIndex("lessons_chapter_position").on(t.chapterId, t.position)],
);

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
);

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: productType("type").notNull(),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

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
);

/**
 * One active price per product and market. A course is listed in a market only
 * when one of its single-course products has an active price there.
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
    active: boolean("active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("prices_one_active_per_market")
      .on(t.productId, t.market)
      .where(sql`${t.active}`),
  ],
);

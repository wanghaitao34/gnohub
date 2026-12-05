import { and, asc, desc, eq, exists, ilike, inArray, or, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Currency } from "@/config/regions/types";
import * as s from "@/db/schema";
import { escapeLike, pickTranslation } from "./translation";
import type { CatalogQuery, ChapterOutline, CourseDetail, CourseSummary } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PostgresJsDatabase<any>;

/** Courses are listed in a market only when a single-course product has an active price there. */
function priceJoin(market: string) {
  return and(
    eq(s.productItems.courseId, s.courses.id),
    eq(s.products.id, s.productItems.productId),
    eq(s.products.type, "course"),
    eq(s.products.active, true),
    eq(s.prices.productId, s.products.id),
    eq(s.prices.market, market),
    eq(s.prices.active, true),
  );
}

const lessonStats = (db: Db) =>
  db
    .select({
      courseId: s.chapters.courseId,
      lessonCount: sql<number>`count(${s.lessons.id})::int`.as("lesson_count"),
      durationSeconds: sql<number>`coalesce(sum(${s.lessons.durationSeconds}), 0)::int`.as("duration_seconds"),
    })
    .from(s.chapters)
    .innerJoin(s.lessons, eq(s.lessons.chapterId, s.chapters.id))
    .groupBy(s.chapters.courseId)
    .as("lesson_stats");

async function loadSummaries(
  db: Db,
  q: CatalogQuery,
  fallbacks: readonly string[],
  extra?: ReturnType<typeof and>,
): Promise<CourseSummary[]> {
  const stats = lessonStats(db);
  const term = q.search?.trim();
  const pattern = term ? `%${escapeLike(term)}%` : null;

  const rows = await db
    .select({
      id: s.courses.id,
      slug: s.courses.slug,
      category: s.courses.category,
      level: s.courses.level,
      courseLanguage: s.courses.courseLanguage,
      instructorName: s.courses.instructorName,
      featured: s.courses.featured,
      lessonCount: sql<number>`coalesce(${stats.lessonCount}, 0)`,
      durationSeconds: sql<number>`coalesce(${stats.durationSeconds}, 0)`,
      amountMinor: s.prices.amountMinor,
      compareAtMinor: s.prices.compareAtMinor,
      currency: s.prices.currency,
    })
    .from(s.courses)
    .innerJoin(s.productItems, eq(s.productItems.courseId, s.courses.id))
    .innerJoin(s.products, eq(s.products.id, s.productItems.productId))
    .innerJoin(s.prices, priceJoin(q.market))
    .leftJoin(stats, eq(stats.courseId, s.courses.id))
    .where(
      and(
        eq(s.courses.status, "published"),
        q.category ? eq(s.courses.category, q.category) : undefined,
        q.featuredOnly ? eq(s.courses.featured, true) : undefined,
        pattern
          ? or(
              ilike(s.courses.instructorName, pattern),
              // Match in any language: people often search in a language other than the UI's.
              exists(
                db
                  .select({ one: sql`1` })
                  .from(s.courseTranslations)
                  .where(
                    and(
                      eq(s.courseTranslations.courseId, s.courses.id),
                      or(ilike(s.courseTranslations.title, pattern), ilike(s.courseTranslations.subtitle, pattern)),
                    ),
                  ),
              ),
            )
          : undefined,
        extra,
      ),
    )
    .orderBy(desc(s.courses.featured), desc(s.courses.publishedAt), asc(s.courses.slug))
    .limit(q.limit ?? 100);

  if (rows.length === 0) return [];

  const translations = await db
    .select()
    .from(s.courseTranslations)
    .where(inArray(s.courseTranslations.courseId, rows.map((r) => r.id)));

  return rows.map((r) => {
    const t = pickTranslation(translations.filter((x) => x.courseId === r.id), q.locale, fallbacks);
    return {
      id: r.id,
      slug: r.slug,
      category: r.category,
      level: r.level,
      courseLanguage: r.courseLanguage,
      instructorName: r.instructorName,
      featured: r.featured,
      title: t?.title ?? r.slug,
      subtitle: t?.subtitle ?? "",
      lessonCount: Number(r.lessonCount),
      durationSeconds: Number(r.durationSeconds),
      price: {
        amountMinor: r.amountMinor,
        compareAtMinor: r.compareAtMinor,
        currency: r.currency as Currency,
      },
    };
  });
}

export function listCourses(db: Db, q: CatalogQuery, fallbacks: readonly string[] = []) {
  return loadSummaries(db, q, fallbacks);
}

export async function getCourseBySlug(
  db: Db,
  slug: string,
  q: Pick<CatalogQuery, "locale" | "market">,
  fallbacks: readonly string[] = [],
): Promise<CourseDetail | null> {
  const [summary] = await loadSummaries(db, { ...q, limit: 1 }, fallbacks, eq(s.courses.slug, slug));
  if (!summary) return null;

  const [translations, chapterRows, chapterTr, lessonRows] = await Promise.all([
    db.select().from(s.courseTranslations).where(eq(s.courseTranslations.courseId, summary.id)),
    db.select().from(s.chapters).where(eq(s.chapters.courseId, summary.id)).orderBy(asc(s.chapters.position)),
    db
      .select({ chapterId: s.chapterTranslations.chapterId, locale: s.chapterTranslations.locale, title: s.chapterTranslations.title })
      .from(s.chapterTranslations)
      .innerJoin(s.chapters, eq(s.chapters.id, s.chapterTranslations.chapterId))
      .where(eq(s.chapters.courseId, summary.id)),
    db
      .select({ lesson: s.lessons })
      .from(s.lessons)
      .innerJoin(s.chapters, eq(s.chapters.id, s.lessons.chapterId))
      .where(eq(s.chapters.courseId, summary.id))
      .orderBy(asc(s.lessons.position)),
  ]);

  const lessonIds = lessonRows.map((r) => r.lesson.id);
  const lessonTr = lessonIds.length
    ? await db.select().from(s.lessonTranslations).where(inArray(s.lessonTranslations.lessonId, lessonIds))
    : [];

  const t = pickTranslation(translations, q.locale, fallbacks);
  const chapters: ChapterOutline[] = chapterRows.map((c) => ({
    id: c.id,
    title: pickTranslation(chapterTr.filter((x) => x.chapterId === c.id), q.locale, fallbacks)?.title ?? "",
    lessons: lessonRows
      .filter((r) => r.lesson.chapterId === c.id)
      .map(({ lesson }) => ({
        id: lesson.id,
        title: pickTranslation(lessonTr.filter((x) => x.lessonId === lesson.id), q.locale, fallbacks)?.title ?? "",
        durationSeconds: lesson.durationSeconds,
        isPreview: lesson.isPreview,
      })),
  }));

  return {
    ...summary,
    description: t?.description ?? "",
    instructorTitle: t?.instructorTitle ?? "",
    outcomes: t?.outcomes ?? [],
    chapters,
  };
}

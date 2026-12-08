import { and, asc, count, desc, eq, gt, inArray, lt, max, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { Currency, Locale } from "@/config/regions/types";
import { pickTranslation } from "@/core/catalog/translation";
import * as s from "@/db/schema";
import type { CourseInput } from "./input";

/**
 * Back-office reads and writes for course content and prices. Callers must have
 * checked that the current user is an admin. Drafts are included everywhere.
 */

type Db = PostgresJsDatabase<typeof s>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export type AdminCourseRow = {
  id: string;
  slug: string;
  status: "draft" | "published";
  title: string;
  lessonCount: number;
  price: { amountMinor: number; currency: Currency } | null;
  updatedAt: Date;
};

export async function listCourses(db: Db, locale: string, market: string, fallbacks: readonly string[]): Promise<AdminCourseRow[]> {
  const rows = await db
    .select({
      id: s.courses.id,
      slug: s.courses.slug,
      status: s.courses.status,
      updatedAt: s.courses.updatedAt,
      lessonCount: sql<number>`(select count(*)::int from lessons l join chapters ch on ch.id = l.chapter_id where ch.course_id = courses.id)`,
    })
    .from(s.courses)
    .orderBy(desc(s.courses.updatedAt));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [translations, prices] = await Promise.all([
    db.select().from(s.courseTranslations).where(inArray(s.courseTranslations.courseId, ids)),
    db
      .select({ courseId: s.productItems.courseId, amountMinor: s.prices.amountMinor, currency: s.prices.currency })
      .from(s.productItems)
      .innerJoin(s.products, and(eq(s.products.id, s.productItems.productId), eq(s.products.type, "course")))
      .innerJoin(s.prices, and(eq(s.prices.productId, s.products.id), eq(s.prices.market, market), eq(s.prices.active, true)))
      .where(inArray(s.productItems.courseId, ids)),
  ]);
  return rows.map((r) => {
    const price = prices.find((p) => p.courseId === r.id);
    return {
      ...r,
      lessonCount: Number(r.lessonCount),
      title: pickTranslation(translations.filter((t) => t.courseId === r.id), locale, fallbacks)?.title ?? r.slug,
      price: price ? { amountMinor: price.amountMinor, currency: price.currency as Currency } : null,
    };
  });
}

export type AdminLesson = {
  id: string;
  position: number;
  durationSeconds: number;
  isPreview: boolean;
  videoId: string | null;
  titles: Record<string, string>;
};
export type AdminChapter = { id: string; position: number; titles: Record<string, string>; lessons: AdminLesson[] };

export async function getCourse(db: Db, courseId: string) {
  const course = await db.query.courses.findFirst({ where: eq(s.courses.id, courseId) });
  if (!course) return null;
  const [translations, product, chapterRows, lessonRows] = await Promise.all([
    db.select().from(s.courseTranslations).where(eq(s.courseTranslations.courseId, courseId)),
    courseProductId(db, courseId),
    db.select().from(s.chapters).where(eq(s.chapters.courseId, courseId)).orderBy(asc(s.chapters.position)),
    db
      .select({ lesson: s.lessons, videoId: s.videoAssets.providerAssetId })
      .from(s.lessons)
      .innerJoin(s.chapters, eq(s.chapters.id, s.lessons.chapterId))
      .leftJoin(s.videoAssets, eq(s.videoAssets.id, s.lessons.videoAssetId))
      .where(eq(s.chapters.courseId, courseId))
      .orderBy(asc(s.lessons.position)),
  ]);
  const chapterIds = chapterRows.map((c) => c.id);
  const lessonIds = lessonRows.map((r) => r.lesson.id);
  const [chapterTr, lessonTr, prices] = await Promise.all([
    chapterIds.length ? db.select().from(s.chapterTranslations).where(inArray(s.chapterTranslations.chapterId, chapterIds)) : [],
    lessonIds.length ? db.select().from(s.lessonTranslations).where(inArray(s.lessonTranslations.lessonId, lessonIds)) : [],
    product ? db.select().from(s.prices).where(and(eq(s.prices.productId, product), eq(s.prices.active, true))) : [],
  ]);
  const titlesOf = (rows: { locale: string; title: string }[]) => Object.fromEntries(rows.map((r) => [r.locale, r.title]));

  const chapters: AdminChapter[] = chapterRows.map((c) => ({
    id: c.id,
    position: c.position,
    titles: titlesOf(chapterTr.filter((t) => t.chapterId === c.id)),
    lessons: lessonRows
      .filter((r) => r.lesson.chapterId === c.id)
      .map(({ lesson, videoId }) => ({
        id: lesson.id,
        position: lesson.position,
        durationSeconds: lesson.durationSeconds,
        isPreview: lesson.isPreview,
        videoId,
        titles: titlesOf(lessonTr.filter((t) => t.lessonId === lesson.id)),
      })),
  }));

  return {
    course,
    texts: Object.fromEntries(translations.map((t) => [t.locale, t])),
    prices: Object.fromEntries(prices.map((p) => [p.market, p])),
    chapters,
  };
}

/** The course's own single-course product (every course has one, created with the course). */
async function courseProductId(db: Db | Tx, courseId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: s.products.id })
    .from(s.productItems)
    .innerJoin(s.products, eq(s.products.id, s.productItems.productId))
    .where(and(eq(s.productItems.courseId, courseId), eq(s.products.type, "course")))
    .limit(1);
  return row?.id ?? null;
}

const isUniqueViolation = (e: unknown) =>
  typeof e === "object" && e !== null && ((e as { code?: string }).code ?? (e as { cause?: { code?: string } }).cause?.code) === "23505";

export type CreateCourseInput = Pick<CourseInput, "slug" | "category" | "level" | "courseLanguage" | "instructorName"> & {
  locale: Locale;
  title: string;
};

/** A new draft course with its single-course product, not on sale until a price is set. */
export async function createCourse(db: Db, input: CreateCourseInput): Promise<{ ok: true; id: string } | { ok: false; error: "slug-taken" }> {
  try {
    const id = await db.transaction(async (tx) => {
      const [course] = await tx
        .insert(s.courses)
        .values({
          slug: input.slug,
          status: "draft",
          category: input.category,
          level: input.level,
          courseLanguage: input.courseLanguage,
          instructorName: input.instructorName,
        })
        .returning({ id: s.courses.id });
      await tx.insert(s.courseTranslations).values({
        courseId: course.id,
        locale: input.locale,
        title: input.title,
        subtitle: "",
        description: "",
        instructorTitle: "",
      });
      const [product] = await tx.insert(s.products).values({ type: "course" }).returning({ id: s.products.id });
      await tx.insert(s.productItems).values({ productId: product.id, courseId: course.id });
      return course.id;
    });
    return { ok: true, id };
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: "slug-taken" };
    throw e;
  }
}

/** Save the course form: settings, text per locale and price per market. Returns the old and new slug. */
export async function updateCourse(
  db: Db,
  courseId: string,
  input: CourseInput,
): Promise<{ ok: true; slugs: string[] } | { ok: false; error: "slug-taken" | "not-found" }> {
  try {
    return await db.transaction(async (tx) => {
      const before = await tx.query.courses.findFirst({ where: eq(s.courses.id, courseId) });
      if (!before) return { ok: false as const, error: "not-found" as const };
      const now = new Date();
      await tx
        .update(s.courses)
        .set({
          slug: input.slug,
          status: input.status,
          category: input.category,
          level: input.level,
          courseLanguage: input.courseLanguage,
          instructorName: input.instructorName,
          featured: input.featured,
          // First publication date stays, so "newest" ordering does not jump on later edits.
          publishedAt: input.status === "published" ? (before.publishedAt ?? now) : before.publishedAt,
          updatedAt: now,
        })
        .where(eq(s.courses.id, courseId));

      for (const [locale, text] of Object.entries(input.texts)) {
        const key = and(eq(s.courseTranslations.courseId, courseId), eq(s.courseTranslations.locale, locale));
        if (!text) {
          await tx.delete(s.courseTranslations).where(key);
          continue;
        }
        await tx
          .insert(s.courseTranslations)
          .values({ courseId, locale, ...text })
          .onConflictDoUpdate({ target: [s.courseTranslations.courseId, s.courseTranslations.locale], set: { ...text, updatedAt: now } });
      }

      let productId = await courseProductId(tx, courseId);
      if (!productId) {
        [{ id: productId }] = await tx.insert(s.products).values({ type: "course" }).returning({ id: s.products.id });
        await tx.insert(s.productItems).values({ productId, courseId });
      }
      for (const price of input.prices) await setPrice(tx, productId, price);

      return { ok: true as const, slugs: [...new Set([before.slug, input.slug])] };
    });
  } catch (e) {
    if (isUniqueViolation(e)) return { ok: false, error: "slug-taken" };
    throw e;
  }
}

/**
 * Orders keep a reference to the price they were bought at, so a changed price
 * is a new row and the old one is only deactivated, never edited.
 */
async function setPrice(tx: Tx, productId: string, p: CourseInput["prices"][number]) {
  const [current] = await tx
    .select()
    .from(s.prices)
    .where(and(eq(s.prices.productId, productId), eq(s.prices.market, p.market), eq(s.prices.active, true)));
  const unchanged = current
    ? current.amountMinor === p.amountMinor && current.compareAtMinor === p.compareAtMinor && current.currency === p.currency
    : p.amountMinor === null;
  if (unchanged) return;
  if (current) {
    await tx.update(s.prices).set({ active: false, updatedAt: new Date() }).where(eq(s.prices.id, current.id));
  }
  if (p.amountMinor !== null) {
    await tx.insert(s.prices).values({
      productId,
      market: p.market,
      currency: p.currency,
      amountMinor: p.amountMinor,
      compareAtMinor: p.compareAtMinor,
    });
  }
}

type Titles = Partial<Record<string, string | null>>;

/** Upsert the non-empty titles and remove the empty ones (the site then falls back to another language). */
async function saveTitles(tx: Tx, kind: "chapter" | "lesson", id: string, titles: Titles) {
  for (const [locale, title] of Object.entries(titles)) {
    if (kind === "chapter") {
      const t = s.chapterTranslations;
      if (!title) await tx.delete(t).where(and(eq(t.chapterId, id), eq(t.locale, locale)));
      else await tx.insert(t).values({ chapterId: id, locale, title }).onConflictDoUpdate({ target: [t.chapterId, t.locale], set: { title } });
    } else {
      const t = s.lessonTranslations;
      if (!title) await tx.delete(t).where(and(eq(t.lessonId, id), eq(t.locale, locale)));
      else await tx.insert(t).values({ lessonId: id, locale, title }).onConflictDoUpdate({ target: [t.lessonId, t.locale], set: { title } });
    }
  }
}

async function touchCourse(tx: Db | Tx, courseId: string) {
  await tx.update(s.courses).set({ updatedAt: new Date() }).where(eq(s.courses.id, courseId));
}

export async function addChapter(db: Db, courseId: string, titles: Titles): Promise<string> {
  return db.transaction(async (tx) => {
    const [{ last }] = await tx.select({ last: max(s.chapters.position) }).from(s.chapters).where(eq(s.chapters.courseId, courseId));
    const [chapter] = await tx
      .insert(s.chapters)
      .values({ courseId, position: (last ?? 0) + 1 })
      .returning({ id: s.chapters.id });
    await saveTitles(tx, "chapter", chapter.id, titles);
    await touchCourse(tx, courseId);
    return chapter.id;
  });
}

export async function renameChapter(db: Db, chapterId: string, titles: Titles) {
  await db.transaction(async (tx) => {
    const chapter = await tx.query.chapters.findFirst({ where: eq(s.chapters.id, chapterId) });
    if (!chapter) return;
    await saveTitles(tx, "chapter", chapterId, titles);
    await touchCourse(tx, chapter.courseId);
  });
}

/** Only empty chapters can be deleted, so lessons are never removed by accident. */
export async function deleteChapter(db: Db, chapterId: string): Promise<"ok" | "not-empty"> {
  return db.transaction(async (tx) => {
    const chapter = await tx.query.chapters.findFirst({ where: eq(s.chapters.id, chapterId) });
    if (!chapter) return "ok";
    const [{ n }] = await tx.select({ n: count() }).from(s.lessons).where(eq(s.lessons.chapterId, chapterId));
    if (n > 0) return "not-empty";
    await tx.delete(s.chapters).where(eq(s.chapters.id, chapterId));
    await touchCourse(tx, chapter.courseId);
    return "ok";
  });
}

/**
 * Swap with the neighbour above (-1) or below (+1). Positions are unique per
 * parent, so one row parks at a temporary negative position during the swap.
 */
export async function moveChapter(db: Db, chapterId: string, direction: -1 | 1) {
  await db.transaction(async (tx) => {
    const chapter = await tx.query.chapters.findFirst({ where: eq(s.chapters.id, chapterId) });
    if (!chapter) return;
    const [neighbour] = await tx
      .select()
      .from(s.chapters)
      .where(
        and(
          eq(s.chapters.courseId, chapter.courseId),
          direction < 0 ? lt(s.chapters.position, chapter.position) : gt(s.chapters.position, chapter.position),
        ),
      )
      .orderBy(direction < 0 ? desc(s.chapters.position) : asc(s.chapters.position))
      .limit(1);
    if (!neighbour) return;
    await tx.update(s.chapters).set({ position: -1 }).where(eq(s.chapters.id, chapter.id));
    await tx.update(s.chapters).set({ position: chapter.position }).where(eq(s.chapters.id, neighbour.id));
    await tx.update(s.chapters).set({ position: neighbour.position }).where(eq(s.chapters.id, chapter.id));
    await touchCourse(tx, chapter.courseId);
  });
}

async function courseOfChapter(tx: Db | Tx, chapterId: string) {
  const chapter = await tx.query.chapters.findFirst({ columns: { courseId: true }, where: eq(s.chapters.id, chapterId) });
  return chapter?.courseId ?? null;
}

export async function addLesson(db: Db, chapterId: string, titles: Titles): Promise<string | null> {
  return db.transaction(async (tx) => {
    const courseId = await courseOfChapter(tx, chapterId);
    if (!courseId) return null;
    const [{ last }] = await tx.select({ last: max(s.lessons.position) }).from(s.lessons).where(eq(s.lessons.chapterId, chapterId));
    const [lesson] = await tx
      .insert(s.lessons)
      .values({ chapterId, position: (last ?? 0) + 1 })
      .returning({ id: s.lessons.id });
    await saveTitles(tx, "lesson", lesson.id, titles);
    await touchCourse(tx, courseId);
    return lesson.id;
  });
}

export type LessonInput = { titles: Titles; durationSeconds: number; isPreview: boolean; videoId: string | null };

/** Save a lesson. The video is referenced by the region's video provider id; the asset row is created on first use. */
export async function updateLesson(db: Db, lessonId: string, input: LessonInput, videoProvider: string) {
  await db.transaction(async (tx) => {
    const lesson = await tx.query.lessons.findFirst({ where: eq(s.lessons.id, lessonId) });
    if (!lesson) return;
    let videoAssetId: string | null = null;
    if (input.videoId) {
      const [asset] = await tx
        .insert(s.videoAssets)
        .values({ provider: videoProvider, providerAssetId: input.videoId })
        .onConflictDoUpdate({
          target: [s.videoAssets.provider, s.videoAssets.providerAssetId],
          set: { updatedAt: new Date() },
        })
        .returning({ id: s.videoAssets.id });
      videoAssetId = asset.id;
    }
    await tx
      .update(s.lessons)
      .set({ durationSeconds: input.durationSeconds, isPreview: input.isPreview, videoAssetId, updatedAt: new Date() })
      .where(eq(s.lessons.id, lessonId));
    await saveTitles(tx, "lesson", lessonId, input.titles);
    const courseId = await courseOfChapter(tx, lesson.chapterId);
    if (courseId) await touchCourse(tx, courseId);
  });
}

export async function deleteLesson(db: Db, lessonId: string) {
  await db.transaction(async (tx) => {
    const lesson = await tx.query.lessons.findFirst({ where: eq(s.lessons.id, lessonId) });
    if (!lesson) return;
    await tx.delete(s.lessons).where(eq(s.lessons.id, lessonId));
    const courseId = await courseOfChapter(tx, lesson.chapterId);
    if (courseId) await touchCourse(tx, courseId);
  });
}

/** Swap with the neighbouring lesson in the same chapter. */
export async function moveLesson(db: Db, lessonId: string, direction: -1 | 1) {
  await db.transaction(async (tx) => {
    const lesson = await tx.query.lessons.findFirst({ where: eq(s.lessons.id, lessonId) });
    if (!lesson) return;
    const [neighbour] = await tx
      .select()
      .from(s.lessons)
      .where(
        and(
          eq(s.lessons.chapterId, lesson.chapterId),
          direction < 0 ? lt(s.lessons.position, lesson.position) : gt(s.lessons.position, lesson.position),
        ),
      )
      .orderBy(direction < 0 ? desc(s.lessons.position) : asc(s.lessons.position))
      .limit(1);
    if (!neighbour) return;
    await tx.update(s.lessons).set({ position: -1 }).where(eq(s.lessons.id, lesson.id));
    await tx.update(s.lessons).set({ position: lesson.position }).where(eq(s.lessons.id, neighbour.id));
    await tx.update(s.lessons).set({ position: neighbour.position }).where(eq(s.lessons.id, lesson.id));
    const courseId = await courseOfChapter(tx, lesson.chapterId);
    if (courseId) await touchCourse(tx, courseId);
  });
}

// Replaces the catalog with SAMPLE data. Development and CI only. Usage: npm run db:seed
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "../src/db/schema.ts";
import { marketRates, seedCourses } from "./seed-data.mts";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const toSeconds = (mmss: string) => {
  const [m, sec] = mmss.split(":").map(Number);
  return m * 60 + sec;
};
const convert = (usdMinor: number, rate: number) => Math.round((usdMinor * rate) / 100) * 100;

const client = postgres(url, { max: 1, prepare: false });
const db = drizzle(client);

await db.transaction(async (tx) => {
  // Development data only: test orders reference prices and products.
  await tx.delete(s.payments);
  await tx.delete(s.orders);
  await tx.delete(s.prices);
  await tx.delete(s.productItems);
  await tx.delete(s.products);
  await tx.delete(s.courses); // cascades to translations, chapters, lessons

  for (const c of seedCourses) {
    const [course] = await tx
      .insert(s.courses)
      .values({
        slug: c.slug,
        status: "published",
        category: c.category,
        level: c.level,
        courseLanguage: c.courseLanguage,
        instructorName: c.instructorName,
        featured: c.featured ?? false,
        publishedAt: new Date(),
      })
      .returning({ id: s.courses.id });

    await tx.insert(s.courseTranslations).values([
      { courseId: course.id, locale: "en", ...c.en },
      { courseId: course.id, locale: "zh-CN", ...c.zh },
    ]);

    for (const [ci, ch] of c.chapters.entries()) {
      const [chapter] = await tx
        .insert(s.chapters)
        .values({ courseId: course.id, position: ci })
        .returning({ id: s.chapters.id });
      await tx.insert(s.chapterTranslations).values([
        { chapterId: chapter.id, locale: "en", title: ch.en },
        { chapterId: chapter.id, locale: "zh-CN", title: ch.zh },
      ]);
      for (const [li, [en, zh, duration, preview]] of ch.lessons.entries()) {
        const [lesson] = await tx
          .insert(s.lessons)
          .values({
            chapterId: chapter.id,
            position: li,
            durationSeconds: toSeconds(duration),
            isPreview: preview ?? false,
          })
          .returning({ id: s.lessons.id });
        await tx.insert(s.lessonTranslations).values([
          { lessonId: lesson.id, locale: "en", title: en },
          { lessonId: lesson.id, locale: "zh-CN", title: zh },
        ]);
      }
    }

    const [product] = await tx.insert(s.products).values({ type: "course" }).returning({ id: s.products.id });
    await tx.insert(s.productItems).values({ productId: product.id, courseId: course.id });
    await tx.insert(s.prices).values(
      marketRates.map((m) => ({
        productId: product.id,
        market: m.market,
        currency: m.currency,
        amountMinor: convert(c.usd, m.rate),
        compareAtMinor: c.usdCompareAt ? convert(c.usdCompareAt, m.rate) : null,
      })),
    );
  }
});

await client.end();
console.log(`Seeded ${seedCourses.length} sample courses`);

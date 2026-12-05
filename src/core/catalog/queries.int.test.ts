/**
 * Integration tests against a real PostgreSQL database with the sample seed loaded
 * (npm run db:migrate && npm run db:seed). CI provides one; locally they are skipped
 * when DATABASE_URL is not set.
 */
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { getCourseBySlug, listCourses } from "./queries";

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("catalog queries", () => {
  const client = postgres(url ?? "", { max: 2 });
  const db = drizzle(client);
  afterAll(() => client.end());

  it("lists published courses with the market's price and currency", async () => {
    const intl = await listCourses(db, { locale: "en", market: "INTL" });
    const hk = await listCourses(db, { locale: "en", market: "HK" });
    expect(intl.length).toBe(9);
    expect(intl.every((c) => c.price.currency === "USD")).toBe(true);
    expect(hk.every((c) => c.price.currency === "HKD")).toBe(true);
  });

  it("does not list courses in a market without a price", async () => {
    expect(await listCourses(db, { locale: "en", market: "JP" })).toEqual([]);
  });

  it("uses the interface locale for titles", async () => {
    const [en] = await listCourses(db, { locale: "en", market: "INTL", search: "python" });
    const [zh] = await listCourses(db, { locale: "zh-CN", market: "INTL", search: "python" });
    expect(en.title).toBe("Python for Data Analysis");
    expect(zh.title).toBe("Python 数据分析入门");
  });

  it("searches across languages and instructor names, case-insensitively", async () => {
    expect((await listCourses(db, { locale: "en", market: "INTL", search: "提示词" }))[0]?.slug).toBe(
      "ai-prompting-in-practice",
    );
    const byInstructor = await listCourses(db, { locale: "en", market: "INTL", search: "lin jia" });
    expect(byInstructor.map((c) => c.slug).sort()).toEqual(["python-data-analysis", "react-in-practice"]);
    expect(await listCourses(db, { locale: "en", market: "INTL", search: "%" })).toEqual([]);
  });

  it("filters by category and featured", async () => {
    const growth = await listCourses(db, { locale: "en", market: "INTL", category: "growth" });
    expect(growth.every((c) => c.category === "growth")).toBe(true);
    const featured = await listCourses(db, { locale: "en", market: "INTL", featuredOnly: true });
    expect(featured.length).toBe(4);
  });

  it("loads a course outline in order with lesson totals", async () => {
    const course = await getCourseBySlug(db, "python-data-analysis", { locale: "zh-CN", market: "INTL" });
    expect(course?.chapters.map((c) => c.title)).toEqual(["准备工作", "pandas 核心", "可视化与报告"]);
    expect(course?.chapters[0].lessons[0]).toMatchObject({ title: "课程导学", isPreview: true });
    const lessons = course?.chapters.flatMap((c) => c.lessons) ?? [];
    expect(course?.lessonCount).toBe(lessons.length);
    expect(course?.durationSeconds).toBe(lessons.reduce((a, l) => a + l.durationSeconds, 0));
  });

  it("loads the AI literacy course with its five chapters and 17 lessons", async () => {
    const course = await getCourseBySlug(db, "ai-literacy", { locale: "zh-CN", market: "INTL" });
    expect(course?.title).toBe("AI 素养课");
    expect(course?.chapters.map((c) => c.title)).toEqual(["开场", "AI 基本概念", "AI 智能体", "实践与未来工作", "结语"]);
    expect(course?.lessonCount).toBe(17);
  });

  it("returns null for unknown slugs", async () => {
    expect(await getCourseBySlug(db, "nope", { locale: "en", market: "INTL" })).toBeNull();
  });
});

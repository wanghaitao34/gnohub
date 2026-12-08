/**
 * Integration tests against a migrated and seeded PostgreSQL database
 * (npm run db:migrate && npm run db:seed); skipped when DATABASE_URL is not set.
 */
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import * as admin from "./catalog";
import type { CourseInput } from "./input";
import { listSubscriptions, listUsers } from "./people";

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("admin catalog", () => {
  const client = postgres(url ?? "", { max: 2 });
  const db = drizzle(client, { schema: s });
  const courseIds: string[] = [];
  const slug = () => `admin-test-${randomUUID().slice(0, 8)}`;

  async function newCourse() {
    const r = await admin.createCourse(db, {
      slug: slug(),
      category: "ai",
      level: "beginner",
      courseLanguage: "zh",
      instructorName: "测试讲师",
      locale: "zh-CN",
      title: "测试课程",
    });
    if (!r.ok) throw new Error(r.error);
    courseIds.push(r.id);
    return r.id;
  }

  const input = (over: Partial<CourseInput> = {}): CourseInput => ({
    slug: slug(),
    status: "published",
    category: "ai",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "测试讲师",
    featured: false,
    texts: {
      "zh-CN": { title: "测试课程", subtitle: "副标题", description: "介绍", instructorTitle: "讲师", outcomes: ["一", "二"] },
      en: null,
    },
    ...over,
  });

  afterAll(async () => {
    for (const id of courseIds) await db.delete(s.courses).where(eq(s.courses.id, id));
    await client.end();
  });

  it("creates a draft and refuses a taken slug", async () => {
    const id = await newCourse();
    const loaded = await admin.getCourse(db, id);
    expect(loaded?.course.status).toBe("draft");
    expect(loaded?.texts["zh-CN"]?.title).toBe("测试课程");

    const again = await admin.createCourse(db, {
      slug: loaded!.course.slug,
      category: "ai",
      level: "beginner",
      courseLanguage: "zh",
      instructorName: "x",
      locale: "zh-CN",
      title: "x",
    });
    expect(again).toEqual({ ok: false, error: "slug-taken" });
  });

  it("saves the course and publishes it once", async () => {
    const id = await newCourse();
    const first = input();
    expect(await admin.updateCourse(db, id, first)).toMatchObject({ ok: true });
    const { course } = (await admin.getCourse(db, id))!;
    expect(course.publishedAt).not.toBeNull();

    // English text is added; the first publication date stays.
    await admin.updateCourse(db, id, {
      ...first,
      texts: { ...first.texts, en: { title: "Test course", subtitle: "", description: "", instructorTitle: "", outcomes: [] } },
    });
    const after = (await admin.getCourse(db, id))!;
    expect(after.texts.en?.title).toBe("Test course");
    expect(after.course.publishedAt?.getTime()).toBe(course.publishedAt?.getTime());
  });

  it("refuses a slug another course already has", async () => {
    const a = await newCourse();
    const b = await newCourse();
    const taken = (await admin.getCourse(db, a))!.course.slug;
    expect(await admin.updateCourse(db, b, input({ slug: taken }))).toEqual({ ok: false, error: "slug-taken" });
  });

  it("builds and reorders the outline, links videos and only deletes empty chapters", async () => {
    const id = await newCourse();
    const c1 = await admin.addChapter(db, id, { "zh-CN": "第一章", en: null });
    const c2 = await admin.addChapter(db, id, { "zh-CN": "第二章", en: "Chapter 2" });
    const l1 = (await admin.addLesson(db, c1, { "zh-CN": "课时一" }))!;
    const l2 = (await admin.addLesson(db, c1, { "zh-CN": "课时二" }))!;

    await admin.moveChapter(db, c2, -1);
    await admin.moveChapter(db, c2, -1); // already first: no change
    await admin.moveLesson(db, l1, 1);
    let outline = (await admin.getCourse(db, id))!.chapters;
    expect(outline.map((c) => c.titles["zh-CN"])).toEqual(["第二章", "第一章"]);
    expect(outline[1].lessons.map((l) => l.titles["zh-CN"])).toEqual(["课时二", "课时一"]);

    const video = randomUUID().replace(/-/g, "");
    await admin.updateLesson(db, l1, { titles: { "zh-CN": "课时一（改）", en: "Lesson 1" }, durationSeconds: 425, isPreview: true, videoId: video }, "cloudflare-stream");
    await admin.updateLesson(db, l2, { titles: { "zh-CN": "课时二" }, durationSeconds: 60, isPreview: false, videoId: video }, "cloudflare-stream");
    outline = (await admin.getCourse(db, id))!.chapters;
    expect(outline[1].lessons[1]).toMatchObject({ durationSeconds: 425, isPreview: true, videoId: video, titles: { "zh-CN": "课时一（改）", en: "Lesson 1" } });
    // One asset row per provider video, shared by both lessons.
    const assets = await db.select().from(s.videoAssets).where(and(eq(s.videoAssets.provider, "cloudflare-stream"), eq(s.videoAssets.providerAssetId, video)));
    expect(assets).toHaveLength(1);

    await admin.updateLesson(db, l1, { titles: { "zh-CN": "课时一" }, durationSeconds: 425, isPreview: false, videoId: null }, "cloudflare-stream");
    expect((await admin.getCourse(db, id))!.chapters[1].lessons[1].videoId).toBeNull();

    expect(await admin.deleteChapter(db, c1)).toBe("not-empty");
    await admin.deleteLesson(db, l1);
    await admin.deleteLesson(db, l2);
    expect(await admin.deleteChapter(db, c1)).toBe("ok");
    expect((await admin.getCourse(db, id))!.chapters).toHaveLength(1);
    await db.delete(s.videoAssets).where(eq(s.videoAssets.providerAssetId, video));
  });

  it("lists drafts alongside published courses, and reads users and orders", async () => {
    const id = await newCourse();
    const list = await admin.listCourses(db, "zh-CN", ["zh-CN", "en"]);
    expect(list.find((c) => c.id === id)).toMatchObject({ status: "draft", title: "测试课程", lessonCount: 0 });
    expect(Array.isArray(await listUsers(db, "example.com"))).toBe(true);
    expect(Array.isArray(await listSubscriptions(db))).toBe(true);
  });
});

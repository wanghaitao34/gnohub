/**
 * Integration tests against a migrated PostgreSQL database; skipped when DATABASE_URL is not set.
 * Creates its own course so the seeded catalog is left untouched.
 */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { ensureAccount } from "../account/account";
import { checkPlayback } from "./access";

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("checkPlayback", () => {
  const client = postgres(url ?? "", { max: 2 });
  const db = drizzle(client, { schema: s });
  const userId = randomUUID();
  const assetId = `test-${randomUUID()}`;
  let courseId: string;
  let previewLesson: string;
  let paidLesson: string;
  let lessonWithoutVideo: string;

  beforeAll(async () => {
    const [course] = await db
      .insert(s.courses)
      .values({ slug: `playback-${randomUUID()}`, status: "published", category: "ai", level: "beginner", courseLanguage: "en", instructorName: "Test" })
      .returning();
    courseId = course.id;
    const [chapter] = await db.insert(s.chapters).values({ courseId, position: 0 }).returning();
    const [video] = await db.insert(s.videoAssets).values({ provider: "cloudflare-stream", providerAssetId: assetId }).returning();
    const lessons = await db
      .insert(s.lessons)
      .values([
        { chapterId: chapter.id, position: 0, isPreview: true, videoAssetId: video.id },
        { chapterId: chapter.id, position: 1, videoAssetId: video.id },
        { chapterId: chapter.id, position: 2 },
      ])
      .returning();
    [previewLesson, paidLesson, lessonWithoutVideo] = lessons.map((l) => l.id);
    await ensureAccount(db, { id: userId, email: `${userId}@example.com`, phone: null }, { locale: "en", market: "INTL" });
  });

  afterAll(async () => {
    await db.delete(s.courses).where(eq(s.courses.id, courseId));
    await db.delete(s.videoAssets).where(eq(s.videoAssets.providerAssetId, assetId));
    await db.delete(s.users).where(eq(s.users.id, userId));
    await client.end();
  });

  const allowed = { allowed: true, provider: "cloudflare-stream", providerAssetId: assetId };

  it("plays preview lessons for visitors", async () => {
    expect(await checkPlayback(db, { courseId, lessonId: previewLesson, userId: null })).toEqual(allowed);
  });

  it("keeps other lessons for members only", async () => {
    expect(await checkPlayback(db, { courseId, lessonId: paidLesson, userId: null })).toEqual({ allowed: false, reason: "sign-in" });
    expect(await checkPlayback(db, { courseId, lessonId: paidLesson, userId })).toEqual({ allowed: false, reason: "locked" });

    // A course bought before memberships no longer unlocks it on its own.
    await db.insert(s.enrollments).values({ userId, courseId, source: "free" });
    expect(await checkPlayback(db, { courseId, lessonId: paidLesson, userId })).toEqual({ allowed: false, reason: "locked" });

    const now = Date.now();
    await db.insert(s.accessPasses).values({ userId, startsAt: new Date(now - 1000), endsAt: new Date(now + 60_000) });
    expect(await checkPlayback(db, { courseId, lessonId: paidLesson, userId })).toEqual(allowed);

    await db.update(s.accessPasses).set({ endsAt: new Date(now - 1) }).where(eq(s.accessPasses.userId, userId));
    expect(await checkPlayback(db, { courseId, lessonId: paidLesson, userId })).toEqual({ allowed: false, reason: "locked" });
  });

  it("lets all-access users watch every lesson without a membership", async () => {
    const other = randomUUID();
    await ensureAccount(db, { id: other, email: `${other}@example.com`, phone: null }, { locale: "en", market: "INTL" });
    expect(await checkPlayback(db, { courseId, lessonId: paidLesson, userId: other, allAccess: true })).toEqual(allowed);
    expect(await checkPlayback(db, { courseId, lessonId: paidLesson, userId: null, allAccess: true })).toEqual({ allowed: false, reason: "sign-in" });
    await db.delete(s.users).where(eq(s.users.id, other));
  });

  it("does not play lessons of another course or of unpublished courses", async () => {
    expect(await checkPlayback(db, { courseId: randomUUID(), lessonId: previewLesson, userId: null })).toEqual({ allowed: false, reason: "not-found" });
    await db.update(s.courses).set({ status: "draft" }).where(eq(s.courses.id, courseId));
    expect(await checkPlayback(db, { courseId, lessonId: previewLesson, userId: null })).toEqual({ allowed: false, reason: "not-found" });
    await db.update(s.courses).set({ status: "published" }).where(eq(s.courses.id, courseId));
  });

  it("reports lessons whose video is not uploaded yet", async () => {
    expect(await checkPlayback(db, { courseId, lessonId: lessonWithoutVideo, userId: null })).toEqual({ allowed: false, reason: "sign-in" });
    await db.update(s.lessons).set({ isPreview: true }).where(eq(s.lessons.id, lessonWithoutVideo));
    expect(await checkPlayback(db, { courseId, lessonId: lessonWithoutVideo, userId: null })).toEqual({ allowed: false, reason: "no-video" });
  });
});

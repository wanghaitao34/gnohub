/**
 * Integration tests against a migrated PostgreSQL database; skipped when DATABASE_URL is not set.
 */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import { ensureAccount } from "../account/account";
import { getCourseProgress, listStartedCourses, recordProgress } from "./progress";

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("lesson progress", () => {
  const client = postgres(url ?? "", { max: 2 });
  const db = drizzle(client, { schema: s });
  const userId = randomUUID();
  let courseId: string;
  let first: string;
  let second: string;

  beforeAll(async () => {
    const [course] = await db
      .insert(s.courses)
      .values({ slug: `progress-${randomUUID()}`, status: "published", category: "ai", level: "beginner", courseLanguage: "en", instructorName: "Test" })
      .returning();
    courseId = course.id;
    const [chapter] = await db.insert(s.chapters).values({ courseId, position: 0 }).returning();
    const lessons = await db
      .insert(s.lessons)
      .values([
        { chapterId: chapter.id, position: 0 },
        { chapterId: chapter.id, position: 1 },
      ])
      .returning();
    [first, second] = lessons.map((l) => l.id);
    await ensureAccount(db, { id: userId, email: `${userId}@example.com`, phone: null }, { locale: "en", market: "INTL" });
  });

  afterAll(async () => {
    await db.delete(s.courses).where(eq(s.courses.id, courseId));
    await db.delete(s.users).where(eq(s.users.id, userId));
    await client.end();
  });

  it("saves the position and keeps a finished lesson finished", async () => {
    await recordProgress(db, { userId, lessonId: first, positionSeconds: 42.7, finished: false });
    let [row] = await getCourseProgress(db, userId, courseId);
    expect(row).toMatchObject({ lessonId: first, positionSeconds: 42, completed: false });

    await recordProgress(db, { userId, lessonId: first, positionSeconds: 590, finished: true });
    await recordProgress(db, { userId, lessonId: first, positionSeconds: 12, finished: false });
    [row] = await getCourseProgress(db, userId, courseId);
    expect(row).toMatchObject({ lessonId: first, positionSeconds: 12, completed: true });
  });

  it("lists started courses with the number of finished lessons", async () => {
    await recordProgress(db, { userId, lessonId: second, positionSeconds: 30, finished: false });
    const started = await listStartedCourses(db, userId);
    expect(started).toHaveLength(1);
    expect(started[0]).toMatchObject({ courseId, completedLessons: 1 });
    expect(started[0].lastStudiedAt).toBeInstanceOf(Date);
  });

  it("is removed with the account", async () => {
    await db.delete(s.users).where(eq(s.users.id, userId));
    expect(await getCourseProgress(db, userId, courseId)).toEqual([]);
  });
});

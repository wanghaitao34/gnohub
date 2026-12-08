import { and, desc, eq, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as s from "@/db/schema";

type Db = PostgresJsDatabase<typeof s>;

/** Watching this share of a lesson counts as finishing it (end credits are often skipped). */
export const FINISHED_RATIO = 0.9;

export interface LessonProgress {
  lessonId: string;
  positionSeconds: number;
  completed: boolean;
  updatedAt: Date;
}

/** Whether a lesson counts as finished: the player reported the end, or 90% has been watched. */
export function isFinished(input: { positionSeconds: number; durationSeconds: number; ended: boolean }): boolean {
  if (input.ended) return true;
  return input.durationSeconds > 0 && input.positionSeconds >= input.durationSeconds * FINISHED_RATIO;
}

/**
 * Where to start a lesson's video: where the learner left off, unless they have
 * finished it, barely started, or stopped in the last seconds (then from the start).
 */
export function resumePosition(progress: Pick<LessonProgress, "positionSeconds" | "completed"> | undefined, durationSeconds: number): number {
  if (!progress || progress.completed) return 0;
  const p = progress.positionSeconds;
  if (p < 10) return 0;
  if (durationSeconds > 0 && p > durationSeconds - 10) return 0;
  return p;
}

/**
 * The lesson to continue a course with: the one watched most recently, or the next
 * one in order if that is finished. Once every lesson is finished, the most recent.
 * Null when the course has not been started.
 */
export function pickResumeLesson(orderedLessonIds: string[], progress: LessonProgress[]): string | null {
  const inCourse = progress.filter((p) => orderedLessonIds.includes(p.lessonId));
  if (!inCourse.length) return null;
  const latest = inCourse.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a));
  if (!latest.completed) return latest.lessonId;
  const done = new Set(inCourse.filter((p) => p.completed).map((p) => p.lessonId));
  const from = orderedLessonIds.indexOf(latest.lessonId);
  const after = orderedLessonIds.slice(from + 1).find((id) => !done.has(id));
  return after ?? orderedLessonIds.find((id) => !done.has(id)) ?? latest.lessonId;
}

/** Save where a learner is in a lesson. A finished lesson stays finished. */
export async function recordProgress(
  db: Db,
  input: { userId: string; lessonId: string; positionSeconds: number; finished: boolean },
) {
  const now = new Date();
  const position = Math.max(0, Math.floor(input.positionSeconds));
  await db
    .insert(s.lessonProgress)
    .values({
      userId: input.userId,
      lessonId: input.lessonId,
      positionSeconds: position,
      completedAt: input.finished ? now : null,
    })
    .onConflictDoUpdate({
      target: [s.lessonProgress.userId, s.lessonProgress.lessonId],
      set: {
        positionSeconds: position,
        completedAt: input.finished
          ? sql`coalesce(${s.lessonProgress.completedAt}, now())`
          : s.lessonProgress.completedAt,
        updatedAt: now,
      },
    });
}

/** A learner's progress in every lesson of one course they have opened. */
export async function getCourseProgress(db: Db, userId: string, courseId: string): Promise<LessonProgress[]> {
  const rows = await db
    .select({
      lessonId: s.lessonProgress.lessonId,
      positionSeconds: s.lessonProgress.positionSeconds,
      completedAt: s.lessonProgress.completedAt,
      updatedAt: s.lessonProgress.updatedAt,
    })
    .from(s.lessonProgress)
    .innerJoin(s.lessons, eq(s.lessons.id, s.lessonProgress.lessonId))
    .innerJoin(s.chapters, eq(s.chapters.id, s.lessons.chapterId))
    .where(and(eq(s.lessonProgress.userId, userId), eq(s.chapters.courseId, courseId)));
  return rows.map(({ completedAt, ...r }) => ({ ...r, completed: !!completedAt }));
}

/** Courses a learner has started, most recently studied first, with how many lessons they finished. */
export async function listStartedCourses(
  db: Db,
  userId: string,
): Promise<{ courseId: string; completedLessons: number; lastStudiedAt: Date }[]> {
  const lastStudiedAt = sql<Date>`max(${s.lessonProgress.updatedAt})`.mapWith(s.lessonProgress.updatedAt);
  const rows = await db
    .select({
      courseId: s.chapters.courseId,
      completedLessons: sql<number>`count(${s.lessonProgress.completedAt})`.mapWith(Number),
      lastStudiedAt,
    })
    .from(s.lessonProgress)
    .innerJoin(s.lessons, eq(s.lessons.id, s.lessonProgress.lessonId))
    .innerJoin(s.chapters, eq(s.chapters.id, s.lessons.chapterId))
    .where(eq(s.lessonProgress.userId, userId))
    .groupBy(s.chapters.courseId)
    .orderBy(desc(lastStudiedAt));
  return rows;
}

export interface ProgressReport {
  courseId: string;
  lessonId: string;
  positionSeconds: number;
  durationSeconds: number;
  ended: boolean;
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const seconds = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 86_400 ? v : null);

/** Validate what the player sends; null when it is malformed. */
export function parseProgressReport(body: unknown): ProgressReport | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (typeof b.courseId !== "string" || !uuidPattern.test(b.courseId)) return null;
  if (typeof b.lessonId !== "string" || !uuidPattern.test(b.lessonId)) return null;
  const positionSeconds = seconds(b.positionSeconds);
  const durationSeconds = seconds(b.durationSeconds ?? 0);
  if (positionSeconds === null || durationSeconds === null) return null;
  return { courseId: b.courseId, lessonId: b.lessonId, positionSeconds, durationSeconds, ended: b.ended === true };
}

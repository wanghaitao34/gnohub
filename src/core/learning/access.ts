import { and, eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { hasAccess } from "@/core/commerce/commerce";
import * as s from "@/db/schema";

type Db = PostgresJsDatabase<typeof s>;

export type PlaybackDecision =
  | { allowed: true; providerAssetId: string; provider: string }
  | { allowed: false; reason: "not-found" | "no-video" | "sign-in" | "locked" };

/**
 * Who may watch a lesson: anyone for a free preview lesson, otherwise only a
 * signed-in user with an active enrollment in the course or on the all-access
 * list. Lessons of unpublished courses are never playable.
 */
export function decidePlayback(input: {
  isPreview: boolean;
  signedIn: boolean;
  enrolled: boolean;
}): "allowed" | "sign-in" | "locked" {
  if (input.isPreview) return "allowed";
  if (!input.signedIn) return "sign-in";
  return input.enrolled ? "allowed" : "locked";
}

export async function checkPlayback(
  db: Db,
  input: { courseId: string; lessonId: string; userId: string | null; allAccess?: boolean },
): Promise<PlaybackDecision> {
  const [row] = await db
    .select({
      isPreview: s.lessons.isPreview,
      provider: s.videoAssets.provider,
      providerAssetId: s.videoAssets.providerAssetId,
    })
    .from(s.lessons)
    .innerJoin(s.chapters, eq(s.chapters.id, s.lessons.chapterId))
    .innerJoin(s.courses, eq(s.courses.id, s.chapters.courseId))
    .leftJoin(s.videoAssets, eq(s.videoAssets.id, s.lessons.videoAssetId))
    .where(
      and(
        eq(s.lessons.id, input.lessonId),
        eq(s.courses.id, input.courseId),
        eq(s.courses.status, "published"),
      ),
    )
    .limit(1);
  if (!row) return { allowed: false, reason: "not-found" };

  const enrolled = input.userId
    ? !!input.allAccess || (await hasAccess(db, input.userId, input.courseId))
    : false;
  const decision = decidePlayback({ isPreview: row.isPreview, signedIn: !!input.userId, enrolled });
  if (decision !== "allowed") return { allowed: false, reason: decision };
  if (!row.provider || !row.providerAssetId) return { allowed: false, reason: "no-video" };
  return { allowed: true, provider: row.provider, providerAssetId: row.providerAssetId };
}

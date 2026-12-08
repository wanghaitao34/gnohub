import "server-only";
import { cache } from "react";
import { getCourseProgress, listStartedCourses, type LessonProgress } from "@/core/learning/progress";
import { db } from "@/db/client";
import { getCurrentUser } from "@/server/auth/session";

/** The current visitor's progress in one course, read once per request. Empty for visitors. */
export const viewerCourseProgress = cache(async (courseId: string): Promise<LessonProgress[]> => {
  const user = await getCurrentUser();
  return user ? getCourseProgress(db, user.id, courseId) : [];
});

/** Courses the current visitor has started, most recent first. Empty for visitors. */
export const viewerStartedCourses = cache(async () => {
  const user = await getCurrentUser();
  return user ? listStartedCourses(db, user.id) : [];
});

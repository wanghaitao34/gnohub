"use server";

import { updateTag } from "next/cache";
import { getLocale } from "next-intl/server";
import { getRegionConfig } from "@/config/region";
import * as catalog from "@/core/admin/catalog";
import { parseDuration, parseSlug, parseVideoId, validateCourseForm, validateTitles } from "@/core/admin/input";
import * as s from "@/db/schema";
import { db } from "@/db/client";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin";

const region = getRegionConfig();

export type AdminFormState = { ok?: boolean; error?: string };

const reader = (form: FormData) => (name: string) => String(form.get(name) ?? "");

/** Every write changes what the public catalog shows. Also re-renders the current admin page. */
const published = () => updateTag("catalog");

export async function createCourseAction(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const get = reader(form);
  const slug = parseSlug(get("slug"));
  if (!slug) return { error: "invalid-slug" };
  const title = get("title").trim();
  if (!title) return { error: "missing-title" };
  const instructorName = get("instructorName").trim();
  if (!instructorName) return { error: "missing-instructor" };
  const category = s.courseCategory.enumValues.find((c) => c === get("category"));
  const level = s.courseLevel.enumValues.find((l) => l === get("level"));
  const courseLanguage = get("courseLanguage").trim();
  if (!category || !level || !courseLanguage) return { error: "invalid-field" };

  const result = await catalog.createCourse(db, {
    slug,
    title,
    instructorName,
    category,
    level,
    courseLanguage,
    locale: region.defaultLocale,
  });
  if (!result.ok) return { error: result.error };
  return redirect({ href: `/admin/courses/${result.id}`, locale: await getLocale() });
}

export async function saveCourseAction(courseId: string, _prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const input = validateCourseForm(reader(form), region);
  if (!input.ok) return { error: input.error };
  const result = await catalog.updateCourse(db, courseId, input.value);
  if (!result.ok) return { error: result.error };
  published();
  return { ok: true };
}

export async function addChapterAction(courseId: string, _prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const titles = validateTitles(reader(form), region);
  if (!titles.ok) return { error: titles.error };
  await catalog.addChapter(db, courseId, titles.value);
  published();
  return { ok: true };
}

export async function saveChapterAction(chapterId: string, _prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const titles = validateTitles(reader(form), region);
  if (!titles.ok) return { error: titles.error };
  await catalog.renameChapter(db, chapterId, titles.value);
  published();
  return { ok: true };
}

export async function deleteChapterAction(chapterId: string): Promise<AdminFormState> {
  await requireAdmin();
  if ((await catalog.deleteChapter(db, chapterId)) === "not-empty") return { error: "not-empty" };
  published();
  return { ok: true };
}

export async function moveChapterAction(chapterId: string, direction: -1 | 1) {
  await requireAdmin();
  await catalog.moveChapter(db, chapterId, direction < 0 ? -1 : 1);
  published();
}

export async function addLessonAction(chapterId: string, _prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const titles = validateTitles(reader(form), region);
  if (!titles.ok) return { error: titles.error };
  await catalog.addLesson(db, chapterId, titles.value);
  published();
  return { ok: true };
}

export async function saveLessonAction(lessonId: string, _prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const get = reader(form);
  const titles = validateTitles(get, region);
  if (!titles.ok) return { error: titles.error };
  const durationSeconds = parseDuration(get("duration"));
  if (durationSeconds === null) return { error: "invalid-duration" };
  const videoId = parseVideoId(get("videoId"));
  if (!videoId.ok) return { error: videoId.error };
  await catalog.updateLesson(
    db,
    lessonId,
    { titles: titles.value, durationSeconds, isPreview: get("isPreview") === "on", videoId: videoId.value },
    region.providers.video,
  );
  published();
  return { ok: true };
}

export async function deleteLessonAction(lessonId: string) {
  await requireAdmin();
  await catalog.deleteLesson(db, lessonId);
  published();
}

export async function moveLessonAction(lessonId: string, direction: -1 | 1) {
  await requireAdmin();
  await catalog.moveLesson(db, lessonId, direction < 0 ? -1 : 1);
  published();
}

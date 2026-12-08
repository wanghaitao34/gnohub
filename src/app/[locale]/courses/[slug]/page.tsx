import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CourseGrid } from "@/components/course/course-card";
import { CourseCover } from "@/components/course/course-cover";
import { CourseFinishedSeed } from "@/components/learn/finished-seed-server";
import { FinishedMark } from "@/components/learn/progress-marks";
import { PreviewBadge } from "@/components/course/preview-badge";
import { AccessBox, AccessBoxFallback } from "@/components/course/access-box";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import type { CourseDetail } from "@/core/catalog/types";
import { getCourse, listCourses } from "@/server/catalog";
import { SiteChrome } from "@/components/site-chrome";

export async function generateStaticParams() {
  const courses = await listCourses({ locale: routing.defaultLocale });
  return courses.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/courses/[slug]">) {
  const { locale, slug } = await params;
  const course = await getCourse(slug, locale);
  return course ? { title: course.title, description: course.subtitle } : {};
}

export default async function CoursePage({ params }: PageProps<"/[locale]/courses/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const course = await getCourse(slug, locale);
  if (!course) notFound();

  const [t, tc, tl, tcat, related] = await Promise.all([
    getTranslations("Course"),
    getTranslations("Common"),
    getTranslations("Level"),
    getTranslations("Category"),
    listCourses({ locale, category: course.category, limit: 4 }),
  ]);
  const minutes = (s: number) => {
    const m = Math.round(s / 60);
    return tc("duration", { hours: Math.floor(m / 60), minutes: m % 60 });
  };
  const language = new Intl.DisplayNames([locale], { type: "language" }).of(course.courseLanguage) ?? course.courseLanguage;
  const lessonIds = course.chapters.flatMap((ch) => ch.lessons.map((l) => l.id));
  const previewLessonId = course.chapters.flatMap((ch) => ch.lessons).find((l) => l.isPreview)?.id ?? null;
  const others = related.filter((c) => c.id !== course.id).slice(0, 3);

  const purchase = (layout: "panel" | "bar") => (
    <Suspense fallback={<AccessBoxFallback layout={layout} />}>
      <AccessBox courseId={course.id} slug={course.slug} lessonIds={lessonIds} previewLessonId={previewLessonId} layout={layout} />
    </Suspense>
  );

  return (
    <SiteChrome>
      <>
        <section className="bg-soft dark:bg-white/5">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div>
              <p className="text-mute mb-3 text-sm">
                <Link href="/courses" className="hover:underline">
                  {t("back")}
                </Link>
                <span aria-hidden="true" className="mx-1.5">/</span>
                <Link href={{ pathname: "/courses", query: { category: course.category } }} className="hover:underline">
                  {tcat(course.category)}
                </Link>
              </p>
              <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl">{course.title}</h1>
              <p className="text-mute mt-4 max-w-2xl text-lg">{course.subtitle}</p>
              <p className="text-mute mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span>{tl(course.level)}</span>
                <span>{tc("lessons", { count: course.lessonCount })}</span>
                <span>{minutes(course.durationSeconds)}</span>
                <span>{t("taughtIn", { language })}</span>
              </p>
              <p className="mt-6">
                <span className="text-mute block text-xs">{t("instructor")}</span>
                <span className="font-semibold">{course.instructorName}</span>
                <span aria-hidden="true" className="text-mute mx-1.5">·</span>
                <span className="text-mute">{course.instructorTitle}</span>
              </p>
              <p className="mt-6 max-w-2xl">{course.description}</p>
            </div>

            <aside className="border-line bg-paper hidden self-start overflow-hidden rounded-2xl border lg:block dark:bg-[#17191d]">
              <CourseCover slug={course.slug} category={course.category} />
              <div className="grid gap-4 p-5">
                {purchase("panel")}
                <div>
                  <p className="mb-2 text-sm font-semibold">{t("includes")}</p>
                  <ul className="text-mute grid gap-1 text-sm">
                    <li>{t("includeVideos", { count: course.lessonCount, duration: minutes(course.durationSeconds) })}</li>
                    <li>{t("includeMembership")}</li>
                    <li>{t("includeDevices")}</li>
                    <li>{t("includeProgress")}</li>
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 py-12 pb-28 sm:px-8 lg:pb-16">
          <div className="max-w-3xl">
            <h2 className="mb-4 text-2xl font-bold">{t("outcomes")}</h2>
            <ul className="border-line grid gap-x-8 gap-y-2 rounded-2xl border p-5 sm:grid-cols-2">
              {course.outcomes.map((o) => (
                <li key={o} className="relative pl-6 before:absolute before:left-0 before:font-bold before:text-accent before:content-['✓']">
                  {o}
                </li>
              ))}
            </ul>

            <h2 className="mt-12 mb-4 text-2xl font-bold">{t("syllabus")}</h2>
            <Syllabus course={course} />
            <Suspense fallback={null}>
              <CourseFinishedSeed courseId={course.id} lessonIds={lessonIds} />
            </Suspense>
          </div>

          {others.length ? (
            <section className="mt-16">
              <h2 className="mb-6 text-2xl font-bold">{t("related")}</h2>
              <CourseGrid courses={others} />
            </section>
          ) : null}
        </div>

        {/* Phone and tablet: price and action stay in reach at the bottom. */}
        <div className="border-line bg-paper fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t px-4 py-3 lg:hidden dark:bg-[#17191d]">
          {purchase("bar")}
        </div>
      </>
    </SiteChrome>
  );
}

/** The course outline; finished lessons are ticked off in the browser (see CourseFinishedSeed). */
async function Syllabus({ course }: { course: CourseDetail }) {
  const [t, tc] = await Promise.all([getTranslations("Course"), getTranslations("Common")]);
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  return (
    <div className="grid gap-3">
      {course.chapters.map((ch, i) => (
        <details key={ch.id} open={i < 2} className="border-line overflow-hidden rounded-2xl border">
          <summary className="bg-soft flex min-h-12 cursor-pointer items-center justify-between gap-3 px-5 py-3 font-semibold dark:bg-white/5">
            <span>{t("chapterTitle", { number: i + 1, title: ch.title })}</span>
            <span className="text-mute text-sm font-normal whitespace-nowrap">
              {tc("lessons", { count: ch.lessons.length })}
            </span>
          </summary>
          <ol>
            {ch.lessons.map((l) => (
              <li key={l.id} className="border-line border-t">
                <Link
                  href={`/courses/${course.slug}/lessons/${l.id}`}
                  className="hover:bg-soft flex min-h-12 items-center gap-3 px-5 py-2 dark:hover:bg-white/5"
                >
                  <span className="flex-1">{l.title}</span>
                  <FinishedMark lessonId={l.id} label={t("finished")} />
                  {l.isPreview ? (
                    <PreviewBadge
                      label={t("preview")}
                      className="bg-accent/10 text-accent rounded-md px-2 py-0.5 text-xs font-semibold"
                    />
                  ) : null}
                  <span className="text-mute text-sm tabular-nums">{mmss(l.durationSeconds)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  );
}

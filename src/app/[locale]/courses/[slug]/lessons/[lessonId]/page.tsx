import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PreviewBadge } from "@/components/course/preview-badge";
import { CourseFinishedSeed } from "@/components/learn/finished-seed-server";
import { FinishedCount, LessonStatusIcon } from "@/components/learn/progress-marks";
import { StreamFrame } from "@/components/learn/stream-frame";
import { LearnHeader } from "@/components/learn-header";
import { buttonClasses } from "@/components/ui/button";
import type { CourseDetail } from "@/core/catalog/types";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getCourse, listCourses } from "@/server/catalog";
import { getLessonPlayback } from "@/server/learning";

/** Build-time samples: the first lesson of each course. Other lessons render on first request. */
export async function generateStaticParams() {
  const courses = await listCourses({ locale: routing.defaultLocale });
  const details = await Promise.all(courses.map((c) => getCourse(c.slug, routing.defaultLocale)));
  return details.flatMap((c) => {
    const first = c?.chapters[0]?.lessons[0];
    return c && first ? [{ slug: c.slug, lessonId: first.id }] : [];
  });
}

function findLesson(course: CourseDetail, lessonId: string) {
  const flat = course.chapters.flatMap((ch, ci) => ch.lessons.map((l) => ({ ...l, chapter: ch, chapterNumber: ci + 1 })));
  const index = flat.findIndex((l) => l.id === lessonId);
  if (index < 0) return null;
  return { lesson: flat[index], number: index + 1, total: flat.length, previous: flat[index - 1] ?? null, next: flat[index + 1] ?? null };
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export async function generateMetadata({ params }: PageProps<"/[locale]/courses/[slug]/lessons/[lessonId]">) {
  const { locale, slug, lessonId } = await params;
  const course = await getCourse(slug, locale);
  const found = course && findLesson(course, lessonId);
  return found ? { title: `${found.lesson.title} · ${course.title}` } : {};
}

/**
 * Learning view: the player and the lesson on the left, the course outline in a
 * column of its own on the right. On phones the outline follows the lesson.
 */
export default async function LessonPage({ params }: PageProps<"/[locale]/courses/[slug]/lessons/[lessonId]">) {
  const { locale, slug, lessonId } = await params;
  setRequestLocale(locale);
  const course = await getCourse(slug, locale);
  const found = course && findLesson(course, lessonId);
  if (!course || !found) notFound();
  const { lesson, number, total, previous, next } = found;
  const [t, tc, tcommon] = await Promise.all([getTranslations("Lesson"), getTranslations("Course"), getTranslations("Common")]);
  const totalMinutes = Math.round(course.durationSeconds / 60);
  const language = new Intl.DisplayNames([locale], { type: "language" }).of(course.courseLanguage) ?? course.courseLanguage;
  const lessonHref = (id: string) => `/courses/${course.slug}/lessons/${id}`;
  const lessonIds = course.chapters.flatMap((ch) => ch.lessons.map((l) => l.id));

  return (
    <>
      <LearnHeader courseTitle={course.title} courseHref={`/courses/${course.slug}`} />
      <main className="flex-1 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 lg:col-start-1">
          <section className="bg-black">
            <div className="relative mx-auto aspect-video max-h-[calc(100dvh-9rem)] w-full overflow-hidden text-white">
              <Suspense fallback={<PlayerShell />}>
                <Player
                  courseId={course.id}
                  lessonId={lesson.id}
                  captionLanguage={course.courseLanguage}
                  durationSeconds={lesson.durationSeconds}
                  title={lesson.title}
                  path={lessonHref(lesson.id)}
                />
              </Suspense>
            </div>
          </section>

          <div className="mx-auto flex max-w-4xl flex-wrap items-end justify-between gap-x-8 gap-y-4 px-4 pt-6 sm:px-8 lg:pt-8">
            <div className="min-w-0">
              <p className="text-mute text-xs font-medium tracking-wide tabular-nums">
                {tc("chapterTitle", { number: lesson.chapterNumber, title: lesson.chapter.title })}
                <span aria-hidden="true" className="mx-1.5">·</span>
                {t("position", { current: number, total })}
              </p>
              <h1 className="mt-1.5 text-xl leading-snug font-bold tracking-tight text-balance sm:text-2xl">{lesson.title}</h1>
            </div>
            <nav className="flex gap-2" aria-label={t("lessonNav")}>
              {previous ? (
                <Link href={lessonHref(previous.id)} className={buttonClasses("secondary", "min-h-10 px-4")}>
                  {t("previous")}
                </Link>
              ) : null}
              {next ? (
                <Link href={lessonHref(next.id)} className={buttonClasses("primary", "min-h-10 px-4")}>
                  {t("next")}
                </Link>
              ) : null}
            </nav>
          </div>
        </div>

        <CourseOutline course={course} currentLessonId={lesson.id} currentChapterId={lesson.chapter.id} />
        <Suspense fallback={null}>
          <CourseFinishedSeed courseId={course.id} lessonIds={lessonIds} />
        </Suspense>

        {/* On phones the outline (above) comes right after the lesson, before the overview. */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <section className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
            <h2 className="border-line border-b pb-3 text-sm font-semibold">{t("about")}</h2>
            <dl className="border-line grid grid-cols-3 gap-4 border-b py-5 text-sm">
              <div>
                <dt className="text-mute text-xs">{t("statLessons")}</dt>
                <dd className="mt-1 font-semibold tabular-nums">{course.lessonCount}</dd>
              </div>
              <div>
                <dt className="text-mute text-xs">{t("statDuration")}</dt>
                <dd className="mt-1 font-semibold tabular-nums">{tcommon("duration", { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 })}</dd>
              </div>
              <div>
                <dt className="text-mute text-xs">{t("statLanguage")}</dt>
                <dd className="mt-1 font-semibold">{language}</dd>
              </div>
            </dl>
            <p className="mt-6 max-w-2xl leading-relaxed">{course.description}</p>
            {course.outcomes.length ? (
              <>
                <h3 className="mt-8 text-sm font-semibold">{tc("outcomes")}</h3>
                <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                  {course.outcomes.map((o) => (
                    <li key={o} className="before:text-accent relative pl-6 text-sm before:absolute before:left-0 before:font-bold before:content-['✓']">
                      {o}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <div className="border-line mt-8 border-t pt-6 text-sm">
              <p className="text-mute text-xs">{tc("instructor")}</p>
              <p className="mt-1 font-semibold">{course.instructorName}</p>
              {course.instructorTitle ? <p className="text-mute">{course.instructorTitle}</p> : null}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="text-mute mt-0.5 shrink-0 transition-transform group-open:rotate-180">
      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

/** The course outline; finished lessons are ticked off in the browser (see CourseFinishedSeed). */
async function CourseOutline({
  course,
  currentLessonId,
  currentChapterId,
}: {
  course: CourseDetail;
  currentLessonId: string;
  currentChapterId: string;
}) {
  const [t, tc] = await Promise.all([getTranslations("Lesson"), getTranslations("Course")]);
  const lessonHref = (id: string) => `/courses/${course.slug}/lessons/${id}`;
  const lessonIds = course.chapters.flatMap((ch) => ch.lessons.map((l) => l.id));
  return (
    <nav
      aria-label={t("courseContent")}
      className="border-line mt-8 border-t lg:sticky lg:top-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:max-h-dvh lg:self-start lg:overflow-y-auto lg:border-t-0 lg:border-l"
    >
      <h2 className="border-line bg-paper sticky top-0 z-10 flex items-baseline justify-between gap-3 border-b px-5 py-4 text-sm font-semibold dark:bg-[#111215]">
        {t("courseContent")}
        <FinishedCount lessonIds={lessonIds} label={t.raw("finishedCount") as string} />
      </h2>
      <ol>
        {course.chapters.map((ch, ci) => {
          const seconds = ch.lessons.reduce((sum, l) => sum + l.durationSeconds, 0);
          return (
            <li key={ch.id} className="border-line border-b">
              <details open={ch.id === currentChapterId} className="group">
                <summary className="hover:bg-soft flex cursor-pointer list-none items-start gap-3 px-5 py-3.5 dark:hover:bg-white/5 [&::-webkit-details-marker]:hidden">
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">{tc("chapterTitle", { number: ci + 1, title: ch.title })}</span>
                    <span className="text-mute mt-0.5 block text-xs">
                      {t("chapterMeta", { count: ch.lessons.length, minutes: Math.round(seconds / 60) })}
                    </span>
                  </span>
                  <Chevron />
                </summary>
                <ol className="pb-2">
                  {ch.lessons.map((l) => {
                    const current = l.id === currentLessonId;
                    return (
                      <li key={l.id}>
                        <Link
                          href={lessonHref(l.id)}
                          aria-current={current ? "page" : undefined}
                          className="hover:bg-soft flex gap-3 px-5 py-2.5 text-sm aria-[current=page]:bg-accent/8 dark:hover:bg-white/5"
                        >
                          <LessonStatusIcon lessonId={l.id} active={current} finishedLabel={t("finished")} />
                          <span className="min-w-0 flex-1">
                            <span className={current ? "text-accent font-semibold" : undefined}>{l.title}</span>
                            <span className="text-mute mt-0.5 flex items-center gap-2 text-xs tabular-nums">
                              {current ? <span className="sr-only">{t("current")}</span> : null}
                              {mmss(l.durationSeconds)}
                              {l.isPreview ? (
                                <PreviewBadge label={tc("preview")} className="text-accent font-medium" />
                              ) : null}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </details>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function PlayerShell({ children }: { children?: React.ReactNode }) {
  return <div className="absolute inset-0 grid place-items-center p-6 text-center">{children}</div>;
}

/** Reads the session: access is decided on the server before any player URL is issued. */
async function Player({
  courseId,
  lessonId,
  captionLanguage,
  durationSeconds,
  title,
  path,
}: {
  courseId: string;
  lessonId: string;
  /** Captions in the language the course is taught in are shown by default. */
  captionLanguage: string;
  durationSeconds: number;
  title: string;
  path: string;
}) {
  const [t, result] = await Promise.all([getTranslations("Lesson"), getLessonPlayback(courseId, lessonId, { captionLanguage, durationSeconds })]);

  if (result.state === "ready") {
    return <StreamFrame src={result.playback.embedUrl} title={title} progress={result.tracked ? { courseId, lessonId } : undefined} />;
  }

  const copy = {
    "sign-in": { text: t("signInToWatch"), href: `/sign-in?next=${encodeURIComponent(path)}`, action: t("signIn") },
    locked: { text: t("subscribeToWatch"), href: "/pricing", action: t("subscribe") },
    "no-video": { text: t("noVideo"), href: null, action: null },
  }[result.state];

  return (
    <PlayerShell>
      <div className="grid max-w-sm justify-items-center gap-4">
        <p className="text-lg">{copy.text}</p>
        {copy.href ? (
          <Link href={copy.href} className={buttonClasses("primary")}>
            {copy.action}
          </Link>
        ) : null}
      </div>
    </PlayerShell>
  );
}

import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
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
  const [t, tc] = await Promise.all([getTranslations("Lesson"), getTranslations("Course")]);
  const lessonHref = (id: string) => `/courses/${course.slug}/lessons/${id}`;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0 lg:col-start-1">
        <section className="bg-[#111215]">
          <div className="relative mx-auto aspect-video max-h-[calc(100dvh-10rem)] w-full overflow-hidden bg-black text-white">
            <Suspense fallback={<PlayerShell />}>
              <Player courseId={course.id} lessonId={lesson.id} captionLanguage={course.courseLanguage} title={lesson.title} path={lessonHref(lesson.id)} slug={course.slug} />
            </Suspense>
          </div>
        </section>

        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8">
          <p className="text-mute text-sm">
            <Link href={`/courses/${course.slug}`} className="hover:underline">
              {course.title}
            </Link>
            <span aria-hidden="true" className="mx-1.5">/</span>
            {tc("chapterTitle", { number: lesson.chapterNumber, title: lesson.chapter.title })}
          </p>
          <h1 className="mt-2 text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">{lesson.title}</h1>
          <p className="text-mute mt-2 text-sm tabular-nums">
            {t("position", { current: number, total })}
            <span aria-hidden="true" className="mx-1.5">·</span>
            {mmss(lesson.durationSeconds)}
          </p>
          <nav className="mt-6 flex flex-wrap gap-3" aria-label={t("lessonNav")}>
            {previous ? (
              <Link href={lessonHref(previous.id)} className={buttonClasses("secondary")}>
                {t("previous")}
              </Link>
            ) : null}
            {next ? (
              <Link href={lessonHref(next.id)} className={buttonClasses("primary")}>
                {t("next")}
              </Link>
            ) : null}
          </nav>
        </div>
      </div>

      <nav
        aria-label={t("courseContent")}
        className="border-line border-t lg:sticky lg:top-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-dvh lg:self-start lg:overflow-y-auto lg:border-t-0 lg:border-l"
      >
        <h2 className="border-line bg-paper sticky top-0 z-10 border-b px-5 py-4 font-semibold dark:bg-[#111215]">{t("courseContent")}</h2>
        <ol>
          {course.chapters.map((ch, ci) => {
            const seconds = ch.lessons.reduce((sum, l) => sum + l.durationSeconds, 0);
            return (
              <li key={ch.id} className="border-line border-b">
                <details open={ch.id === lesson.chapter.id} className="group">
                  <summary className="bg-soft flex cursor-pointer list-none items-start gap-3 px-5 py-3 dark:bg-white/5 [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">
                      <span className="block text-sm font-semibold">{tc("chapterTitle", { number: ci + 1, title: ch.title })}</span>
                      <span className="text-mute mt-0.5 block text-xs">
                        {t("chapterMeta", { count: ch.lessons.length, minutes: Math.round(seconds / 60) })}
                      </span>
                    </span>
                    <Chevron />
                  </summary>
                  <ol>
                    {ch.lessons.map((l) => {
                      const current = l.id === lesson.id;
                      return (
                        <li key={l.id}>
                          <Link
                            href={lessonHref(l.id)}
                            aria-current={current ? "page" : undefined}
                            className="hover:bg-soft flex gap-3 border-l-2 border-transparent px-5 py-3 text-sm aria-[current=page]:border-accent aria-[current=page]:bg-accent/8 dark:hover:bg-white/5"
                          >
                            <PlayIcon active={current} />
                            <span className="flex-1">
                              <span className={current ? "font-semibold" : undefined}>{l.title}</span>
                              <span className="text-mute mt-1 flex items-center gap-2 text-xs tabular-nums">
                                {current ? <span className="sr-only">{t("current")}</span> : null}
                                {mmss(l.durationSeconds)}
                                {l.isPreview ? <span className="text-accent font-semibold">{tc("preview")}</span> : null}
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

      {/* On phones the outline (above) comes right after the lesson, before these course details. */}
      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <div className="mx-auto max-w-3xl px-4 pb-12 sm:px-8">
          <section className="border-line pt-8 lg:border-t">
            <h2 className="text-lg font-semibold">{t("about")}</h2>
            <p className="mt-3 leading-relaxed">{course.description}</p>
            {course.outcomes.length ? (
              <>
                <h3 className="mt-6 font-semibold">{tc("outcomes")}</h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {course.outcomes.map((o) => (
                    <li key={o} className="relative pl-6 text-sm before:absolute before:left-0 before:font-bold before:text-accent before:content-['✓']">
                      {o}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            <p className="mt-6 text-sm">
              <span className="text-mute">{tc("instructor")}</span>
              <span aria-hidden="true" className="text-mute mx-1.5">·</span>
              <span className="font-semibold">{course.instructorName}</span>
              {course.instructorTitle ? (
                <>
                  <span aria-hidden="true" className="text-mute mx-1.5">·</span>
                  <span className="text-mute">{course.instructorTitle}</span>
                </>
              ) : null}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="text-mute mt-0.5 shrink-0 transition-transform group-open:rotate-180">
      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function PlayIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" className={`mt-0.5 shrink-0 ${active ? "text-accent" : "text-mute"}`}>
      <circle cx="10" cy="10" r="8.5" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.3" />
      <path d="M8.3 6.8v6.4l5-3.2z" fill={active ? "#fff" : "currentColor"} />
    </svg>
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
  title,
  path,
  slug,
}: {
  courseId: string;
  lessonId: string;
  /** Captions in the language the course is taught in are shown by default. */
  captionLanguage: string;
  title: string;
  path: string;
  slug: string;
}) {
  const [t, result] = await Promise.all([getTranslations("Lesson"), getLessonPlayback(courseId, lessonId, captionLanguage)]);

  if (result.state === "ready") {
    return (
      <iframe
        src={result.playback.embedUrl}
        title={title}
        className="absolute inset-0 h-full w-full border-0"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }

  const copy = {
    "sign-in": { text: t("signInToWatch"), href: `/sign-in?next=${encodeURIComponent(path)}`, action: t("signIn") },
    locked: { text: t("buyToWatch"), href: `/courses/${slug}`, action: t("viewCourse") },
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

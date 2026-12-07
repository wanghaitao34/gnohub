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
  return { lesson: flat[index], previous: flat[index - 1] ?? null, next: flat[index + 1] ?? null };
}

export async function generateMetadata({ params }: PageProps<"/[locale]/courses/[slug]/lessons/[lessonId]">) {
  const { locale, slug, lessonId } = await params;
  const course = await getCourse(slug, locale);
  const found = course && findLesson(course, lessonId);
  return found ? { title: `${found.lesson.title} · ${course.title}` } : {};
}

export default async function LessonPage({ params }: PageProps<"/[locale]/courses/[slug]/lessons/[lessonId]">) {
  const { locale, slug, lessonId } = await params;
  setRequestLocale(locale);
  const course = await getCourse(slug, locale);
  const found = course && findLesson(course, lessonId);
  if (!course || !found) notFound();
  const { lesson, previous, next } = found;
  const t = await getTranslations("Lesson");
  const tc = await getTranslations("Course");
  const lessonHref = (id: string) => `/courses/${course.slug}/lessons/${id}`;

  return (
    <>
      <section className="bg-[#111215] text-white">
        <div className="mx-auto max-w-6xl px-0 sm:px-8 sm:py-6">
          <div className="relative aspect-video w-full overflow-hidden bg-black sm:rounded-2xl">
            <Suspense fallback={<PlayerShell />}>
              <Player courseId={course.id} lessonId={lesson.id} captionLanguage={course.courseLanguage} title={lesson.title} path={lessonHref(lesson.id)} slug={course.slug} />
            </Suspense>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <p className="text-mute text-sm">
            <Link href={`/courses/${course.slug}`} className="hover:underline">
              {course.title}
            </Link>
            <span aria-hidden="true" className="mx-1.5">/</span>
            {tc("chapterTitle", { number: lesson.chapterNumber, title: lesson.chapter.title })}
          </p>
          <h1 className="mt-2 text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">{lesson.title}</h1>
          <nav className="mt-6 flex flex-wrap gap-3" aria-label={t("lessonNav")}>
            {previous ? (
              <Link href={lessonHref(previous.id)} className={buttonClasses("secondary")}>
                {t("previous")}
              </Link>
            ) : null}
            {next ? (
              <Link href={lessonHref(next.id)} className={buttonClasses("secondary")}>
                {t("next")}
              </Link>
            ) : null}
          </nav>
        </div>

        <nav aria-label={tc("syllabus")} className="self-start">
          <h2 className="mb-3 font-semibold">{tc("syllabus")}</h2>
          <ol className="border-line grid overflow-hidden rounded-2xl border text-sm">
            {course.chapters.map((ch, ci) => (
              <li key={ch.id}>
                <p className="bg-soft border-line border-b px-4 py-2 font-semibold dark:bg-white/5">
                  {tc("chapterTitle", { number: ci + 1, title: ch.title })}
                </p>
                <ol>
                  {ch.lessons.map((l) => (
                    <li key={l.id} className="border-line border-b last:border-b-0">
                      <Link
                        href={lessonHref(l.id)}
                        aria-current={l.id === lesson.id ? "page" : undefined}
                        className="hover:bg-soft flex min-h-11 items-center gap-2 px-4 py-2 aria-[current=page]:font-semibold aria-[current=page]:text-accent dark:hover:bg-white/5"
                      >
                        <span className="flex-1">{l.title}</span>
                        {l.isPreview ? <span className="text-accent text-xs font-semibold">{tc("preview")}</span> : null}
                      </Link>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </>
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

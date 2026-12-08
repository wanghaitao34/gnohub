import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { ActionForm, Field, fieldClass } from "@/components/admin/action-form";
import { AdminLoading, AdminShell, StatusBadge } from "@/components/admin/admin-shell";
import { getRegionConfig } from "@/config/region";
import { type AdminChapter, type AdminLesson, getCourse } from "@/core/admin/catalog";
import { formatDuration, formatMoneyInput } from "@/core/admin/input";
import * as s from "@/db/schema";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin";
import * as actions from "@/server/admin-actions";

const region = getRegionConfig();
const arrows = { up: "\u2191", down: "\u2193" };
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export default function AdminCoursePage(props: PageProps<"/[locale]/admin/courses/[id]">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"Admin">>>;

async function Content({ params }: PageProps<"/[locale]/admin/courses/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const data = isUuid(id) ? await getCourse(db, id) : null;
  if (!data) notFound();
  const { course, texts, prices, chapters } = data;
  const [t, tc, tl, tn] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Category"),
    getTranslations("Level"),
    getTranslations("LocaleSwitcher"),
  ]);
  const languageName = (l: string) => tn(`names.${l}` as "names.en");
  const errorValues = { locale: languageName(region.defaultLocale) };
  const title = texts[locale]?.title ?? texts[region.defaultLocale]?.title ?? course.slug;

  return (
    <AdminShell section="courses">
      <p className="text-mute mb-2 text-sm">
        <Link href="/admin" className="hover:underline">
          {t("course.back")}
        </Link>
      </p>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <StatusBadge status={course.status} label={t(`status.${course.status}`)} />
        {course.status === "published" ? (
          <Link href={`/courses/${course.slug}`} className="text-accent ml-auto text-sm hover:underline">
            {t("course.view")}
          </Link>
        ) : null}
      </div>

      <section className="border-line rounded-xl border p-5 sm:p-6">
        <h2 className="mb-5 text-lg font-semibold">{t("course.settings")}</h2>
        <ActionForm
          action={actions.saveCourseAction.bind(null, course.id)}
          className="space-y-8"
          errorValues={errorValues}
        >
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t("course.slug")} hint={t("course.slugHint")}>
              <input name="slug" required defaultValue={course.slug} className={fieldClass} />
            </Field>
            <Field label={t("course.status")} hint={t("course.statusHint")}>
              <select name="status" defaultValue={course.status} className={fieldClass}>
                {s.courseStatus.enumValues.map((v) => (
                  <option key={v} value={v}>
                    {t(`status.${v}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("course.instructorName")}>
              <input name="instructorName" required defaultValue={course.instructorName} className={fieldClass} />
            </Field>
            <Field label={t("course.category")}>
              <select name="category" defaultValue={course.category} className={fieldClass}>
                {s.courseCategory.enumValues.map((v) => (
                  <option key={v} value={v}>
                    {tc(v)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("course.level")}>
              <select name="level" defaultValue={course.level} className={fieldClass}>
                {s.courseLevel.enumValues.map((v) => (
                  <option key={v} value={v}>
                    {tl(v)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("course.courseLanguage")} hint={t("course.courseLanguageHint")}>
              <input name="courseLanguage" required defaultValue={course.courseLanguage} className={fieldClass} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="featured" defaultChecked={course.featured} className="size-4" />
            {t("course.featured")}
          </label>

          {region.locales.map((l) => {
            const text = texts[l];
            return (
              <fieldset key={l} className="space-y-4">
                <legend className="mb-1 font-semibold">{t("course.texts", { locale: languageName(l) })}</legend>
                {l !== region.defaultLocale ? <p className="text-mute text-xs">{t("course.textsHint")}</p> : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("course.courseTitle")}>
                    <input name={`title.${l}`} defaultValue={text?.title ?? ""} className={fieldClass} />
                  </Field>
                  <Field label={t("course.instructorTitle")}>
                    <input name={`instructorTitle.${l}`} defaultValue={text?.instructorTitle ?? ""} className={fieldClass} />
                  </Field>
                </div>
                <Field label={t("course.subtitle")}>
                  <input name={`subtitle.${l}`} defaultValue={text?.subtitle ?? ""} className={fieldClass} />
                </Field>
                <Field label={t("course.description")}>
                  <textarea name={`description.${l}`} rows={5} defaultValue={text?.description ?? ""} className={fieldClass} />
                </Field>
                <Field label={t("course.outcomes")} hint={t("course.outcomesHint")}>
                  <textarea name={`outcomes.${l}`} rows={4} defaultValue={text?.outcomes.join("\n") ?? ""} className={fieldClass} />
                </Field>
              </fieldset>
            );
          })}

          <fieldset>
            <legend className="mb-1 font-semibold">{t("course.prices")}</legend>
            <p className="text-mute mb-3 text-xs">{t("course.pricesHint")}</p>
            <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
              {region.markets.map((m) => {
                const price = prices[m.id];
                return (
                  <div key={m.id} className="grid grid-cols-[4.5rem_1fr_1fr] items-end gap-2">
                    <span className="pb-2 text-sm font-medium">
                      {m.id} <span className="text-mute text-xs">{m.currency}</span>
                    </span>
                    <Field label={t("course.amount")}>
                      <input name={`price.${m.id}`} inputMode="decimal" defaultValue={price ? formatMoneyInput(price.amountMinor, m.currency) : ""} className={fieldClass} />
                    </Field>
                    <Field label={t("course.compareAt")}>
                      <input
                        name={`compareAt.${m.id}`}
                        inputMode="decimal"
                        placeholder={t("form.optional")}
                        defaultValue={price ? formatMoneyInput(price.compareAtMinor, m.currency) : ""}
                        className={fieldClass}
                      />
                    </Field>
                  </div>
                );
              })}
            </div>
          </fieldset>
        </ActionForm>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">{t("course.outline")}</h2>
        <p className="text-mute mb-5 text-sm">{t("course.outlineHint")}</p>
        <ol className="space-y-6">
          {chapters.map((chapter, i) => (
            <ChapterBlock
              key={chapter.id}
              chapter={chapter}
              number={i + 1}
              first={i === 0}
              last={i === chapters.length - 1}
              t={t}
              languageName={languageName}
              errorValues={errorValues}
            />
          ))}
        </ol>
        <div className="border-line mt-6 rounded-xl border border-dashed p-5">
          <h3 className="mb-3 text-sm font-semibold">{t("course.addChapter")}</h3>
          <ActionForm action={actions.addChapterAction.bind(null, course.id)} reset className="space-y-3" submitLabel={t("form.add")} submitVariant="secondary" errorValues={errorValues}>
            <TitleInputs label="course.chapterTitle" t={t} languageName={languageName} />
          </ActionForm>
        </div>
      </section>
    </AdminShell>
  );
}

function TitleInputs({
  label,
  values,
  t,
  languageName,
}: {
  label: "course.chapterTitle" | "course.lessonTitle";
  values?: Record<string, string>;
  t: T;
  languageName: (l: string) => string;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {region.locales.map((l) => (
        <Field key={l} label={t(label, { locale: languageName(l) })}>
          <input
            name={`title.${l}`}
            required={l === region.defaultLocale}
            placeholder={l === region.defaultLocale ? undefined : t("form.optional")}
            defaultValue={values?.[l] ?? ""}
            className={fieldClass}
          />
        </Field>
      ))}
    </div>
  );
}

function MoveButtons({ up, down, first, last, t }: { up: () => Promise<void>; down: () => Promise<void>; first: boolean; last: boolean; t: T }) {
  const button = "border-line hover:bg-soft rounded-md border px-2 py-1 text-xs disabled:opacity-30 dark:hover:bg-white/5";
  return (
    <div className="flex gap-1">
      <form action={up}>
        <button type="submit" disabled={first} aria-label={t("form.moveUp")} title={t("form.moveUp")} className={button}>
          {arrows.up}
        </button>
      </form>
      <form action={down}>
        <button type="submit" disabled={last} aria-label={t("form.moveDown")} title={t("form.moveDown")} className={button}>
          {arrows.down}
        </button>
      </form>
    </div>
  );
}

function ChapterBlock({
  chapter,
  number,
  first,
  last,
  t,
  languageName,
  errorValues,
}: {
  chapter: AdminChapter;
  number: number;
  first: boolean;
  last: boolean;
  t: T;
  languageName: (l: string) => string;
  errorValues: Record<string, string>;
}) {
  return (
    <li className="border-line rounded-xl border">
      <div className="bg-soft flex flex-wrap items-start gap-3 rounded-t-xl p-4 dark:bg-white/5">
        <span className="text-mute pt-1 text-sm font-semibold whitespace-nowrap">{t("course.chapter", { number })}</span>
        <ActionForm
          action={actions.saveChapterAction.bind(null, chapter.id)}
          className="min-w-0 flex-1 space-y-3"
          submitVariant="secondary"
          errorValues={errorValues}
        >
          <TitleInputs label="course.chapterTitle" values={chapter.titles} t={t} languageName={languageName} />
        </ActionForm>
        <div className="flex flex-col items-end gap-2">
          <MoveButtons
            up={actions.moveChapterAction.bind(null, chapter.id, -1)}
            down={actions.moveChapterAction.bind(null, chapter.id, 1)}
            first={first}
            last={last}
            t={t}
          />
          {chapter.lessons.length === 0 ? (
            <ActionForm action={actions.deleteChapterAction.bind(null, chapter.id)} submitLabel={t("form.delete")} submitVariant="secondary" errorValues={errorValues} />
          ) : null}
        </div>
      </div>
      <ol className="divide-line divide-y">
        {chapter.lessons.length === 0 ? <li className="text-mute px-4 py-3 text-sm">{t("course.noLessons")}</li> : null}
        {chapter.lessons.map((lesson, i) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            number={`${number}.${i + 1}`}
            first={i === 0}
            last={i === chapter.lessons.length - 1}
            t={t}
            languageName={languageName}
            errorValues={errorValues}
          />
        ))}
      </ol>
      <div className="border-line border-t p-4">
        <details>
          <summary className="text-accent cursor-pointer text-sm font-medium">{t("course.addLesson")}</summary>
          <ActionForm action={actions.addLessonAction.bind(null, chapter.id)} reset className="mt-3 space-y-3" submitLabel={t("form.add")} submitVariant="secondary" errorValues={errorValues}>
            <TitleInputs label="course.lessonTitle" t={t} languageName={languageName} />
          </ActionForm>
        </details>
      </div>
    </li>
  );
}

function LessonRow({
  lesson,
  number,
  first,
  last,
  t,
  languageName,
  errorValues,
}: {
  lesson: AdminLesson;
  number: string;
  first: boolean;
  last: boolean;
  t: T;
  languageName: (l: string) => string;
  errorValues: Record<string, string>;
}) {
  const title = lesson.titles[region.defaultLocale] ?? Object.values(lesson.titles)[0] ?? "";
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <details className="min-w-0 flex-1">
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-mute w-8 tabular-nums">{number}</span>
          <span className="font-medium">{title}</span>
          <span className="text-mute tabular-nums">{formatDuration(lesson.durationSeconds)}</span>
          {lesson.isPreview ? <StatusBadge status="published" label={t("course.preview")} /> : null}
          <span className={lesson.videoId ? "text-mute text-xs" : "text-xs text-red-600 dark:text-red-400"}>
            {lesson.videoId ? t("course.hasVideo") : t("course.noVideo")}
          </span>
        </summary>
        <ActionForm
          action={actions.saveLessonAction.bind(null, lesson.id)}
          className="mt-4 space-y-4"
          errorValues={errorValues}
        >
          <TitleInputs label="course.lessonTitle" values={lesson.titles} t={t} languageName={languageName} />
          <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
            <Field label={t("course.duration")} hint={t("course.durationHint")}>
              <input name="duration" defaultValue={formatDuration(lesson.durationSeconds)} className={fieldClass} />
            </Field>
            <Field label={t("course.videoId")} hint={t("course.videoIdHint")}>
              <input name="videoId" defaultValue={lesson.videoId ?? ""} spellCheck={false} className={`${fieldClass} font-mono`} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isPreview" defaultChecked={lesson.isPreview} className="size-4" />
            {t("course.preview")}
          </label>
        </ActionForm>
        <details className="mt-4">
          <summary className="text-mute cursor-pointer text-xs">{t("form.delete")}</summary>
          <form action={actions.deleteLessonAction.bind(null, lesson.id)} className="mt-2 flex flex-wrap items-center gap-3">
            <span className="text-mute text-xs">{t("course.deleteLessonHint")}</span>
            <button type="submit" className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
              {t("form.confirmDelete")}
            </button>
          </form>
        </details>
      </details>
      <MoveButtons
        up={actions.moveLessonAction.bind(null, lesson.id, -1)}
        down={actions.moveLessonAction.bind(null, lesson.id, 1)}
        first={first}
        last={last}
        t={t}
      />
    </li>
  );
}

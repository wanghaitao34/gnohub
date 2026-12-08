import { getLocale, getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/button";
import { formatMoney } from "@/core/money/format";
import { Link } from "@/i18n/navigation";
import { pickResumeLesson } from "@/core/learning/progress";
import { viewerHasAllCourses } from "@/server/access";
import { viewerCourseProgress } from "@/server/progress";
import { getViewerPlans } from "@/server/billing";

/**
 * What the current visitor can do with a course: start or continue learning when they
 * are a member, otherwise subscribe (from the monthly price) or try a preview lesson.
 * Reads the session, so render it inside <Suspense> with <AccessBoxFallback>.
 */
export async function AccessBox({
  courseId,
  slug,
  lessonIds,
  previewLessonId,
  layout,
}: {
  courseId: string;
  slug: string;
  /** Every lesson in course order. */
  lessonIds: string[];
  previewLessonId: string | null;
  layout: "panel" | "bar";
}) {
  const [t, locale, member] = await Promise.all([getTranslations("Course"), getLocale(), viewerHasAllCourses()]);
  const bar = layout === "bar";
  const frame = bar ? "flex w-full items-center justify-between gap-4" : "grid gap-3";

  if (member) {
    const progress = await viewerCourseProgress(courseId);
    const resumeId = pickResumeLesson(lessonIds, progress);
    const targetId = resumeId ?? lessonIds[0] ?? null;
    const done = progress.filter((p) => p.completed).length;
    const total = lessonIds.length;
    return (
      <div className={frame}>
        {resumeId ? (
          <div className={bar ? "min-w-0 flex-1" : "grid gap-2"}>
            <p className="text-sm font-semibold tabular-nums">{t("progress", { done, total })}</p>
            <ProgressBar done={done} total={total} />
          </div>
        ) : (
          <p className="font-semibold">{t("member")}</p>
        )}
        {targetId ? (
          <Link href={`/courses/${slug}/lessons/${targetId}`} className={buttonClasses("primary", bar ? "shrink-0" : "w-full")}>
            {resumeId ? t("continueLearning") : t("startLearning")}
          </Link>
        ) : null}
      </div>
    );
  }

  const plans = await getViewerPlans();
  const monthly = plans.month;
  return (
    <div className={frame}>
      <div>
        <p className={bar ? "text-sm font-semibold" : "text-lg font-semibold"}>{t("membersOnly")}</p>
        {monthly ? (
          <p className="text-mute text-sm">{t("fromPrice", { price: formatMoney(monthly.amountMinor, monthly.currency, locale) })}</p>
        ) : null}
      </div>
      <div className={bar ? "flex gap-2" : "grid gap-2"}>
        <Link href="/pricing" className={buttonClasses("primary", bar ? "" : "w-full")}>
          {t("subscribe")}
        </Link>
        {previewLessonId && !bar ? (
          <Link href={`/courses/${slug}/lessons/${previewLessonId}`} className={buttonClasses("secondary", "w-full")}>
            {t("watchPreview")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** Holds the space while the visitor's state loads. */
export function AccessBoxFallback({ layout }: { layout: "panel" | "bar" }) {
  return layout === "bar" ? (
    <div className="flex w-full items-center justify-between gap-4">
      <span />
      <span className={buttonClasses("primary", "invisible")} aria-hidden="true" />
    </div>
  ) : (
    <div className="grid gap-3">
      <span className="h-12" />
      <span className={buttonClasses("primary", "invisible w-full")} aria-hidden="true" />
    </div>
  );
}

/** A thin bar showing the share of lessons finished. */
export function ProgressBar({ done, total }: { done: number; total: number }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <span className="bg-line block h-1.5 overflow-hidden rounded-full dark:bg-white/15" aria-hidden="true">
      <span className="bg-accent block h-full rounded-full" style={{ width: `${percent}%` }} />
    </span>
  );
}

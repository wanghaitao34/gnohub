import { getLocale, getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/button";
import { formatMoney } from "@/core/money/format";
import { Link } from "@/i18n/navigation";
import { viewerHasAllCourses } from "@/server/access";
import { getViewerPlans } from "@/server/billing";

/**
 * What the current visitor can do with a course: start learning when they are a
 * member, otherwise subscribe (from the monthly price) or try a preview lesson.
 * Reads the session, so render it inside <Suspense> with <AccessBoxFallback>.
 */
export async function AccessBox({
  slug,
  firstLessonId,
  previewLessonId,
  layout,
}: {
  slug: string;
  firstLessonId: string | null;
  previewLessonId: string | null;
  layout: "panel" | "bar";
}) {
  const [t, locale, member] = await Promise.all([getTranslations("Course"), getLocale(), viewerHasAllCourses()]);
  const bar = layout === "bar";
  const frame = bar ? "flex w-full items-center justify-between gap-4" : "grid gap-3";

  if (member) {
    return (
      <div className={frame}>
        <p className="font-semibold">{t("member")}</p>
        {firstLessonId ? (
          <Link href={`/courses/${slug}/lessons/${firstLessonId}`} className={buttonClasses("primary", bar ? "" : "w-full")}>
            {t("startLearning")}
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

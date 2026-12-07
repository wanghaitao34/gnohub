import { getTranslations } from "next-intl/server";
import { PriceTag } from "@/components/course/price-tag";
import { PurchaseButton } from "@/components/course/purchase-button";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Price } from "@/core/catalog/types";
import { getPurchaseView } from "@/server/commerce";

/**
 * Price and the buy / join / owned state for the current visitor. Reads the
 * session, so render it inside <Suspense> with <PurchaseBoxFallback>.
 */
export async function PurchaseBox({
  courseId,
  slug,
  firstLessonId,
  layout,
}: {
  courseId: string;
  slug: string;
  firstLessonId: string | null;
  layout: "panel" | "bar";
}) {
  const [t, { offer, owned }] = await Promise.all([getTranslations("Course"), getPurchaseView(courseId)]);
  const bar = layout === "bar";

  if (owned) {
    return (
      <div className={bar ? "flex w-full items-center justify-between gap-4" : "grid gap-3"}>
        <p className="font-semibold">{t("owned")}</p>
        {firstLessonId ? (
          <Link href={`/courses/${slug}/lessons/${firstLessonId}`} className={buttonClasses("primary", bar ? "" : "w-full")}>
            {t("startLearning")}
          </Link>
        ) : null}
      </div>
    );
  }

  if (!offer) {
    return <p className={bar ? "text-mute text-sm" : "text-mute"}>{t("notInMarket")}</p>;
  }

  const price: Price = { amountMinor: offer.amountMinor, compareAtMinor: offer.compareAtMinor, currency: offer.currency };
  return (
    <div className={bar ? "flex w-full items-center justify-between gap-4" : "grid gap-3"}>
      <PriceTag price={price} size={bar ? "md" : "lg"} />
      <PurchaseButton slug={slug} free={offer.amountMinor === 0} compact={bar} />
    </div>
  );
}

/** Shown while the visitor's own price loads: the default-market price, no action yet. */
export function PurchaseBoxFallback({ price, layout }: { price: Price; layout: "panel" | "bar" }) {
  return layout === "bar" ? (
    <div className="flex w-full items-center justify-between gap-4">
      <PriceTag price={price} />
      <span className={buttonClasses("primary", "invisible")} aria-hidden="true" />
    </div>
  ) : (
    <div className="grid gap-3">
      <PriceTag price={price} size="lg" />
      <span className={buttonClasses("primary", "invisible w-full")} aria-hidden="true" />
    </div>
  );
}

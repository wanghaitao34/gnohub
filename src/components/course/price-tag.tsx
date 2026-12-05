import { useLocale, useTranslations } from "next-intl";
import type { Price } from "@/core/catalog/types";
import { formatMoney } from "@/core/money/format";

export function PriceTag({ price, size = "md" }: { price: Price; size?: "md" | "lg" }) {
  const t = useTranslations("Common");
  const locale = useLocale();
  const big = size === "lg" ? "text-3xl" : "text-lg";
  if (price.amountMinor === 0) {
    return <span className={`${big} text-highlight font-bold`}>{t("free")}</span>;
  }
  return (
    <span className="inline-flex items-baseline gap-2 whitespace-nowrap">
      <span className={`${big} text-highlight font-bold tabular-nums`}>{formatMoney(price.amountMinor, price.currency, locale)}</span>
      {price.compareAtMinor && price.compareAtMinor > price.amountMinor ? (
        <s className="text-mute text-sm tabular-nums">{formatMoney(price.compareAtMinor, price.currency, locale)}</s>
      ) : null}
    </span>
  );
}

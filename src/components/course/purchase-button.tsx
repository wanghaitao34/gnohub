"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { purchaseAction, type PurchaseState } from "@/server/purchase-actions";

export function PurchaseButton({ slug, free, compact = false }: { slug: string; free: boolean; compact?: boolean }) {
  const t = useTranslations("Course");
  const [state, action, pending] = useActionState<PurchaseState, FormData>(purchaseAction, {});
  const error = state.error === "not-for-sale" ? t("notInMarket") : state.error ? t("paymentUnavailable") : null;

  return (
    <form action={action} className={compact ? "" : "grid gap-2"}>
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" disabled={pending} className={buttonClasses("primary", compact ? "" : "w-full")}>
        {pending && !free ? t("redirecting") : free ? t("joinFree") : t("buy")}
      </button>
      {error && !compact ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
      {!free && !compact ? <p className="text-mute text-sm">{t("securePayment")}</p> : null}
    </form>
  );
}

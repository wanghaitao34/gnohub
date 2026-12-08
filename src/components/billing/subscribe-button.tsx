"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { subscribeAction, type SubscribeState } from "@/server/billing-actions";

export function SubscribeButton({ interval, primary }: { interval: "month" | "year"; primary: boolean }) {
  const t = useTranslations("Pricing");
  const [state, action, pending] = useActionState<SubscribeState, FormData>(subscribeAction, {});
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="interval" value={interval} />
      <button type="submit" disabled={pending} className={buttonClasses(primary ? "primary" : "secondary", "w-full")}>
        {pending ? t("redirecting") : t(interval === "year" ? "subscribeYearly" : "subscribeMonthly")}
      </button>
      {state.error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {t("unavailable")}
        </p>
      ) : null}
    </form>
  );
}

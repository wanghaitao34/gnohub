"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { redeemAction, type RedeemState } from "@/server/billing-actions";

export function RedeemForm() {
  const t = useTranslations("Pricing");
  const format = useFormatter();
  const [state, action, pending] = useActionState<RedeemState, FormData>(redeemAction, {});
  return (
    <form action={action} className="grid gap-3">
      <label className="grid gap-1.5">
        <span className="text-sm font-medium">{t("redeemLabel")}</span>
        <span className="flex gap-2">
          <input
            name="code"
            required
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="border-line focus:border-accent min-h-11 min-w-0 flex-1 rounded-xl border bg-transparent px-4 font-mono tracking-wider uppercase outline-none"
          />
          <button type="submit" disabled={pending} className={buttonClasses("secondary")}>
            {pending ? t("redeeming") : t("redeem")}
          </button>
        </span>
      </label>
      <p role="status" className="text-sm">
        {state.error ? (
          <span className="text-red-600 dark:text-red-400">{t(`redeemErrors.${state.error}`)}</span>
        ) : state.permanent ? (
          <span className="text-emerald-700 dark:text-emerald-400">{t("redeemedPermanent")}</span>
        ) : state.endsAt ? (
          <span className="text-emerald-700 dark:text-emerald-400">
            {t("redeemed", { months: state.months ?? 0, date: format.dateTime(new Date(state.endsAt), { dateStyle: "long" }) })}
          </span>
        ) : null}
      </p>
    </form>
  );
}

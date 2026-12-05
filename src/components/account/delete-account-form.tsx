"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { deleteAccountAction, type DeleteState } from "@/server/account-actions";

export function DeleteAccountForm() {
  const t = useTranslations("Account");
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccountAction, {});

  return (
    <form action={action} className="space-y-4">
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="confirm" value="yes" className="mt-0.5 size-5 shrink-0" />
        <span>{t("confirm")}</span>
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={buttonClasses("secondary", "border-red-600 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950")}
      >
        {pending ? t("deleting") : t("delete")}
      </button>
    </form>
  );
}

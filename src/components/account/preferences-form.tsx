"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClasses } from "@/components/ui/button";
import type { Account } from "@/core/account/account";
import { savePreferencesAction, type PreferencesState } from "@/server/account-actions";

const field = "border-line focus:border-accent h-12 w-full rounded-xl border bg-transparent px-4 outline-none";

export function PreferencesForm({
  account,
  locales,
  markets,
}: {
  account: Account;
  locales: readonly string[];
  markets: readonly string[];
}) {
  const t = useTranslations("Account");
  const tl = useTranslations("LocaleSwitcher");
  const [state, action, pending] = useActionState<PreferencesState, FormData>(savePreferencesAction, {});

  return (
    // Keyed by the saved values so the fields remount with them after a save,
    // instead of React's post-action form reset restoring the old defaults.
    <form key={`${account.displayName}|${account.locale}|${account.market}`} action={action} className="space-y-6">
      <Field id="displayName" label={t("displayName")} hint={t("displayNameHint")}>
        <input id="displayName" aria-describedby="displayName-hint" name="displayName" defaultValue={account.displayName ?? ""} maxLength={60} autoComplete="name" className={field} />
      </Field>
      <Field id="locale" label={t("language")} hint={t("languageHint")}>
        <select id="locale" aria-describedby="locale-hint" name="locale" defaultValue={account.locale} className={field}>
          {locales.map((l) => (
            <option key={l} value={l}>
              {tl(`names.${l}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field id="market" label={t("market")} hint={t("marketHint")}>
        <select id="market" aria-describedby="market-hint" name="market" defaultValue={account.market} className={field}>
          {markets.map((m) => (
            <option key={m} value={m}>
              {t(`markets.${m}`)}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={buttonClasses("primary")}>
          {pending ? t("saving") : t("save")}
        </button>
        <p role="status" className="text-sm">
          {state.error ? (
            <span className="text-red-600 dark:text-red-400">{t(`errors.${state.error}`)}</span>
          ) : state.saved && !pending ? (
            t("saved")
          ) : null}
        </p>
      </div>
    </form>
  );
}

/** Label and hint for one control; the hint is linked as its description, not part of its name. */
function Field({ id, label, hint, children }: { id: string; label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      <p id={`${id}-hint`} className="text-mute text-sm">
        {hint}
      </p>
    </div>
  );
}

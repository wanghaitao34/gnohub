"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { signInAction, type SignInState } from "@/server/account-actions";

const input =
  "border-line focus:border-accent h-12 w-full rounded-xl border bg-transparent px-4 text-base outline-none";

export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("SignIn");
  const [state, action, pending] = useActionState<SignInState, FormData>(signInAction, { step: "email" });
  const error = state.error ? t(`errors.${state.error}`) : null;

  if (state.step === "email") {
    return (
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="intent" value="send" />
        <label className="block space-y-2">
          <span className="text-sm font-medium">{t("email")}</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.email}
            placeholder={t("emailPlaceholder")}
            aria-invalid={!!error}
            aria-describedby={error ? "sign-in-error" : undefined}
            className={input}
          />
        </label>
        {error && (
          <p id="sign-in-error" role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonClasses("primary", "w-full")}>
          {pending ? t("sending") : t("sendCode")}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-mute text-sm" role="status">
        {t("codeSent", { email: state.email })}
      </p>
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={next ?? ""} />
        <label className="block space-y-2">
          <span className="text-sm font-medium">{t("code")}</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
            aria-invalid={!!error}
            aria-describedby={error ? "sign-in-error" : undefined}
            className={`${input} tracking-[0.3em]`}
          />
        </label>
        {error && (
          <p id="sign-in-error" role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonClasses("primary", "w-full")}>
          {pending ? t("verifying") : t("verify")}
        </button>
      </form>
      <form action={action} className="flex flex-wrap gap-2">
        <input type="hidden" name="email" value={state.email} />
        <button type="submit" name="intent" value="send" disabled={pending} className={buttonClasses("ghost")}>
          {t("resend")}
        </button>
        <button type="submit" name="intent" value="restart" disabled={pending} className={buttonClasses("ghost")}>
          {t("changeEmail")}
        </button>
      </form>
    </div>
  );
}

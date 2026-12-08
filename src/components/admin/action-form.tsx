"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, startTransition } from "react";
import type { AdminFormState } from "@/server/admin-actions";

export const fieldClass =
  "border-line focus:border-accent w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none";

/**
 * A back-office form with a status line. Typed values survive a failed save
 * (React would otherwise reset the form after the action); `reset` clears the
 * form after a successful save, for "add" forms.
 */
export function ActionForm({
  action,
  children,
  className,
  reset = false,
  errorValues,
  submitLabel,
  submitVariant = "primary",
}: {
  action: (prev: AdminFormState, form: FormData) => Promise<AdminFormState>;
  children?: React.ReactNode;
  className?: string;
  reset?: boolean;
  errorValues?: Record<string, string>;
  submitLabel?: string;
  submitVariant?: "primary" | "secondary" | "danger";
}) {
  const t = useTranslations("Admin");
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (reset && state.ok) ref.current?.reset();
  }, [reset, state]);

  const variants = {
    primary: "bg-accent text-white hover:bg-accent/90",
    secondary: "border-line border hover:bg-soft dark:hover:bg-white/5",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };

  return (
    <form
      ref={ref}
      action={formAction}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className={className}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className={`inline-flex min-h-9 items-center rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-50 ${variants[submitVariant]}`}
        >
          {pending ? t("form.saving") : (submitLabel ?? t("form.save"))}
        </button>
        <p role="status" className="text-sm">
          {state.error ? (
            <span className="text-red-600 dark:text-red-400">{t(`errors.${state.error}` as "errors.invalid-field", errorValues)}</span>
          ) : state.ok && !pending && !reset ? (
            <span className="text-mute">{t("form.saved")}</span>
          ) : null}
        </p>
      </div>
    </form>
  );
}

/** A labelled input row. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="text-mute mt-1 block text-xs">{hint}</span> : null}
    </label>
  );
}

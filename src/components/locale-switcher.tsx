"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** A quiet globe button that opens a short list of interface languages. */
export function LocaleSwitcher({ tone = "light" }: { tone?: "light" | "dark" }) {
  const t = useTranslations("LocaleSwitcher");
  const locale = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={t("label")}
        aria-expanded={open}
        aria-controls={menuId}
        title={t("label")}
        onClick={() => setOpen((o) => !o)}
        className={`grid size-11 place-items-center rounded-full transition-colors ${
          tone === "dark"
            ? "text-white/70 hover:bg-white/10 hover:text-white"
            : "text-mute hover:text-ink hover:bg-soft dark:hover:bg-white/5 dark:hover:text-white"
        }`}
      >
        <GlobeIcon />
      </button>
      {open ? (
        <ul
          id={menuId}
          className="border-line bg-paper text-ink absolute right-0 z-30 mt-1 min-w-36 overflow-hidden rounded-xl border py-1 text-sm shadow-lg dark:bg-[#17191d] dark:text-white"
        >
          {routing.locales.map((l) => (
            <li key={l}>
              <Link
                href={pathname}
                locale={l}
                lang={l}
                aria-current={l === locale ? "true" : undefined}
                onClick={() => setOpen(false)}
                className="hover:bg-soft flex min-h-10 items-center justify-between gap-4 px-4 aria-[current=true]:font-semibold dark:hover:bg-white/5"
              >
                {t(`names.${l}`)}
                {l === locale ? <span aria-hidden="true" className="before:content-['✓']" /> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
    </svg>
  );
}

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { LocaleSwitcher } from "./locale-switcher";
import { UserNav } from "./user-nav";

export function SiteHeader() {
  const t = useTranslations("Header");
  return (
    <header className="border-line bg-paper/90 sticky top-0 z-30 border-b backdrop-blur dark:bg-[#111215]/90">
      {/* Full width: the logo sits in the top-left corner, the actions in the top-right. */}
      <div className="flex h-16 items-center gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" aria-label={t("home")} className="flex h-11 items-center">
          <Image src="/brand/logo.svg" alt="" width={140} height={30} priority className="h-6 w-auto sm:h-7 dark:invert" />
        </Link>
        <nav className="ml-auto flex items-center gap-1 text-sm font-medium whitespace-nowrap">
          <Link href="/courses" className="hover:bg-soft rounded-lg px-3 py-2 dark:hover:bg-white/5">{t("courses")}</Link>
          <Link href="/pricing" className="hover:bg-soft rounded-lg px-3 py-2 dark:hover:bg-white/5">{t("pricing")}</Link>
          <Link href="/account#learning" className="hover:bg-soft hidden rounded-lg px-3 py-2 sm:inline dark:hover:bg-white/5">{t("myLearning")}</Link>
          <Suspense fallback={<span className="inline-block w-16" />}>
            <UserNav />
          </Suspense>
        </nav>
        {/* The switcher reads the current path, which per-request routes only know at request time. */}
        <Suspense fallback={<span className="inline-block size-11" />}>
          <LocaleSwitcher />
        </Suspense>
      </div>
    </header>
  );
}

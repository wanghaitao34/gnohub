import Image from "next/image";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "./locale-switcher";
import { UserNav } from "./user-nav";

/** Slim dark bar for the learning view: logo top-left, then the course, then quiet actions. */
export function LearnHeader({ courseTitle, courseHref }: { courseTitle: string; courseHref: string }) {
  const t = useTranslations("Header");
  return (
    <header className="bg-ink flex h-14 items-center gap-3 px-4 text-white sm:gap-4 sm:px-6">
      <Link href="/" aria-label={t("home")} className="flex h-11 shrink-0 items-center">
        <Image src="/brand/logo.svg" alt="" width={120} height={26} priority className="h-5 w-auto invert sm:h-6" />
      </Link>
      <span aria-hidden="true" className="h-6 w-px shrink-0 bg-white/20" />
      <Link href={courseHref} className="min-w-0 truncate text-sm font-medium text-white/90 hover:text-white">
        {courseTitle}
      </Link>
      <div className="ml-auto flex shrink-0 items-center gap-1 text-sm font-medium">
        <Suspense fallback={<span className="inline-block w-12" />}>
          <UserNav tone="dark" />
        </Suspense>
        <Suspense fallback={<span className="inline-block size-11" />}>
          <LocaleSwitcher tone="dark" />
        </Suspense>
      </div>
    </header>
  );
}

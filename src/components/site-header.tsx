import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "./locale-switcher";

export function SiteHeader() {
  const t = useTranslations("Header");
  return (
    <header className="border-line border-b">
      <div className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3 sm:px-8">
        <Link href="/" aria-label={t("home")} className="flex h-11 items-center">
          <Image src="/brand/logo.svg" alt="" width={140} height={30} priority className="h-7 w-auto dark:invert" />
        </Link>
        <nav className="ml-auto flex items-center gap-1 text-sm font-medium">
          <Link href="/courses" className="hover:bg-soft rounded-lg px-3 py-2 dark:hover:bg-white/5">{t("courses")}</Link>
          <span className="text-mute px-3 py-2">{t("myLearning")}</span>
        </nav>
        <LocaleSwitcher />
      </div>
    </header>
  );
}

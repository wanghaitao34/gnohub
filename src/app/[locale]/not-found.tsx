import { useTranslations } from "next-intl";
import { SiteChrome } from "@/components/site-chrome";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <SiteChrome>
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
        <p className="text-mute mt-4">{t("body")}</p>
        <Link href="/courses" className={buttonClasses("primary", "mt-8")}>
          {t("cta")}
        </Link>
      </section>
    </SiteChrome>
  );
}

import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";

export default function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations("Home");

  return (
    <section className="mx-auto max-w-5xl px-4 py-24 sm:px-8 sm:py-32">
      <p className="text-highlight mb-4 text-sm font-medium">{t("status")}</p>
      <h1 className="max-w-3xl text-4xl leading-tight font-bold tracking-tight text-balance sm:text-6xl">
        {t("headline")}
      </h1>
      <p className="text-mute mt-6 max-w-xl text-lg">{t("lead")}</p>
    </section>
  );
}

import { useTranslations } from "next-intl";

export function SiteFooter() {
  const t = useTranslations("Footer");
  return (
    <footer className="border-line text-mute border-t">
      <div className="mx-auto max-w-5xl px-4 py-8 text-sm sm:px-8">
        {t("copyright", { year: 2026 })}
      </div>
    </footer>
  );
}

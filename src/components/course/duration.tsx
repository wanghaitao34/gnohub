import { useTranslations } from "next-intl";

export function useDuration() {
  const t = useTranslations("Common");
  return (seconds: number) => {
    const total = Math.round(seconds / 60);
    return t("duration", { hours: Math.floor(total / 60), minutes: total % 60 });
  };
}

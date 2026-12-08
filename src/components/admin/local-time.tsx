"use client";

import { useLocale } from "next-intl";

/** A timestamp in the reader's own time zone (the server runs in UTC). */
export function LocalTime({ value }: { value: Date | string }) {
  const locale = useLocale();
  const date = new Date(value);
  return (
    <time dateTime={date.toISOString()} suppressHydrationWarning>
      {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date)}
    </time>
  );
}

"use client";

import { useLocale } from "next-intl";

/** A timestamp in the reader's own time zone (the server runs in UTC). */
export function LocalTime({ value, dateOnly = false }: { value: Date | string; dateOnly?: boolean }) {
  const locale = useLocale();
  const date = new Date(value);
  const options: Intl.DateTimeFormatOptions = dateOnly ? { dateStyle: "medium" } : { dateStyle: "medium", timeStyle: "short" };
  return (
    <time dateTime={date.toISOString()} suppressHydrationWarning>
      {new Intl.DateTimeFormat(locale, options).format(date)}
    </time>
  );
}

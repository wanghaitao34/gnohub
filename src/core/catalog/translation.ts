/**
 * Pick the best translation for a locale: the exact locale, then each fallback in
 * order, then whatever exists so content is never blank.
 */
export function pickTranslation<T extends { locale: string }>(
  rows: readonly T[],
  locale: string,
  fallbacks: readonly string[] = [],
): T | undefined {
  for (const wanted of [locale, ...fallbacks]) {
    const hit = rows.find((r) => r.locale === wanted);
    if (hit) return hit;
  }
  return rows[0];
}

/** Escape LIKE wildcards in user input so "50%" searches for a literal percent sign. */
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (c) => `\\${c}`);
}

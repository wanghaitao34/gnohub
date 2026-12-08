import type { Currency, Locale } from "@/config/regions/types";
import { minorUnitDigits } from "@/core/money/format";
import * as s from "@/db/schema";

/**
 * Parsing and checking of what admins type into the back-office forms. Pure
 * functions: the server actions turn FormData into these inputs, the core
 * modules write the results.
 */

export type Result<T, E extends string> = { ok: true; value: T } | { ok: false; error: E };

const ok = <T,>(value: T) => ({ ok: true as const, value });
const fail = <E extends string>(error: E) => ({ ok: false as const, error });

/** URL part of a course: lowercase letters, digits and single hyphens. */
export function parseSlug(value: string): string | null {
  const slug = value.trim().toLowerCase();
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80 ? slug : null;
}

/**
 * A price typed as a decimal ("29", "29.9", "1,299.00") into the currency's minor
 * unit. Empty means "no price"; anything else that is not a valid amount is an error.
 */
export function parseMoney(value: string, currency: Currency): Result<number | null, "invalid-price"> {
  const text = value.trim().replace(/,/g, "");
  if (text === "") return ok(null);
  const digits = minorUnitDigits(currency);
  const pattern = digits > 0 ? new RegExp(`^\\d{1,7}(?:\\.\\d{1,${digits}})?$`) : /^\d{1,9}$/;
  if (!pattern.test(text)) return fail("invalid-price");
  const [whole, frac = ""] = text.split(".");
  return ok(Number(whole) * 10 ** digits + Number(frac.padEnd(digits, "0") || 0));
}

/** The minor-unit amount as the admin would type it: 2900 USD → "29.00". */
export function formatMoneyInput(amountMinor: number | null, currency: Currency): string {
  if (amountMinor === null) return "";
  const digits = minorUnitDigits(currency);
  return digits ? (amountMinor / 10 ** digits).toFixed(digits) : String(amountMinor);
}

/** Lesson length typed as "m:ss", "h:mm:ss" or plain seconds. Empty is 0. */
export function parseDuration(value: string): number | null {
  const text = value.trim();
  if (text === "") return 0;
  if (!/^\d+(?::\d{1,2}){0,2}$/.test(text)) return null;
  const parts = text.split(":").map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return null;
  return parts.reduce((total, p) => total * 60 + p, 0);
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const sec = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** One entry per non-empty line, e.g. the "what you'll learn" bullets. */
export function parseLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** A Cloudflare Stream video id (32 hex characters). Empty unlinks the video. */
export function parseVideoId(value: string): Result<string | null, "invalid-video"> {
  const id = value.trim().toLowerCase();
  if (id === "") return ok(null);
  return /^[0-9a-f]{32}$/.test(id) ? ok(id) : fail("invalid-video");
}

const oneOf = <T extends string>(values: readonly T[], value: string): T | null =>
  (values as readonly string[]).includes(value) ? (value as T) : null;

export type CourseTextInput = {
  title: string;
  subtitle: string;
  description: string;
  instructorTitle: string;
  outcomes: string[];
};

export type CourseInput = {
  slug: string;
  status: (typeof s.courseStatus.enumValues)[number];
  category: (typeof s.courseCategory.enumValues)[number];
  level: (typeof s.courseLevel.enumValues)[number];
  courseLanguage: string;
  instructorName: string;
  featured: boolean;
  /** Per interface locale; null removes that locale's text so the site falls back. */
  texts: Partial<Record<Locale, CourseTextInput | null>>;
  /** Per market: null takes the course off sale there. */
  prices: { market: string; currency: Currency; amountMinor: number | null; compareAtMinor: number | null }[];
};

export type CourseInputError =
  | "invalid-slug"
  | "invalid-field"
  | "missing-title"
  | "missing-instructor"
  | "invalid-price"
  | "compare-at-too-low";

/** Raw form values, keyed like the inputs: `title.zh-CN`, `price.INTL`, `compareAt.INTL`… */
export type FormValues = (name: string) => string;

/**
 * Check the course form. The default locale must have a title; another locale
 * left completely blank is removed and falls back to the default.
 */
export function validateCourseForm(
  get: FormValues,
  region: { locales: readonly Locale[]; defaultLocale: Locale; markets: readonly { id: string; currency: Currency }[] },
): Result<CourseInput, CourseInputError> {
  const slug = parseSlug(get("slug"));
  if (!slug) return fail("invalid-slug");
  const status = oneOf(s.courseStatus.enumValues, get("status"));
  const category = oneOf(s.courseCategory.enumValues, get("category"));
  const level = oneOf(s.courseLevel.enumValues, get("level"));
  const courseLanguage = get("courseLanguage").trim();
  if (!status || !category || !level || !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(courseLanguage)) {
    return fail("invalid-field");
  }
  const instructorName = get("instructorName").trim();
  if (!instructorName) return fail("missing-instructor");

  const texts: CourseInput["texts"] = {};
  for (const locale of region.locales) {
    const text: CourseTextInput = {
      title: get(`title.${locale}`).trim(),
      subtitle: get(`subtitle.${locale}`).trim(),
      description: get(`description.${locale}`).trim(),
      instructorTitle: get(`instructorTitle.${locale}`).trim(),
      outcomes: parseLines(get(`outcomes.${locale}`)),
    };
    const blank = !text.title && !text.subtitle && !text.description && !text.instructorTitle && !text.outcomes.length;
    if (blank && locale !== region.defaultLocale) texts[locale] = null;
    else if (!text.title) return fail("missing-title");
    else texts[locale] = text;
  }

  const prices: CourseInput["prices"] = [];
  for (const market of region.markets) {
    const amount = parseMoney(get(`price.${market.id}`), market.currency);
    const compareAt = parseMoney(get(`compareAt.${market.id}`), market.currency);
    if (!amount.ok || !compareAt.ok) return fail("invalid-price");
    if (amount.value === null && compareAt.value !== null) return fail("invalid-price");
    if (amount.value !== null && compareAt.value !== null && compareAt.value <= amount.value) {
      return fail("compare-at-too-low");
    }
    prices.push({ market: market.id, currency: market.currency, amountMinor: amount.value, compareAtMinor: compareAt.value });
  }

  return ok({ slug, status, category, level, courseLanguage, instructorName, featured: get("featured") === "on", texts, prices });
}

/** Titles of a chapter or lesson per locale; the default locale's is required, others may be empty. */
export function validateTitles(
  get: FormValues,
  region: { locales: readonly Locale[]; defaultLocale: Locale },
): Result<Partial<Record<Locale, string | null>>, "missing-title"> {
  const titles: Partial<Record<Locale, string | null>> = {};
  for (const locale of region.locales) {
    const title = get(`title.${locale}`).trim();
    if (!title && locale === region.defaultLocale) return fail("missing-title");
    titles[locale] = title || null;
  }
  return ok(titles);
}

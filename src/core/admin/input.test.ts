import { describe, expect, it } from "vitest";
import type { Locale } from "@/config/regions/types";
import {
  formatDuration,
  formatMoneyInput,
  parseDuration,
  parseLines,
  parseMoney,
  parseSlug,
  parseVideoId,
  validateCourseForm,
  validateTitles,
} from "./input";

const region = {
  locales: ["zh-CN", "en"] as Locale[],
  defaultLocale: "zh-CN" as Locale,
  markets: [
    { id: "INTL", currency: "USD" as const },
    { id: "HK", currency: "HKD" as const },
  ],
};

const form = (values: Record<string, string>) => (name: string) => values[name] ?? "";

const valid = {
  slug: "ai-literacy",
  status: "published",
  category: "ai",
  level: "beginner",
  courseLanguage: "zh",
  instructorName: "经本正一",
  "title.zh-CN": "AI 素养课",
  "outcomes.zh-CN": " 第一条 \n\n第二条\n",
  "price.INTL": "29",
};

describe("admin input", () => {
  it("accepts lowercase slugs with single hyphens only", () => {
    expect(parseSlug(" AI-Literacy ")).toBe("ai-literacy");
    expect(parseSlug("ai--literacy")).toBeNull();
    expect(parseSlug("ai literacy")).toBeNull();
    expect(parseSlug("-ai")).toBeNull();
  });

  it("turns typed prices into minor units", () => {
    expect(parseMoney("29", "USD")).toEqual({ ok: true, value: 2900 });
    expect(parseMoney("29.9", "USD")).toEqual({ ok: true, value: 2990 });
    expect(parseMoney("1,299.05", "USD")).toEqual({ ok: true, value: 129905 });
    expect(parseMoney("0", "USD")).toEqual({ ok: true, value: 0 });
    expect(parseMoney(" ", "USD")).toEqual({ ok: true, value: null });
    expect(parseMoney("29.999", "USD").ok).toBe(false);
    expect(parseMoney("-1", "USD").ok).toBe(false);
    expect(parseMoney("abc", "USD").ok).toBe(false);
    expect(parseMoney("1500", "JPY")).toEqual({ ok: true, value: 1500 });
    expect(parseMoney("15.5", "JPY").ok).toBe(false);
    expect(formatMoneyInput(2990, "USD")).toBe("29.90");
    expect(formatMoneyInput(null, "USD")).toBe("");
  });

  it("reads lesson lengths as m:ss, h:mm:ss or seconds", () => {
    expect(parseDuration("7:05")).toBe(425);
    expect(parseDuration("1:02:03")).toBe(3723);
    expect(parseDuration("90")).toBe(90);
    expect(parseDuration("")).toBe(0);
    expect(parseDuration("7:65")).toBeNull();
    expect(parseDuration("seven")).toBeNull();
    expect(formatDuration(425)).toBe("7:05");
    expect(formatDuration(3723)).toBe("1:02:03");
  });

  it("splits lines and checks Stream video ids", () => {
    expect(parseLines(" a \r\n\n b ")).toEqual(["a", "b"]);
    expect(parseVideoId(" 897E56157A0B2DFECD3759F4719AF6CD ")).toEqual({ ok: true, value: "897e56157a0b2dfecd3759f4719af6cd" });
    expect(parseVideoId("")).toEqual({ ok: true, value: null });
    expect(parseVideoId("not-a-video").ok).toBe(false);
  });

  describe("course form", () => {
    it("accepts a complete form and drops a blank other language", () => {
      const r = validateCourseForm(form(valid), region);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value.texts["zh-CN"]?.outcomes).toEqual(["第一条", "第二条"]);
      expect(r.value.texts.en).toBeNull();
      expect(r.value.featured).toBe(false);
      expect(r.value.prices).toEqual([
        { market: "INTL", currency: "USD", amountMinor: 2900, compareAtMinor: null },
        { market: "HK", currency: "HKD", amountMinor: null, compareAtMinor: null },
      ]);
    });

    it("requires a title in the default language, and in any other language that has text", () => {
      expect(validateCourseForm(form({ ...valid, "title.zh-CN": "" }), region)).toEqual({ ok: false, error: "missing-title" });
      expect(validateCourseForm(form({ ...valid, "subtitle.en": "Hi" }), region)).toEqual({ ok: false, error: "missing-title" });
    });

    it("rejects bad slugs, unknown options and bad prices", () => {
      expect(validateCourseForm(form({ ...valid, slug: "AI 课" }), region)).toEqual({ ok: false, error: "invalid-slug" });
      expect(validateCourseForm(form({ ...valid, status: "archived" }), region)).toEqual({ ok: false, error: "invalid-field" });
      expect(validateCourseForm(form({ ...valid, instructorName: " " }), region)).toEqual({ ok: false, error: "missing-instructor" });
      expect(validateCourseForm(form({ ...valid, "price.INTL": "2x" }), region)).toEqual({ ok: false, error: "invalid-price" });
      expect(validateCourseForm(form({ ...valid, "price.INTL": "", "compareAt.INTL": "49" }), region)).toEqual({ ok: false, error: "invalid-price" });
      expect(validateCourseForm(form({ ...valid, "compareAt.INTL": "29" }), region)).toEqual({ ok: false, error: "compare-at-too-low" });
    });
  });

  it("requires only the default language's chapter or lesson title", () => {
    expect(validateTitles(form({ "title.zh-CN": " 第一章 " }), region)).toEqual({ ok: true, value: { "zh-CN": "第一章", en: null } });
    expect(validateTitles(form({ "title.en": "Chapter 1" }), region)).toEqual({ ok: false, error: "missing-title" });
  });
});

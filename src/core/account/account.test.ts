import { describe, expect, it } from "vitest";
import { globalRegion } from "@/config/regions/global";
import { validatePreferences } from "./account";

describe("validatePreferences", () => {
  it("accepts a locale and market this region offers", () => {
    expect(validatePreferences({ displayName: "  Ann ", locale: "zh-CN", market: "HK" }, globalRegion)).toEqual({
      ok: true,
      value: { displayName: "Ann", locale: "zh-CN", market: "HK" },
    });
  });
  it("treats a blank name as no name", () => {
    const r = validatePreferences({ displayName: "   ", locale: "en", market: "US" }, globalRegion);
    expect(r.ok && r.value.displayName).toBeNull();
  });
  it("keeps language and market independent", () => {
    // Chinese interface with US pricing is a valid combination.
    expect(validatePreferences({ locale: "zh-CN", market: "US" }, globalRegion).ok).toBe(true);
  });
  it("rejects values from another region", () => {
    expect(validatePreferences({ locale: "en", market: "CN" }, globalRegion)).toEqual({ ok: false, error: "invalid-market" });
    expect(validatePreferences({ locale: "ja", market: "US" }, globalRegion)).toEqual({ ok: false, error: "invalid-locale" });
  });
  it("limits the display name", () => {
    expect(validatePreferences({ displayName: "x".repeat(61), locale: "en", market: "US" }, globalRegion)).toEqual({
      ok: false,
      error: "display-name-too-long",
    });
  });
});

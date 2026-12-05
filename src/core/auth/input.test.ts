import { describe, expect, it } from "vitest";
import { normalizeCode, normalizeEmail, safeNextPath } from "./input";

describe("normalizeEmail", () => {
  it("trims and lower-cases", () => {
    expect(normalizeEmail("  Ann@Example.COM ")).toBe("ann@example.com");
  });
  it("rejects non-addresses", () => {
    for (const v of ["", "ann", "ann@", "@x.com", "a b@x.com", 42, null]) {
      expect(normalizeEmail(v)).toBeNull();
    }
  });
});

describe("normalizeCode", () => {
  it("accepts digits with spaces", () => {
    expect(normalizeCode(" 123 456 ")).toBe("123456");
  });
  it("rejects letters and short codes", () => {
    expect(normalizeCode("12a456")).toBeNull();
    expect(normalizeCode("12345")).toBeNull();
  });
});

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/courses/x?y=1")).toBe("/courses/x?y=1");
  });
  it("falls back for other sites and junk", () => {
    for (const v of ["https://evil.test", "//evil.test", "/\\evil.test", "courses", "/a\nb", undefined]) {
      expect(safeNextPath(v)).toBe("/account");
    }
  });
});

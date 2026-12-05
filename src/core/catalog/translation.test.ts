import { describe, expect, it } from "vitest";
import { escapeLike, pickTranslation } from "./translation";

const rows = [
  { locale: "en", title: "Hello" },
  { locale: "zh-CN", title: "你好" },
];

describe("pickTranslation", () => {
  it("prefers the exact locale", () => {
    expect(pickTranslation(rows, "zh-CN")?.title).toBe("你好");
  });
  it("falls back in order", () => {
    expect(pickTranslation(rows, "ja", ["zh-CN", "en"])?.title).toBe("你好");
  });
  it("falls back to any translation rather than nothing", () => {
    expect(pickTranslation([{ locale: "zh-CN", title: "你好" }], "ja", ["en"])?.title).toBe("你好");
    expect(pickTranslation([], "en")).toBeUndefined();
  });
});

describe("escapeLike", () => {
  it("escapes LIKE wildcards", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });
});

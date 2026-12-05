import { describe, expect, it } from "vitest";
import { formatMoney, minorUnitDigits } from "./format";

describe("minorUnitDigits", () => {
  it("follows ISO 4217", () => {
    expect(minorUnitDigits("USD")).toBe(2);
    expect(minorUnitDigits("CNY")).toBe(2);
    expect(minorUnitDigits("JPY")).toBe(0);
  });
});

describe("formatMoney", () => {
  it("formats minor units in the interface locale", () => {
    expect(formatMoney(2999, "USD", "en")).toBe("$29.99");
    expect(formatMoney(29900, "CNY", "zh-CN")).toBe("¥299.00");
    expect(formatMoney(1500, "JPY", "en")).toBe("¥1,500");
  });

  it("keeps currency independent of the interface language", () => {
    expect(formatMoney(2999, "USD", "zh-CN")).toBe("US$29.99");
  });

  it("rejects non-integer amounts", () => {
    expect(() => formatMoney(29.9, "USD", "en")).toThrow(RangeError);
  });
});

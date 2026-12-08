import { describe, expect, it } from "vitest";
import { addMonths, generateRedeemCode, normalizeRedeemCode } from "./redeem";

describe("redeem codes", () => {
  it("compares codes without case, spaces or hyphens", () => {
    expect(normalizeRedeemCode(" gift-2027 a ")).toBe("GIFT2027A");
  });

  it("generates codes without look-alike characters", () => {
    const codes = Array.from({ length: 200 }, () => generateRedeemCode());
    expect(codes.every((c) => /^[A-HJ-NP-Z2-9]{10}$/.test(c) && !/[01IOL]/.test(c))).toBe(true);
    expect(new Set(codes).size).toBe(200);
  });

  it("adds calendar months, keeping the day or using the month's last day", () => {
    expect(addMonths(new Date("2026-12-08T04:00:00Z"), 1).toISOString()).toBe("2027-01-08T04:00:00.000Z");
    expect(addMonths(new Date("2027-01-31T00:00:00Z"), 1).toISOString()).toBe("2027-02-28T00:00:00.000Z");
    expect(addMonths(new Date("2028-01-31T00:00:00Z"), 1).toISOString()).toBe("2028-02-29T00:00:00.000Z");
    expect(addMonths(new Date("2026-12-08T00:00:00Z"), 12).toISOString()).toBe("2027-12-08T00:00:00.000Z");
  });
});

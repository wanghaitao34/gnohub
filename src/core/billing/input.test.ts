import { describe, expect, it } from "vitest";
import { parseCouponForm, parseEndDate, parsePlanPrices, parseRedeemForm } from "./input";

const form = (values: Record<string, string>) => (name: string) => values[name] ?? "";
const region = {
  markets: [
    { id: "INTL" as const, currency: "USD" as const },
    { id: "HK" as const, currency: "HKD" as const },
  ],
  defaultMarket: "INTL" as const,
};
const now = new Date("2026-12-08T00:00:00Z");

describe("billing input", () => {
  it("reads plan prices per market and interval; other markets may be left empty", () => {
    const r = parsePlanPrices(form({ "price.INTL.month": "19.9", "price.INTL.year": "99", "price.HK.year": "780" }), region);
    expect(r).toEqual({
      ok: true,
      value: [
        { market: "INTL", currency: "USD", interval: "month", amountMinor: 1990 },
        { market: "INTL", currency: "USD", interval: "year", amountMinor: 9900 },
        { market: "HK", currency: "HKD", interval: "month", amountMinor: null },
        { market: "HK", currency: "HKD", interval: "year", amountMinor: 78000 },
      ],
    });
  });

  it("keeps both default-market prices and refuses zero or bad amounts", () => {
    expect(parsePlanPrices(form({ "price.INTL.month": "19.9" }), region)).toEqual({ ok: false, error: "missing-default-price" });
    expect(parsePlanPrices(form({ "price.INTL.month": "0", "price.INTL.year": "99" }), region)).toEqual({ ok: false, error: "invalid-price" });
    expect(parsePlanPrices(form({ "price.INTL.month": "abc", "price.INTL.year": "99" }), region)).toEqual({ ok: false, error: "invalid-price" });
  });

  it("reads end dates as the end of that day, in the future only", () => {
    expect(parseEndDate("", now)).toEqual({ ok: true, value: null });
    expect(parseEndDate("2027-01-31", now)).toEqual({ ok: true, value: new Date("2027-01-31T23:59:59Z") });
    expect(parseEndDate("2026-12-07", now).ok).toBe(false);
    expect(parseEndDate("2027-02-30", now).ok).toBe(false);
  });

  it("reads the redeem code form: a chosen code, or a number of random ones", () => {
    expect(parseRedeemForm(form({ code: "welcome-2027", quantity: "50", months: "3", maxRedemptions: "100", note: " 活动 " }), now)).toEqual({
      ok: true,
      value: { code: "WELCOME2027", quantity: 1, months: 3, maxRedemptions: 100, expiresAt: null, note: "活动" },
    });
    expect(parseRedeemForm(form({ quantity: "20", months: "1" }), now)).toEqual({
      ok: true,
      value: { code: null, quantity: 20, months: 1, maxRedemptions: 1, expiresAt: null, note: null },
    });
    expect(parseRedeemForm(form({ code: "AB", months: "1" }), now)).toEqual({ ok: false, error: "invalid-code" });
    expect(parseRedeemForm(form({ quantity: "500", months: "1" }), now)).toEqual({ ok: false, error: "invalid-quantity" });
    expect(parseRedeemForm(form({ months: "0" }), now)).toEqual({ ok: false, error: "invalid-months" });
    expect(parseRedeemForm(form({ months: "1", maxRedemptions: "0" }), now)).toEqual({ ok: false, error: "invalid-uses" });
  });

  it("reads a lifetime redeem code: months is null and the months field is ignored", () => {
    expect(parseRedeemForm(form({ code: "forever", permanent: "on", months: "" }), now)).toEqual({
      ok: true,
      value: { code: "FOREVER", quantity: 1, months: null, maxRedemptions: 1, expiresAt: null, note: null },
    });
    expect(parseRedeemForm(form({ permanent: "on", months: "999" }), now)).toMatchObject({ ok: true, value: { months: null } });
    expect(parseRedeemForm(form({ months: "" }), now)).toEqual({ ok: false, error: "invalid-months" });
  });

  it("reads coupons as a percentage or an amount off, for a duration", () => {
    expect(parseCouponForm(form({ code: "welcome20", kind: "percent", percent: "20", duration: "once" }), "USD", now)).toEqual({
      ok: true,
      value: { code: "WELCOME20", percentOff: 20, duration: "once", durationInMonths: null, maxRedemptions: null, expiresAt: null },
    });
    expect(
      parseCouponForm(form({ code: "FIVE", kind: "amount", amount: "5", duration: "repeating", durationInMonths: "3", maxRedemptions: "10" }), "USD", now),
    ).toEqual({
      ok: true,
      value: { code: "FIVE", amountOffMinor: 500, currency: "USD", duration: "repeating", durationInMonths: 3, maxRedemptions: 10, expiresAt: null },
    });
    expect(parseCouponForm(form({ code: "X", kind: "percent", percent: "20", duration: "once" }), "USD", now)).toEqual({ ok: false, error: "invalid-code" });
    expect(parseCouponForm(form({ code: "BIG", kind: "percent", percent: "120", duration: "once" }), "USD", now)).toEqual({ ok: false, error: "invalid-discount" });
    expect(parseCouponForm(form({ code: "ZERO", kind: "amount", amount: "0", duration: "once" }), "USD", now)).toEqual({ ok: false, error: "invalid-discount" });
    expect(parseCouponForm(form({ code: "REP", kind: "percent", percent: "10", duration: "repeating" }), "USD", now)).toEqual({ ok: false, error: "invalid-months" });
  });
});

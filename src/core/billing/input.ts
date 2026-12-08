import type { Currency, RegionConfig } from "@/config/regions/types";
import { parseMoney, type Result } from "@/core/admin/input";
import type { BillingInterval, CouponInput } from "@/core/providers/payment";
import { intervals } from "./billing";
import { normalizeRedeemCode, type NewRedeemCodes } from "./redeem";

/** Parsing of the back-office billing forms. Pure functions, like core/admin/input. */

const ok = <T,>(value: T) => ({ ok: true as const, value });
const fail = <E extends string>(error: E) => ({ ok: false as const, error });

type Get = (name: string) => string;

export type PlanPriceInput = { market: string; currency: Currency; interval: BillingInterval; amountMinor: number | null };

/**
 * Plan prices typed per market and interval (`price.INTL.month`…). Empty removes a
 * market's price, and the market then uses the default market's. The default
 * market must keep both prices, or nobody could subscribe.
 */
export function parsePlanPrices(get: Get, region: Pick<RegionConfig, "markets" | "defaultMarket">): Result<PlanPriceInput[], "invalid-price" | "missing-default-price"> {
  const out: PlanPriceInput[] = [];
  for (const market of region.markets) {
    for (const interval of intervals) {
      const amount = parseMoney(get(`price.${market.id}.${interval}`), market.currency);
      if (!amount.ok || amount.value === 0) return fail("invalid-price");
      if (market.id === region.defaultMarket && amount.value === null) return fail("missing-default-price");
      out.push({ market: market.id, currency: market.currency, interval, amountMinor: amount.value });
    }
  }
  return ok(out);
}

function parseInteger(value: string, min: number, max: number): number | null {
  const text = value.trim();
  if (!/^\d{1,7}$/.test(text)) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
}

/** A date typed as YYYY-MM-DD: valid through the end of that day (UTC). Empty is no end date. */
export function parseEndDate(value: string, now: Date): Result<Date | null, "invalid-date"> {
  const text = value.trim();
  if (!text) return ok(null);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return fail("invalid-date");
  const date = new Date(`${text}T23:59:59Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text || date <= now) return fail("invalid-date");
  return ok(date);
}

export type RedeemFormError = "invalid-code" | "invalid-quantity" | "invalid-months" | "invalid-uses" | "invalid-date";

export function parseRedeemForm(get: Get, now: Date): Result<NewRedeemCodes, RedeemFormError> {
  const typed = get("code").trim();
  const code = typed ? normalizeRedeemCode(typed) : null;
  if (code !== null && !/^[A-Z0-9]{4,32}$/.test(code)) return fail("invalid-code");
  const quantity = code ? 1 : parseInteger(get("quantity") || "1", 1, 200);
  if (quantity === null) return fail("invalid-quantity");
  // "permanent" checked: membership forever, the months field is ignored.
  const months = get("permanent") ? null : parseInteger(get("months"), 1, 36);
  if (months === null && !get("permanent")) return fail("invalid-months");
  const maxRedemptions = parseInteger(get("maxRedemptions") || "1", 1, 100000);
  if (maxRedemptions === null) return fail("invalid-uses");
  const expiresAt = parseEndDate(get("expiresAt"), now);
  if (!expiresAt.ok) return expiresAt;
  const note = get("note").trim().slice(0, 200) || null;
  return ok({ code, quantity, months, maxRedemptions, expiresAt: expiresAt.value, note });
}

export type CouponFormError = "invalid-code" | "invalid-discount" | "invalid-months" | "invalid-uses" | "invalid-date";

/** A coupon code people type at checkout, with a percentage or a fixed amount off. */
export function parseCouponForm(get: Get, currency: Currency, now: Date): Result<CouponInput, CouponFormError> {
  const code = get("code").trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(code)) return fail("invalid-code");

  const duration = (["once", "repeating", "forever"] as const).find((d) => d === get("duration"));
  if (!duration) return fail("invalid-months");
  const durationInMonths = duration === "repeating" ? parseInteger(get("durationInMonths"), 1, 36) : null;
  if (duration === "repeating" && durationInMonths === null) return fail("invalid-months");

  const usesText = get("maxRedemptions").trim();
  const maxRedemptions = usesText ? parseInteger(usesText, 1, 100000) : null;
  if (usesText && maxRedemptions === null) return fail("invalid-uses");
  const expiresAt = parseEndDate(get("expiresAt"), now);
  if (!expiresAt.ok) return expiresAt;
  const common = { code, duration, durationInMonths, maxRedemptions, expiresAt: expiresAt.value };

  if (get("kind") === "amount") {
    const amount = parseMoney(get("amount"), currency);
    if (!amount.ok || !amount.value) return fail("invalid-discount");
    return ok({ ...common, amountOffMinor: amount.value, currency });
  }
  const percent = Number(get("percent").trim());
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(get("percent").trim()) || percent <= 0 || percent > 100) return fail("invalid-discount");
  return ok({ ...common, percentOff: percent });
}

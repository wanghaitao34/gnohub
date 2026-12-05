import type { Currency } from "@/config/regions/types";

/** Number of minor units per major unit, from the runtime's ISO 4217 data (e.g. JPY = 0, USD = 2). */
export function minorUnitDigits(currency: Currency): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits ?? 2;
}

/**
 * Amounts are stored as integers in the currency's minor unit (cents, fen…) to avoid
 * floating point errors. This turns one into a localized display string.
 */
export function formatMoney(amountMinor: number, currency: Currency, locale: string): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`amountMinor must be a safe integer, got ${amountMinor}`);
  }
  const digits = minorUnitDigits(currency);
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(
    amountMinor / 10 ** digits,
  );
}

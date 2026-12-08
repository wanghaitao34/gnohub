"use server";

import { refresh } from "next/cache";
import { getRegionConfig } from "@/config/region";
import { setPlanPrice } from "@/core/billing/billing";
import { parseCouponForm, parsePlanPrices, parseRedeemForm } from "@/core/billing/input";
import { createRedeemCodes, setRedeemCodeActive } from "@/core/billing/redeem";
import { db } from "@/db/client";
import { requireAdmin } from "@/server/admin";
import type { AdminFormState } from "@/server/admin-actions";
import { stripeConfigured, stripePayments } from "@/server/payments/stripe";

const region = getRegionConfig();
const reader = (form: FormData) => (name: string) => String(form.get(name) ?? "");

export async function savePlanPricesAction(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const prices = parsePlanPrices(reader(form), region);
  if (!prices.ok) return { error: prices.error };
  for (const p of prices.value) await setPlanPrice(db, p);
  refresh();
  return { ok: true };
}

export async function createRedeemCodesAction(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const input = parseRedeemForm(reader(form), new Date());
  if (!input.ok) return { error: input.error };
  const result = await createRedeemCodes(db, input.value);
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true };
}

export async function setRedeemCodeActiveAction(id: string, active: boolean) {
  await requireAdmin();
  await setRedeemCodeActive(db, id, active);
  refresh();
}

const defaultCurrency = region.markets.find((m) => m.id === region.defaultMarket)!.currency;

export async function createCouponAction(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  if (!stripeConfigured()) return { error: "stripe-missing" };
  const input = parseCouponForm(reader(form), defaultCurrency, new Date());
  if (!input.ok) return { error: input.error };
  try {
    await stripePayments.createCoupon(input.value);
  } catch (e) {
    console.error("Coupon not created", e);
    // Stripe refuses a code that already exists.
    return { error: "coupon-failed" };
  }
  refresh();
  return { ok: true };
}

export async function deactivateCouponAction(id: string) {
  await requireAdmin();
  await stripePayments.deactivateCoupon(id);
  refresh();
}

"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect as redirectExternal } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getRegionConfig } from "@/config/region";
import { getBillingCustomerId, getMembership } from "@/core/billing/billing";
import { redeemCode, type RedeemError } from "@/core/billing/redeem";
import { db } from "@/db/client";
import { getPathname, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { getViewerPlans } from "@/server/billing";
import { stripePayments } from "@/server/payments/stripe";

const region = getRegionConfig();

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : region.siteUrl;
}

export type SubscribeState = { error?: "unavailable" };

/**
 * Subscribe to the monthly or yearly plan. Visitors sign in first and come back to
 * the pricing page. Price, currency and market come from the server, never the form.
 */
export async function subscribeAction(_prev: SubscribeState, form: FormData): Promise<SubscribeState> {
  const locale = await getLocale();
  const user = await getCurrentUser();
  if (!user) return redirect({ href: `/sign-in?next=${encodeURIComponent("/pricing")}`, locale });
  // Already subscribed: changes go through the billing portal, not a second subscription.
  // A member forever has nothing to pay for.
  const membership = await getMembership(db, user.id);
  if (membership?.kind === "subscription" || (membership && membership.endsAt === null)) return redirect({ href: "/account", locale });

  const interval = form.get("interval") === "year" ? "year" : "month";
  const price = (await getViewerPlans())[interval];
  if (!price) return { error: "unavailable" };

  const base = await origin();
  let checkoutUrl: string;
  try {
    const t = await getTranslations("Pricing");
    const checkout = await stripePayments.createSubscriptionCheckout({
      userId: user.id,
      priceId: price.id,
      amountMinor: price.amountMinor,
      currency: price.currency,
      interval,
      productName: t("productName"),
      customerId: await getBillingCustomerId(db, user.id, "stripe"),
      customerEmail: user.email,
      locale,
      successUrl: base + getPathname({ href: "/checkout", locale }),
      cancelUrl: base + getPathname({ href: "/pricing", locale }),
    });
    checkoutUrl = checkout.redirectUrl;
  } catch (e) {
    console.error("Checkout could not start", e);
    return { error: "unavailable" };
  }
  redirectExternal(checkoutUrl);
}

export type RedeemState = { error?: RedeemError; endsAt?: string; months?: number; permanent?: boolean };

export async function redeemAction(_prev: RedeemState, form: FormData): Promise<RedeemState> {
  const user = await getCurrentUser();
  if (!user) return redirect({ href: `/sign-in?next=${encodeURIComponent("/pricing")}`, locale: await getLocale() });
  const result = await redeemCode(db, user.id, String(form.get("code") ?? ""));
  if (!result.ok) return { error: result.error };
  refresh();
  if (result.endsAt === null || result.months === null) return { permanent: true };
  return { endsAt: result.endsAt.toISOString(), months: result.months };
}

/** Open Stripe's billing portal: payment method, invoices, cancel or switch plan. */
export async function billingPortalAction() {
  const locale = await getLocale();
  const user = await getCurrentUser();
  if (!user) return redirect({ href: "/sign-in?next=/account", locale });
  const customerId = await getBillingCustomerId(db, user.id, "stripe");
  if (!customerId) return redirect({ href: "/pricing", locale });
  const portal = await stripePayments.createBillingPortal(customerId, (await origin()) + getPathname({ href: "/account", locale }), locale);
  redirectExternal(portal.url);
}

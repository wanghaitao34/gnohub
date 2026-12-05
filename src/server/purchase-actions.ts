"use server";

import { headers } from "next/headers";
import { redirect as redirectExternal } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getRegionConfig } from "@/config/region";
import { getAccount } from "@/core/account/account";
import { createOrder, enrollFree, attachProviderPayment } from "@/core/commerce/commerce";
import { db } from "@/db/client";
import { getPathname, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { getCourse } from "@/server/catalog";
import { stripePayments } from "@/server/payments/stripe";

const region = getRegionConfig();

export type PurchaseState = { error?: "not-for-sale" | "payment-unavailable" };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : region.siteUrl;
}

/**
 * Buy or join a course. Visitors are sent to sign in first and come back to the
 * course. Price, currency and market come from the server, never the form.
 */
export async function purchaseAction(_prev: PurchaseState, form: FormData): Promise<PurchaseState> {
  const locale = await getLocale();
  const slug = String(form.get("slug") ?? "");
  const coursePath = `/courses/${encodeURIComponent(slug)}`;

  const user = await getCurrentUser();
  if (!user) return redirect({ href: `/sign-in?next=${encodeURIComponent(coursePath)}`, locale });
  const course = await getCourse(slug, locale);
  if (!course) return { error: "not-for-sale" };
  const courseId = course.id;
  const market = (await getAccount(db, user.id))?.market ?? region.defaultMarket;

  const result = await createOrder(db, { userId: user.id, courseId, market, provider: "stripe" });
  if (!result.ok) {
    if (result.error === "free") {
      const error = await enrollFree(db, user.id, courseId, market);
      if (error === "not-for-sale") return { error };
    } else if (result.error === "not-for-sale") {
      return { error: "not-for-sale" };
    }
    // Joined, or already had access: show the course with its new state.
    return redirect({ href: coursePath, locale });
  }

  const base = await origin();
  let checkoutUrl: string;
  try {
    const payment = await stripePayments.createPayment({
      orderId: result.order.id,
      amountMinor: result.order.amountMinor,
      currency: result.offer.currency,
      description: course.title,
      customerEmail: user.email,
      locale,
      successUrl: base + getPathname({ href: `/checkout?order=${result.order.id}`, locale }),
      cancelUrl: base + getPathname({ href: coursePath, locale }),
    });
    await attachProviderPayment(db, result.order.id, payment.providerPaymentId);
    checkoutUrl = payment.redirectUrl ?? "";
  } catch (e) {
    console.error("Checkout could not start", e);
    return { error: "payment-unavailable" };
  }
  redirectExternal(checkoutUrl);
}

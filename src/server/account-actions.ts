"use server";

import { refresh } from "next/cache";
import { getLocale } from "next-intl/server";
import { getRegionConfig } from "@/config/region";
import * as account from "@/core/account/account";
import { normalizeCode, normalizeEmail, safeNextPath } from "@/core/auth/input";
import { listBillingSubscriptions } from "@/core/billing/billing";
import { AuthError } from "@/core/providers/auth";
import { db } from "@/db/client";
import { redirect } from "@/i18n/navigation";
import * as session from "@/server/auth/session";
import { stripePayments } from "@/server/payments/stripe";

const region = getRegionConfig();

export type SignInState =
  | { step: "email"; email?: string; error?: "invalid-email" | "rate-limited" | "unavailable" }
  | { step: "code"; email: string; error?: "invalid-code" | "rate-limited" | "unavailable" };

/** Step 1 sends a one-time code by email; step 2 verifies it and signs in (creating the account if new). */
export async function signInAction(prev: SignInState, form: FormData): Promise<SignInState> {
  const locale = await getLocale();

  if (form.get("intent") === "restart") return { step: "email", email: prev.email };

  if (form.get("intent") === "send" || prev.step === "email") {
    const email = normalizeEmail(form.get("email"));
    if (!email) return { step: "email", email: String(form.get("email") ?? ""), error: "invalid-email" };
    try {
      await session.sendSignInCode(email);
    } catch (e) {
      if (e instanceof AuthError && e.code !== "invalid-code") return { step: "email", email, error: e.code };
      throw e;
    }
    return { step: "code", email };
  }

  const email = prev.email;
  const code = normalizeCode(form.get("code"));
  if (!code) return { step: "code", email, error: "invalid-code" };
  let target: { href: string; locale: string };
  try {
    const user = await session.verifySignInCode(email, code);
    const acct = await account.ensureAccount(db, user, { locale, market: region.defaultMarket });
    target = { href: safeNextPath(form.get("next")), locale: acct.locale };
  } catch (e) {
    if (e instanceof AuthError) return { step: "code", email, error: e.code };
    throw e;
  }
  return redirect(target);
}

export async function signOutAction() {
  const locale = await getLocale();
  await session.signOut();
  redirect({ href: "/", locale });
}

export type PreferencesState = { saved?: boolean; error?: account.PreferencesError };

export async function savePreferencesAction(_prev: PreferencesState, form: FormData): Promise<PreferencesState> {
  const user = await session.getCurrentUser();
  if (!user) return redirect({ href: "/sign-in?next=/account", locale: await getLocale() });

  const result = account.validatePreferences(
    {
      displayName: String(form.get("displayName") ?? ""),
      locale: String(form.get("locale") ?? ""),
      market: String(form.get("market") ?? ""),
    },
    region,
  );
  if (!result.ok) return { error: result.error };

  const before = await account.getAccount(db, user.id);
  await account.updatePreferences(db, user.id, result.value);
  // Show the account page in the newly chosen language.
  if (before?.locale !== result.value.locale) redirect({ href: "/account", locale: result.value.locale });
  // Re-render the page so the form's defaults show the saved values.
  refresh();
  return { saved: true };
}

export type DeleteState = { error?: "unconfirmed" };

export async function deleteAccountAction(_prev: DeleteState, form: FormData): Promise<DeleteState> {
  const locale = await getLocale();
  const user = await session.getCurrentUser();
  if (!user) return redirect({ href: "/sign-in", locale });
  if (form.get("confirm") !== "yes") return { error: "unconfirmed" };

  // Stop billing first: a deleted account must not keep being charged. If Stripe fails, nothing is deleted.
  for (const id of await listBillingSubscriptions(db, user.id, "stripe")) await stripePayments.cancelSubscription(id);
  await account.deleteAccount(db, session.auth, user.id);
  await session.signOut();
  return redirect({ href: "/", locale });
}

import "server-only";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { hasAllAccess as isListed, parseEmailList } from "@/core/learning/all-access";
import type { AuthUser } from "@/core/providers/auth";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/session";

/** People who may use the back office (ADMIN_EMAILS, comma separated). Sign-in proves the address. */
const adminEmails = parseEmailList(process.env.ADMIN_EMAILS);

export function isAdminUser(user: AuthUser | null): boolean {
  return !!user && isListed(user.email, adminEmails);
}

/**
 * Gate for every back-office page and action: signed-out visitors go to sign-in,
 * signed-in non-admins get a plain 404 so the back office is not advertised.
 */
export const requireAdmin = cache(async (): Promise<AuthUser> => {
  const user = await getCurrentUser();
  if (!user) return redirect({ href: "/sign-in?next=/admin", locale: await getLocale() });
  if (!isAdminUser(user)) notFound();
  return user;
});

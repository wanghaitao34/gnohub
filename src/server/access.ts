import "server-only";
import { cache } from "react";
import { getMembership, type Membership } from "@/core/billing/billing";
import { hasAllAccess, parseEmailList } from "@/core/learning/all-access";
import type { AuthUser } from "@/core/providers/auth";
import { db } from "@/db/client";
import { isAdminUser } from "@/server/admin";
import { getCurrentUser } from "@/server/auth/session";

/** Test and staff accounts that may watch every course (ALL_ACCESS_EMAILS, comma separated). Admins may too. */
const allAccessEmails = parseEmailList(process.env.ALL_ACCESS_EMAILS);

export function isAllAccessUser(user: AuthUser | null): boolean {
  return !!user && (hasAllAccess(user.email, allAccessEmails) || isAdminUser(user));
}

/** The current visitor's membership, read once per request. Null for visitors and non-members. */
export const viewerMembership = cache(async (): Promise<Membership | null> => {
  const user = await getCurrentUser();
  return user ? getMembership(db, user.id) : null;
});

/** Whether the current visitor may watch every course: a member or on the all-access list. */
export const viewerHasAllCourses = cache(async (): Promise<boolean> => {
  const user = await getCurrentUser();
  if (!user) return false;
  return isAllAccessUser(user) || !!(await viewerMembership());
});

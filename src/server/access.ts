import "server-only";
import { cache } from "react";
import { hasAccess } from "@/core/commerce/commerce";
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

/** Whether the user may watch every lesson of the course: on the all-access list or enrolled. */
export async function userHasCourse(user: AuthUser | null, courseId: string): Promise<boolean> {
  if (!user) return false;
  return isAllAccessUser(user) || hasAccess(db, user.id, courseId);
}

/** Whether the current visitor has the course. Read once per request. */
export const viewerHasCourse = cache(async (courseId: string) => userHasCourse(await getCurrentUser(), courseId));

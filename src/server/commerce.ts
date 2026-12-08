import "server-only";
import { getRegionConfig } from "@/config/region";
import { getAccount } from "@/core/account/account";
import { findOffer } from "@/core/commerce/commerce";
import { db } from "@/db/client";
import { userHasCourse } from "@/server/access";
import { getCurrentUser } from "@/server/auth/session";

const region = getRegionConfig();

/**
 * What the current visitor sees for a course: the price in their own market
 * (the region's default market for visitors) and whether they already have it.
 */
export async function getPurchaseView(courseId: string) {
  const user = await getCurrentUser();
  const market = user ? ((await getAccount(db, user.id))?.market ?? region.defaultMarket) : region.defaultMarket;
  const [offer, owned] = await Promise.all([
    findOffer(db, courseId, market),
    userHasCourse(user, courseId),
  ]);
  return { offer, owned };
}

import "server-only";
import { getRegionConfig } from "@/config/region";
import { getAccount } from "@/core/account/account";
import { findPlanPrices } from "@/core/billing/billing";
import { db } from "@/db/client";
import { getCurrentUser } from "@/server/auth/session";

const region = getRegionConfig();

/** The market whose prices the visitor sees: their account's, or the region's default for visitors. */
export async function viewerMarket(): Promise<string> {
  const user = await getCurrentUser();
  return user ? ((await getAccount(db, user.id))?.market ?? region.defaultMarket) : region.defaultMarket;
}

/** Monthly and yearly plan prices for the current visitor. Reads the session. */
export async function getViewerPlans() {
  return findPlanPrices(db, await viewerMarket(), region.defaultMarket);
}

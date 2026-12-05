import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getRegionConfig } from "@/config/region";
import * as queries from "@/core/catalog/queries";
import type { CatalogQuery } from "@/core/catalog/types";
import { db } from "@/db/client";

const region = getRegionConfig();
const fallbacks = [region.defaultLocale, "en"];

/** Market used for prices until users can choose one (account preferences, phase 2). */
export const currentMarket = region.defaultMarket;

export async function listCourses(q: Omit<CatalogQuery, "market">) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return queries.listCourses(db, { ...q, market: currentMarket }, fallbacks);
}

export async function getCourse(slug: string, locale: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog", `course:${slug}`);
  return queries.getCourseBySlug(db, slug, { locale, market: currentMarket }, fallbacks);
}

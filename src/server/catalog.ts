import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getRegionConfig } from "@/config/region";
import * as queries from "@/core/catalog/queries";
import type { CatalogQuery } from "@/core/catalog/types";
import { db } from "@/db/client";

const region = getRegionConfig();
const fallbacks = [region.defaultLocale, "en"];

/** Every published course is listed: one membership unlocks them all. */
export async function listCourses(q: CatalogQuery) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog");
  return queries.listCourses(db, q, fallbacks);
}

export async function getCourse(slug: string, locale: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog", `course:${slug}`);
  return queries.getCourseBySlug(db, slug, { locale }, fallbacks);
}

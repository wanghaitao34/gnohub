import { defineRouting } from "next-intl/routing";
import { getRegionConfig } from "@/config/region";

const region = getRegionConfig();

/**
 * Interface languages come from the deployment's region config. The bare root
 * always opens in the region's default language (the courses are taught in
 * Chinese), not in whatever the browser asks for; the globe menu switches.
 */
export const routing = defineRouting({
  locales: region.locales,
  defaultLocale: region.defaultLocale,
  localePrefix: "always",
  localeDetection: false,
});

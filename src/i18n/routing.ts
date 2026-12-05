import { defineRouting } from "next-intl/routing";
import { getRegionConfig } from "@/config/region";

const region = getRegionConfig();

/** Interface languages come from the deployment's region config. */
export const routing = defineRouting({
  locales: region.locales,
  defaultLocale: region.defaultLocale,
  localePrefix: "always",
});

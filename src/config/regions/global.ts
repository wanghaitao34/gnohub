import type { RegionConfig } from "./types";

/** International site: gnohub.com */
export const globalRegion: RegionConfig = {
  id: "global",
  siteUrl: "https://gnohub.com",
  locales: ["en", "zh-CN"],
  defaultLocale: "en",
  markets: [
    { id: "INTL", currency: "USD" },
    { id: "US", currency: "USD" },
    { id: "HK", currency: "HKD" },
    { id: "SG", currency: "SGD" },
  ],
  defaultMarket: "INTL",
  providers: {
    auth: "supabase",
    payment: "stripe",
    video: "cloudflare-stream",
    storage: "supabase-storage",
    email: "resend",
    ai: "none",
  },
  legal: {
    privacyPath: "/legal/privacy",
    termsPath: "/legal/terms",
  },
};

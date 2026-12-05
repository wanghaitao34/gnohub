import type { RegionConfig } from "./types";

/**
 * Mainland China site: gnohub.cn
 * Placeholder only. Provider choices must be confirmed (licences, merchant onboarding,
 * VOD qualifications) before this region is built or deployed.
 */
export const cnRegion: RegionConfig = {
  id: "cn",
  siteUrl: "https://gnohub.cn",
  locales: ["zh-CN", "en"],
  defaultLocale: "zh-CN",
  markets: [{ id: "CN", currency: "CNY" }],
  defaultMarket: "CN",
  providers: {
    auth: "cn-sms",
    payment: "wechat-pay",
    video: "aliyun-vod",
    storage: "aliyun-oss",
    email: "aliyun-dm",
    ai: "none",
  },
  legal: {
    privacyPath: "/legal/privacy",
    termsPath: "/legal/terms",
  },
};

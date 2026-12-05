/**
 * Region, market and locale are three independent concepts:
 * - RegionId: where this deployment runs and which providers / database it uses.
 * - MarketId: what a user can buy and at which price, currency and terms.
 * - Locale: the language of the interface only.
 * Never derive one from another.
 */
export type RegionId = "global" | "cn";

export type Locale = "en" | "zh-CN" | "zh-TW" | "ja";

export type MarketId = "US" | "CN" | "HK" | "TW" | "JP" | "SG" | "INTL";

/** ISO 4217 codes the platform can price in. */
export type Currency = "USD" | "CNY" | "HKD" | "TWD" | "JPY" | "SGD";

export interface MarketConfig {
  id: MarketId;
  currency: Currency;
}

export interface ProviderSelection {
  auth: "supabase" | "cn-sms";
  payment: "stripe" | "wechat-pay" | "alipay";
  video: "cloudflare-stream" | "aliyun-vod" | "tencent-vod";
  storage: "supabase-storage" | "cloudflare-r2" | "aliyun-oss" | "tencent-cos";
  email: "resend" | "aliyun-dm";
  ai: "none";
}

export interface RegionConfig {
  id: RegionId;
  /** Canonical origin, e.g. https://gnohub.com */
  siteUrl: string;
  /** Interface languages offered in this region. The first entry is not implied to be the default. */
  locales: readonly Locale[];
  defaultLocale: Locale;
  markets: readonly MarketConfig[];
  defaultMarket: MarketId;
  providers: ProviderSelection;
  legal: {
    privacyPath: string;
    termsPath: string;
  };
}

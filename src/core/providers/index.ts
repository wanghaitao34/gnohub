/**
 * Vendor-neutral service boundaries. Business code depends only on these interfaces;
 * each region selects its implementations in src/config/regions/*.ts.
 * Implementations are added one at a time, when a feature needs them.
 */
export type { AIProvider } from "./ai";
export type { AuthProvider, AuthUser } from "./auth";
export type { EmailProvider, EmailTemplate } from "./email";
export type {
  Coupon,
  CouponInput,
  PaymentProvider,
  SubscriptionCheckoutInput,
  SubscriptionEvent,
  SubscriptionSnapshot,
} from "./payment";
export type { StorageProvider } from "./storage";
export type { VideoPlayback, VideoProvider } from "./video";

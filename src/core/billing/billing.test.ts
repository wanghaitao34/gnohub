import { describe, expect, it } from "vitest";
import { subscriptionGivesAccess } from "./billing";

describe("subscriptionGivesAccess", () => {
  const now = new Date("2026-12-08T00:00:00Z");
  const later = new Date("2027-01-08T00:00:00Z");
  it("opens the courses while a paid period runs, also while a failed renewal is retried", () => {
    expect(subscriptionGivesAccess({ status: "active", currentPeriodEnd: later }, now)).toBe(true);
    expect(subscriptionGivesAccess({ status: "trialing", currentPeriodEnd: later }, now)).toBe(true);
    expect(subscriptionGivesAccess({ status: "past_due", currentPeriodEnd: later }, now)).toBe(true);
  });
  it("closes them when the period is over or the subscription ended", () => {
    expect(subscriptionGivesAccess({ status: "active", currentPeriodEnd: now }, now)).toBe(false);
    expect(subscriptionGivesAccess({ status: "canceled", currentPeriodEnd: later }, now)).toBe(false);
    expect(subscriptionGivesAccess({ status: "unpaid", currentPeriodEnd: later }, now)).toBe(false);
    expect(subscriptionGivesAccess({ status: "incomplete", currentPeriodEnd: later }, now)).toBe(false);
  });
});

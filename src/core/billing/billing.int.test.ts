/**
 * Integration tests against a migrated and seeded PostgreSQL database
 * (npm run db:migrate && npm run db:seed); skipped when DATABASE_URL is not set.
 */
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SubscriptionSnapshot } from "@/core/providers/payment";
import * as s from "@/db/schema";
import { deleteAccount, ensureAccount } from "../account/account";
import { applySubscription, findPlanPrices, getBillingCustomerId, getMembership, listBillingSubscriptions, setPlanPrice } from "./billing";
import { createRedeemCodes, redeemCode } from "./redeem";

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("membership billing", () => {
  const client = postgres(url ?? "", { max: 4 });
  const db = drizzle(client, { schema: s });
  const userIds: string[] = [];
  const codes: string[] = [];
  let monthlyPriceId: string;

  async function newUser() {
    const id = randomUUID();
    userIds.push(id);
    await ensureAccount(db, { id, email: `${id}@example.com`, phone: null }, { locale: "en", market: "INTL" });
    return id;
  }

  const day = 24 * 60 * 60 * 1000;
  const snapshot = (userId: string, over: Partial<SubscriptionSnapshot> = {}): SubscriptionSnapshot => ({
    providerSubscriptionId: `sub_${userId}`,
    providerCustomerId: `cus_${userId}`,
    userId,
    priceId: monthlyPriceId,
    status: "active",
    currentPeriodEnd: new Date(Date.now() + 30 * day),
    cancelAtPeriodEnd: false,
    observedAt: new Date(),
    ...over,
  });

  beforeAll(async () => {
    const plans = await findPlanPrices(db, "INTL", "INTL");
    monthlyPriceId = plans.month!.id;
  });

  afterAll(async () => {
    await db.delete(s.subscriptions).where(inArray(s.subscriptions.providerSubscriptionId, userIds.map((id) => `sub_${id}`)));
    await db.delete(s.users).where(inArray(s.users.id, userIds));
    if (codes.length) await db.delete(s.redeemCodes).where(inArray(s.redeemCodes.code, codes));
    await client.end();
  });

  it("has the default plan: USD 19.90 a month and 99 a year, used by markets without their own", async () => {
    const hk = await findPlanPrices(db, "HK", "INTL");
    expect(hk.month).toMatchObject({ market: "INTL", currency: "USD", amountMinor: 1990, interval: "month" });
    expect(hk.year).toMatchObject({ market: "INTL", currency: "USD", amountMinor: 9900, interval: "year" });
  });

  it("changes a price as a new row and keeps the old one for existing subscribers", async () => {
    expect(await setPlanPrice(db, { market: "HK", currency: "HKD", interval: "month", amountMinor: 15800 })).toBe("changed");
    expect(await setPlanPrice(db, { market: "HK", currency: "HKD", interval: "month", amountMinor: 15800 })).toBe("unchanged");
    const before = (await findPlanPrices(db, "HK", "INTL")).month!;
    expect(before).toMatchObject({ currency: "HKD", amountMinor: 15800 });
    // HK now has its own monthly price only; there is no HK yearly price.
    expect((await findPlanPrices(db, "HK", "INTL")).year).toBeUndefined();

    await setPlanPrice(db, { market: "HK", currency: "HKD", interval: "month", amountMinor: 16800 });
    const old = await db.query.prices.findFirst({ where: eq(s.prices.id, before.id) });
    expect(old?.active).toBe(false);

    await setPlanPrice(db, { market: "HK", currency: "HKD", interval: "month", amountMinor: null });
    expect((await findPlanPrices(db, "HK", "INTL")).month?.market).toBe("INTL");
  });

  it("mirrors the provider's subscription: idempotent, and late events never overwrite newer ones", async () => {
    const userId = await newUser();
    expect(await getMembership(db, userId)).toBeNull();

    const first = snapshot(userId);
    expect(await applySubscription(db, "stripe", first)).toBe("applied");
    expect(await applySubscription(db, "stripe", first)).toBe("applied"); // redelivery: same state again
    expect(await db.select().from(s.subscriptions).where(eq(s.subscriptions.userId, userId))).toHaveLength(1);
    expect(await getMembership(db, userId)).toMatchObject({ kind: "subscription", interval: "month", cancelAtPeriodEnd: false });
    expect(await getBillingCustomerId(db, userId, "stripe")).toBe(`cus_${userId}`);

    // Cancelled in the portal: access stays until the period ends.
    const cancelled = snapshot(userId, { cancelAtPeriodEnd: true, observedAt: new Date(Date.now() + 1000) });
    expect(await applySubscription(db, "stripe", cancelled)).toBe("applied");
    expect(await getMembership(db, userId)).toMatchObject({ kind: "subscription", cancelAtPeriodEnd: true });

    // An older event arriving late changes nothing.
    expect(await applySubscription(db, "stripe", first)).toBe("stale");
    expect(await getMembership(db, userId)).toMatchObject({ cancelAtPeriodEnd: true });

    // Ended: no access.
    expect(await applySubscription(db, "stripe", snapshot(userId, { status: "canceled", observedAt: new Date(Date.now() + 2000) }))).toBe("applied");
    expect(await getMembership(db, userId)).toBeNull();
    expect(await listBillingSubscriptions(db, userId, "stripe")).toEqual([]);
  });

  it("gives a lifetime membership from a code without months, which wins over a subscription", async () => {
    const forever = `T${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
    const timed = `T${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
    codes.push(forever, timed);
    await createRedeemCodes(db, { code: forever, quantity: 1, months: null, maxRedemptions: 5, expiresAt: null, note: null });
    await createRedeemCodes(db, { code: timed, quantity: 1, months: 3, maxRedemptions: 5, expiresAt: null, note: null });
    const userId = await newUser();
    const now = new Date("2030-01-15T00:00:00Z");

    // A timed pass first, then the lifetime code on top of it.
    expect(await redeemCode(db, userId, timed, now)).toMatchObject({ ok: true, months: 3 });
    expect(await redeemCode(db, userId, forever, now)).toEqual({ ok: true, months: null, endsAt: null });
    expect(await getMembership(db, userId, now)).toEqual({ kind: "pass", endsAt: null });
    // Still a member long after any period would have ended.
    expect(await getMembership(db, userId, new Date("2099-01-01T00:00:00Z"))).toEqual({ kind: "pass", endsAt: null });
    // A subscription does not hide it.
    await applySubscription(db, "stripe", snapshot(userId));
    expect(await getMembership(db, userId)).toEqual({ kind: "pass", endsAt: null });

    // Another code is refused without using it up.
    const other = await newUser();
    expect(await redeemCode(db, other, timed, now)).toMatchObject({ ok: true });
    const [before] = await db.select().from(s.redeemCodes).where(eq(s.redeemCodes.code, timed));
    const third = `T${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
    codes.push(third);
    await createRedeemCodes(db, { code: third, quantity: 1, months: 1, maxRedemptions: 5, expiresAt: null, note: null });
    expect(await redeemCode(db, userId, third, now)).toEqual({ ok: false, error: "already-permanent" });
    const [after] = await db.select().from(s.redeemCodes).where(eq(s.redeemCodes.code, third));
    expect(after.redemptionCount).toBe(0);
    expect(before.redemptionCount).toBe(2);
  });

  it("ignores subscriptions it cannot match to a plan price", async () => {
    const userId = await newUser();
    expect(await applySubscription(db, "stripe", snapshot(userId, { priceId: null }))).toBe("unknown-price");
    expect(await applySubscription(db, "stripe", snapshot(userId, { priceId: "not-a-uuid" }))).toBe("unknown-price");
    expect(await applySubscription(db, "stripe", snapshot(userId, { priceId: randomUUID() }))).toBe("unknown-price");
    expect(await getMembership(db, userId)).toBeNull();
  });

  it("keeps the subscription record, detached, when the account is deleted", async () => {
    const userId = await newUser();
    await applySubscription(db, "stripe", snapshot(userId));
    expect(await listBillingSubscriptions(db, userId, "stripe")).toEqual([`sub_${userId}`]);
    await deleteAccount(db, { deleteUser: async () => {} }, userId);
    const [row] = await db.select().from(s.subscriptions).where(eq(s.subscriptions.providerSubscriptionId, `sub_${userId}`));
    expect(row.userId).toBeNull();
    // A later event for it does not attach it to anyone.
    expect(await applySubscription(db, "stripe", snapshot(userId, { observedAt: new Date(Date.now() + 1000) }))).toBe("applied");
    const [after] = await db.select().from(s.subscriptions).where(eq(s.subscriptions.providerSubscriptionId, `sub_${userId}`));
    expect(after.userId).toBeNull();
  });

  it("redeems a code once per person, up to its number of uses, and adds up the months", async () => {
    const code = `TEST${randomUUID().slice(0, 8).toUpperCase()}`;
    const second = `${code}B`;
    codes.push(code, second);
    expect(await createRedeemCodes(db, { code: code.toLowerCase(), quantity: 1, months: 1, maxRedemptions: 2, expiresAt: null, note: null })).toEqual({ ok: true, codes: [code] });
    expect(await createRedeemCodes(db, { code, quantity: 1, months: 1, maxRedemptions: 1, expiresAt: null, note: null })).toEqual({ ok: false, error: "code-taken" });
    await createRedeemCodes(db, { code: second, quantity: 1, months: 2, maxRedemptions: 1, expiresAt: null, note: null });

    const now = new Date("2030-01-15T00:00:00Z");
    const [a, b, c] = [await newUser(), await newUser(), await newUser()];
    expect(await redeemCode(db, a, ` ${code.slice(0, 4)}-${code.slice(4).toLowerCase()} `, now)).toEqual({ ok: true, months: 1, endsAt: new Date("2030-02-15T00:00:00Z") });
    expect(await redeemCode(db, a, code, now)).toEqual({ ok: false, error: "already-redeemed" });
    // A second code starts when the first pass ends.
    expect(await redeemCode(db, a, second, now)).toEqual({ ok: true, months: 2, endsAt: new Date("2030-04-15T00:00:00Z") });
    expect(await getMembership(db, a, now)).toEqual({ kind: "pass", endsAt: new Date("2030-04-15T00:00:00Z") });

    // Two people at the same moment take the last use: exactly one gets it.
    const results = await Promise.all([redeemCode(db, b, code, now), redeemCode(db, c, code, now)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "used-up" }]);
    const [row] = await db.select().from(s.redeemCodes).where(eq(s.redeemCodes.code, code));
    expect(row.redemptionCount).toBe(2);

    expect(await redeemCode(db, b, "NOSUCHCODE", now)).toEqual({ ok: false, error: "invalid-code" });
  });

  it("refuses expired and disabled codes, and generates random ones", async () => {
    const generated = await createRedeemCodes(db, { code: null, quantity: 3, months: 1, maxRedemptions: 1, expiresAt: new Date("2030-01-01T00:00:00Z"), note: "test" });
    expect(generated.ok && generated.codes).toHaveLength(3);
    if (!generated.ok) return;
    codes.push(...generated.codes);
    const user = await newUser();
    expect(await redeemCode(db, user, generated.codes[0], new Date("2030-01-02T00:00:00Z"))).toEqual({ ok: false, error: "expired" });
    await db.update(s.redeemCodes).set({ active: false }).where(eq(s.redeemCodes.code, generated.codes[1]));
    expect(await redeemCode(db, user, generated.codes[1], new Date("2029-12-01T00:00:00Z"))).toEqual({ ok: false, error: "invalid-code" });
  });
});

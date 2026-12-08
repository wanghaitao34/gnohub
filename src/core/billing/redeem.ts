import { randomInt } from "node:crypto";
import { and, desc, eq, isNull, max, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as s from "@/db/schema";

/** Redeem codes: free membership for a number of months, or forever, handed out by the admin. */

type Db = PostgresJsDatabase<typeof s>;

/** Codes are compared without case, spaces or hyphens: "gift-2027 a" equals "GIFT2027A". */
export function normalizeRedeemCode(value: string): string {
  return value.toUpperCase().replace(/[\s-]+/g, "");
}

/** Letters and digits that cannot be mistaken for one another (no 0/O, 1/I/L). */
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateRedeemCode(length = 10): string {
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("");
}

/** The same day `months` later, or the month's last day when it is shorter (31 Jan + 1 = 28/29 Feb). */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

export type RedeemError = "invalid-code" | "expired" | "used-up" | "already-redeemed" | "already-permanent";

/**
 * Redeem a code for the user. Runs in one transaction with the code row locked,
 * so a code with N uses is never redeemed more than N times. Time from several
 * codes adds up: a new pass starts when the person's latest pass ends. A code
 * without months gives a pass that never ends (endsAt and months null).
 */
export async function redeemCode(
  db: Db,
  userId: string,
  input: string,
  now = new Date(),
): Promise<{ ok: true; endsAt: Date | null; months: number | null } | { ok: false; error: RedeemError }> {
  const code = normalizeRedeemCode(input);
  if (!code) return { ok: false, error: "invalid-code" };
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(s.redeemCodes).where(eq(s.redeemCodes.code, code)).for("update");
    if (!row || !row.active) return { ok: false as const, error: "invalid-code" as const };
    if (row.expiresAt && row.expiresAt <= now) return { ok: false as const, error: "expired" as const };
    const [already] = await tx
      .select({ id: s.accessPasses.id })
      .from(s.accessPasses)
      .where(and(eq(s.accessPasses.redeemCodeId, row.id), eq(s.accessPasses.userId, userId)));
    if (already) return { ok: false as const, error: "already-redeemed" as const };
    if (row.redemptionCount >= row.maxRedemptions) return { ok: false as const, error: "used-up" as const };
    // A member forever gains nothing; keep the use for someone else.
    const [forever] = await tx
      .select({ id: s.accessPasses.id })
      .from(s.accessPasses)
      .where(and(eq(s.accessPasses.userId, userId), isNull(s.accessPasses.endsAt)))
      .limit(1);
    if (forever) return { ok: false as const, error: "already-permanent" as const };

    let startsAt = now;
    let endsAt: Date | null = null;
    if (row.months !== null) {
      const [latest] = await tx.select({ endsAt: max(s.accessPasses.endsAt) }).from(s.accessPasses).where(eq(s.accessPasses.userId, userId));
      if (latest?.endsAt && latest.endsAt > now) startsAt = latest.endsAt;
      endsAt = addMonths(startsAt, row.months);
    }
    await tx.insert(s.accessPasses).values({ userId, redeemCodeId: row.id, startsAt, endsAt });
    await tx
      .update(s.redeemCodes)
      .set({ redemptionCount: sql`${s.redeemCodes.redemptionCount} + 1`, updatedAt: now })
      .where(eq(s.redeemCodes.id, row.id));
    return { ok: true as const, endsAt, months: row.months };
  });
}

export interface NewRedeemCodes {
  /** A chosen code (e.g. WELCOME2027); when absent, `quantity` random codes are generated. */
  code: string | null;
  quantity: number;
  /** Null: membership forever. */
  months: number | null;
  maxRedemptions: number;
  expiresAt: Date | null;
  note: string | null;
}

/** Create redeem codes. Returns the codes, or "code-taken" when a chosen code already exists. */
export async function createRedeemCodes(db: Db, input: NewRedeemCodes): Promise<{ ok: true; codes: string[] } | { ok: false; error: "code-taken" }> {
  const base = { months: input.months, maxRedemptions: input.maxRedemptions, expiresAt: input.expiresAt, note: input.note };
  if (input.code) {
    const inserted = await db
      .insert(s.redeemCodes)
      .values({ ...base, code: normalizeRedeemCode(input.code) })
      .onConflictDoNothing({ target: s.redeemCodes.code })
      .returning({ code: s.redeemCodes.code });
    return inserted.length ? { ok: true, codes: inserted.map((r) => r.code) } : { ok: false, error: "code-taken" };
  }
  const codes = new Set<string>();
  while (codes.size < input.quantity) codes.add(generateRedeemCode());
  // A random clash with an existing code is skipped rather than failing the batch.
  const inserted = await db
    .insert(s.redeemCodes)
    .values([...codes].map((code) => ({ ...base, code })))
    .onConflictDoNothing({ target: s.redeemCodes.code })
    .returning({ code: s.redeemCodes.code });
  return { ok: true, codes: inserted.map((r) => r.code) };
}

export async function listRedeemCodes(db: Db, limit = 200) {
  return db.select().from(s.redeemCodes).orderBy(desc(s.redeemCodes.createdAt), s.redeemCodes.code).limit(limit);
}

export async function setRedeemCodeActive(db: Db, id: string, active: boolean) {
  await db.update(s.redeemCodes).set({ active, updatedAt: new Date() }).where(eq(s.redeemCodes.id, id));
}

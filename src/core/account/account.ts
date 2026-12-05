import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { RegionConfig } from "@/config/regions/types";
import type { AuthProvider, AuthUser } from "@/core/providers/auth";
import * as schema from "@/db/schema";

type Db = PostgresJsDatabase<typeof schema>;

export interface Account {
  id: string;
  email: string | null;
  phone: string | null;
  displayName: string | null;
  locale: string;
  market: string;
}

export interface Preferences {
  displayName: string | null;
  locale: string;
  market: string;
}

export const displayNameMaxLength = 60;

function toAccount(row: typeof schema.users.$inferSelect): Account {
  return {
    id: row.id,
    email: row.email,
    phone: row.phone,
    displayName: row.displayName,
    locale: row.locale,
    market: row.market,
  };
}

/**
 * Find the account for a signed-in identity, creating it on first sign-in.
 * New accounts start with the interface language they signed in with and the
 * region's default market; contact details are kept in sync with the identity.
 */
export async function ensureAccount(
  db: Db,
  user: AuthUser,
  defaults: { locale: string; market: string },
): Promise<Account> {
  const [row] = await db
    .insert(schema.users)
    .values({ id: user.id, email: user.email, phone: user.phone, ...defaults })
    .onConflictDoUpdate({
      target: schema.users.id,
      set: { email: user.email, phone: user.phone, updatedAt: new Date() },
    })
    .returning();
  return toAccount(row);
}

export async function getAccount(db: Db, userId: string): Promise<Account | null> {
  const row = await db.query.users.findFirst({ where: eq(schema.users.id, userId) });
  return row ? toAccount(row) : null;
}

export type PreferencesError = "invalid-locale" | "invalid-market" | "display-name-too-long";

/** Check preferences against what this region offers. Returns the cleaned values or an error code. */
export function validatePreferences(
  input: { displayName?: string | null; locale: string; market: string },
  region: Pick<RegionConfig, "locales" | "markets">,
): { ok: true; value: Preferences } | { ok: false; error: PreferencesError } {
  const displayName = input.displayName?.trim() || null;
  if (displayName && displayName.length > displayNameMaxLength) {
    return { ok: false, error: "display-name-too-long" };
  }
  if (!region.locales.some((l) => l === input.locale)) return { ok: false, error: "invalid-locale" };
  if (!region.markets.some((m) => m.id === input.market)) return { ok: false, error: "invalid-market" };
  return { ok: true, value: { displayName, locale: input.locale, market: input.market } };
}

export async function updatePreferences(db: Db, userId: string, prefs: Preferences): Promise<Account> {
  const [row] = await db
    .update(schema.users)
    .set({ ...prefs, updatedAt: new Date() })
    .where(eq(schema.users.id, userId))
    .returning();
  if (!row) throw new Error("Account not found");
  return toAccount(row);
}

/**
 * Delete an account and its personal data in this region, then the identity.
 * Local data goes first so a failure never leaves personal data behind an
 * identity that can no longer sign in to delete it.
 */
export async function deleteAccount(db: Db, auth: Pick<AuthProvider, "deleteUser">, userId: string) {
  await db.delete(schema.users).where(eq(schema.users.id, userId));
  await auth.deleteUser(userId);
}

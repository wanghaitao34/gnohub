/** Integration tests against a migrated PostgreSQL database; skipped when DATABASE_URL is not set. */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { deleteAccount, ensureAccount, getAccount, updatePreferences } from "./account";

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("accounts", () => {
  const client = postgres(url ?? "", { max: 2 });
  const db = drizzle(client, { schema });
  afterAll(() => client.end());

  const defaults = { locale: "zh-CN", market: "INTL" };

  it("creates an account on first sign-in and keeps preferences on later ones", async () => {
    const id = randomUUID();
    const first = await ensureAccount(db, { id, email: "a@example.com", phone: null }, defaults);
    expect(first).toMatchObject({ id, email: "a@example.com", locale: "zh-CN", market: "INTL" });

    await updatePreferences(db, id, { displayName: "Ann", locale: "en", market: "HK" });
    const again = await ensureAccount(db, { id, email: "new@example.com", phone: null }, defaults);
    expect(again).toMatchObject({ email: "new@example.com", displayName: "Ann", locale: "en", market: "HK" });
    await db.delete(schema.users).where(eq(schema.users.id, id));
  });

  it("deletes personal data before the identity", async () => {
    const id = randomUUID();
    await ensureAccount(db, { id, email: "b@example.com", phone: null }, defaults);
    const order: string[] = [];
    const auth = {
      deleteUser: vi.fn(async () => {
        order.push(`identity, account still stored: ${(await getAccount(db, id)) !== null}`);
      }),
    };
    await deleteAccount(db, auth, id);
    expect(order).toEqual(["identity, account still stored: false"]);
    expect(await getAccount(db, id)).toBeNull();
  });
});

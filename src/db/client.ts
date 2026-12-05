import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { gnohubSql?: ReturnType<typeof postgres> };
const client = globalForDb.gnohubSql ?? postgres(url, { max: 10, prepare: false });
if (process.env.NODE_ENV !== "production") globalForDb.gnohubSql = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;

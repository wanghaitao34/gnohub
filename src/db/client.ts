import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Each serverless instance keeps its own small pool. Supabase's session pooler allows only
// 15 clients in total across all instances, so keep few connections per instance and close
// idle ones quickly; otherwise a burst of instances runs out ("max clients reached").
// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { gnohubSql?: ReturnType<typeof postgres> };
const client = globalForDb.gnohubSql ?? postgres(url, { max: 2, idle_timeout: 10, prepare: false });
if (process.env.NODE_ENV !== "production") globalForDb.gnohubSql = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;

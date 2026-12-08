// One-off (2026-12): copies the business data from the old Supabase project into
// gnohub-global, where sign-in already lives, so the site uses one project.
// It runs inside the Vercel production build because that is the only place that
// holds the old project's connection string (DATABASE_URL, a sensitive variable).
//
// It does nothing unless NEW_DATABASE_URL is set, DATABASE_URL still points at the
// old project and gnohub-global has not received the data yet. The old project is
// only read. In gnohub-global, one transaction moves the earlier sample tables into
// backup_* schemas, builds the schema from ./drizzle, copies every row and checks the
// row counts; any error rolls all of it back. It never makes the build fail and it
// logs table names and counts only.
import { readdirSync, readFileSync } from "node:fs";
import postgres from "postgres";

const OLD_REF = "zeyetfbsrhzldohmgqfx";
const NEW_REF = "hxnpyejpvmstiehkadrk";
const BACKUP = "backup_sample_20261208";

const oldUrl = process.env.DATABASE_URL ?? "";
const newUrl = process.env.NEW_DATABASE_URL ?? "";
const log = (msg: string) => console.log(`move-db: ${msg}`);

if (!newUrl) {
  log("skipped (NEW_DATABASE_URL not set)");
  process.exit(0);
}
if (!oldUrl.includes(OLD_REF) || !newUrl.includes(NEW_REF)) {
  log("skipped (DATABASE_URL is not the old project or NEW_DATABASE_URL is not gnohub-global)");
  process.exit(0);
}

const src = postgres(oldUrl, { max: 1, prepare: false, onnotice: () => {} });
const dst = postgres(newUrl, { max: 1, prepare: false, onnotice: () => {} });

type Column = { table_name: string; column_name: string; udt_name: string; is_nullable: string };

const columnsOf = (sql: postgres.Sql | postgres.TransactionSql) =>
  sql<Column[]>`
    select table_name, column_name, udt_name, is_nullable from information_schema.columns
    where table_schema = 'public' order by table_name, column_name`;

/** Parents before children, so foreign keys hold while inserting. */
async function insertOrder(sql: postgres.Sql, tables: string[]) {
  const fks = await sql<{ child: string; parent: string }[]>`
    select c.relname as child, p.relname as parent
    from pg_constraint k
    join pg_class c on c.oid = k.conrelid join pg_namespace cn on cn.oid = c.relnamespace
    join pg_class p on p.oid = k.confrelid join pg_namespace pn on pn.oid = p.relnamespace
    where k.contype = 'f' and cn.nspname = 'public' and pn.nspname = 'public'`;
  const order: string[] = [];
  const visit = (t: string, path: Set<string>) => {
    if (order.includes(t) || path.has(t)) return;
    path.add(t);
    for (const fk of fks) if (fk.child === t && fk.parent !== t) visit(fk.parent, path);
    order.push(t);
  };
  for (const t of tables) visit(t, new Set());
  return order;
}

try {
  const [{ n: moved }] = await dst<{ n: number }[]>`
    select count(*)::int as n from pg_namespace where nspname = ${BACKUP}`;
  if (moved > 0) {
    log("skipped (gnohub-global already holds the moved data)");
    process.exit(0);
  }

  // A consistent snapshot of the old project.
  const snapshot = await src.begin("isolation level repeatable read read only", async (sql) => {
    const tables = (await sql<{ tablename: string }[]>`
      select tablename from pg_tables where schemaname = 'public' order by tablename`).map((r) => r.tablename);
    const rows: Record<string, string> = {};
    const counts: Record<string, number> = {};
    for (const t of tables) {
      const [r] = await sql.unsafe(
        `select coalesce(json_agg(x), '[]')::text as j, count(*)::int as n from public."${t}" x`,
      );
      rows[t] = r.j;
      counts[t] = r.n;
    }
    const migrations = await sql<{ id: number; hash: string; created_at: string }[]>`
      select id, hash, created_at::text from drizzle.__drizzle_migrations order by id`;
    return { tables, rows, counts, migrations, columns: await columnsOf(sql) };
  });
  const order = await insertOrder(src, snapshot.tables);
  log(`old project: ${snapshot.tables.length} tables, ${snapshot.migrations.length} migrations`);

  const migrationSql = readdirSync("drizzle")
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(`drizzle/${f}`, "utf8"));

  await dst.begin(async (sql) => {
    await sql.unsafe(`
      create schema ${BACKUP};
      do $$ declare r record; begin
        for r in select tablename from pg_tables where schemaname = 'public' loop
          execute format('alter table public.%I set schema ${BACKUP}', r.tablename);
        end loop;
        for r in select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public' and t.typtype = 'e' loop
          execute format('alter type public.%I set schema ${BACKUP}', r.typname);
        end loop;
      end $$;
      alter schema drizzle rename to backup_drizzle_20261208;
    `);
    for (const m of migrationSql) await sql.unsafe(m);

    const same = JSON.stringify(await columnsOf(sql)) === JSON.stringify(snapshot.columns);
    if (!same) throw new Error("table structure differs from the old project");

    // The data migrations above inserted courses; the old project's rows replace them.
    await sql.unsafe(`truncate ${snapshot.tables.map((t) => `public."${t}"`).join(", ")} cascade`);
    for (const t of order) {
      await sql.unsafe(`insert into public."${t}" select * from json_populate_recordset(null::public."${t}", $1::text::json)`, [
        snapshot.rows[t],
      ]);
    }

    await sql.unsafe(`
      create schema drizzle;
      create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint);
    `);
    for (const m of snapshot.migrations) {
      await sql`insert into drizzle.__drizzle_migrations (id, hash, created_at) values (${m.id}, ${m.hash}, ${m.created_at}::bigint)`;
    }
    await sql.unsafe(
      `select setval('drizzle.__drizzle_migrations_id_seq', greatest((select max(id) from drizzle.__drizzle_migrations), 1))`,
    );

    for (const t of snapshot.tables) {
      const [r] = await sql.unsafe(`select count(*)::int as n from public."${t}"`);
      if (r.n !== snapshot.counts[t]) throw new Error(`row count differs for ${t}`);
      log(`${t}: ${r.n} rows`);
    }
  });
  log("done: all rows copied and counts match");
} catch (e) {
  const err = e as { message?: string; code?: string };
  log(`NOT moved, nothing changed in gnohub-global (${err.code ?? ""} ${err.message ?? e})`);
} finally {
  await src.end();
  await dst.end();
}

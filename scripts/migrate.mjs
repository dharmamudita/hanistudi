import pg from "pg";
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const dir = "supabase/migrations/";
const url = new URL(process.env.DATABASE_URL);
const api = new URL(process.env.SUPABASE_URL);
if (
  !/^[a-z0-9]+\.supabase\.co$/.test(api.hostname) ||
  url.hostname !== "db." + api.hostname ||
  url.pathname !== "/postgres" ||
  url.search ||
  api.protocol !== "https:"
)
  throw Error(
    "Gunakan URL koneksi langsung Supabase untuk proyek yang sama tanpa parameter.",
  );
const db = new pg.Client({
  connectionString: url.href,
  ssl: {
    ca: await readFile("supabase/prod-ca-2021.crt"),
    rejectUnauthorized: true,
  },
  connectionTimeoutMillis: 12000,
});
const apply = process.argv.includes("--apply");
const tables = [
  "profiles",
  "tasks",
  "questions",
  "submissions",
  "evaluations",
  "conversations",
  "messages",
  "notifications",
  "activity_logs",
  "grading_audit_logs",
];
try {
  await db.connect();
  await db.query(
    "BEGIN; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='25s'; SELECT pg_advisory_xact_lock(792861031)",
  );
  await db.query(`CREATE SCHEMA IF NOT EXISTS hani_internal;
 REVOKE ALL ON SCHEMA hani_internal FROM PUBLIC,anon,authenticated;
 CREATE TABLE IF NOT EXISTS hani_internal.migrations(
 filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
 )`);
  let count = 0;
  for (const name of (await readdir(dir))
    .filter((n) => /^\d+_\w+\.sql$/.test(n))
    .sort()) {
    const sql = (await readFile(dir + name, "utf8"))
      .replaceAll("\r\n", "\n")
      .trim();
    const hash = createHash("sha256").update(sql).digest("hex");
    const previous = (
      await db.query(
        "SELECT checksum FROM hani_internal.migrations WHERE filename=$1",
        [name],
      )
    ).rows[0];
    if (previous) {
      if (previous.checksum !== hash) throw Error("checksum");
      continue;
    }
    if (!sql.startsWith("BEGIN;") || !sql.endsWith("COMMIT;"))
      throw Error("transaction");
    await db.query(sql.slice(6, -7));
    await db.query(
      "INSERT INTO hani_internal.migrations(filename,checksum) VALUES ($1,$2)",
      [name, hash],
    );
    count++;
  }
  const result = await db.query(
    `SELECT tablename FROM pg_tables WHERE schemaname='public'
 AND tablename=ANY($1::text[]) AND rowsecurity
 AND NOT has_table_privilege('anon', format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE')
 AND NOT has_table_privilege('authenticated', format('%I.%I',schemaname,tablename),'SELECT,INSERT,UPDATE,DELETE')`,
    [tables],
  );
  if (result.rowCount !== tables.length) throw Error("RLS");
  await db.query(apply ? "COMMIT" : "ROLLBACK");
  console.log(
    apply ? "Tersimpan" : "Uji rollback",
    "| Migrasi baru",
    count,
    "| Tabel terproteksi",
    result.rowCount,
  );
} catch (error) {
  await db.query("ROLLBACK").catch(() => {});
  console.error(
    "Migrasi gagal",
    error.code ??
      (["checksum", "transaction", "RLS"].includes(error.message)
        ? error.message
        : "koneksi"),
  );
  process.exitCode = 1;
} finally {
  await db.end();
}

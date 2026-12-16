import pg from "pg";
import { readFile } from "node:fs/promises";
import { createHmac } from "node:crypto";

// Run with .env.vercel; credentials are stored in Vault, never cron.job.command.
const env = process.env;
const origin = new URL(env.NEXT_PUBLIC_APP_URL);
if (
  origin.protocol !== "https:" ||
  origin.username ||
  origin.password ||
  origin.pathname !== "/" ||
  origin.search ||
  origin.hash
)
  throw Error("NEXT_PUBLIC_APP_URL harus berupa origin HTTPS aplikasi.");
if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32)
  throw Error("SESSION_SECRET belum valid.");
const token = createHmac("sha256", env.SESSION_SECRET)
  .update("hani:grading-scheduler:v1")
  .digest("hex");
const endpoint = origin.origin + "/api/v1/jobs/grading";
const response = await fetch(endpoint, {
  headers: { authorization: "Bearer " + token },
  redirect: "error",
  signal: AbortSignal.timeout(20000),
});
if (!response.ok || (await response.json()).ready !== true)
  throw Error(
    "Endpoint scheduler belum siap (HTTP " +
      response.status +
      "). Deploy kode dan environment terbaru terlebih dahulu.",
  );
if (!process.argv.includes("--apply") && !process.argv.includes("--status")) {
  console.log(
    "Endpoint dan koneksi database Vercel siap. Tambahkan --apply untuk memasang jadwal.",
  );
  process.exit(0);
}
const db = new pg.Client({
  connectionString: env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: true,
    ca: await readFile("supabase/prod-ca-2021.crt"),
  },
  connectionTimeoutMillis: 12000,
});
try {
  await db.connect();
  if (process.argv.includes("--status")) {
    const jobs = await db.query(
      "select jobname,schedule,active from cron.job where jobname='hani-studi-grade-pending'",
    );
    const runs = await db.query(
      "select status,start_time,end_time from cron.job_run_details where jobid in (select jobid from cron.job where jobname='hani-studi-grade-pending') order by start_time desc limit 3",
    );
    console.log(JSON.stringify({ jobs: jobs.rows, runs: runs.rows }, null, 2));
  } else {
    await db.query(
      "BEGIN; SET LOCAL lock_timeout='5s'; SELECT pg_advisory_xact_lock(792861032)",
    );
    await db.query(
      "CREATE EXTENSION IF NOT EXISTS pg_cron; CREATE EXTENSION IF NOT EXISTS pg_net; CREATE EXTENSION IF NOT EXISTS supabase_vault CASCADE",
    );
    for (const [name, value] of [
      ["hani_grading_url", endpoint],
      ["hani_grading_token", token],
    ]) {
      const existing = await db.query(
        "select id from vault.secrets where name=$1",
        [name],
      );
      if (existing.rows.length)
        await db.query("select vault.update_secret($1::uuid,$2)", [
          existing.rows[0].id,
          value,
        ]);
      else await db.query("select vault.create_secret($1,$2)", [value, name]);
    }
    await db.query(`
    CREATE OR REPLACE FUNCTION hani_internal.dispatch_grading() RETURNS bigint
    LANGUAGE plpgsql SET search_path=pg_catalog AS $$
    DECLARE request_id bigint;
    BEGIN
      PERFORM hani_internal.finish_expired();
      IF NOT EXISTS (
        SELECT 1 FROM public.submissions WHERE status='PENDING_GRADING'
        AND (submitted_at<=now()-interval '3 minutes' OR evidence_urls<>'[]')
        AND (grading_started_at IS NULL OR grading_started_at<=now()-interval '3 minutes')
      ) THEN RETURN NULL; END IF;
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='hani_grading_url'),
        headers := jsonb_build_object('Content-Type','application/json','x-hani-request','1',
          'Authorization','Bearer '||(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='hani_grading_token')),
        body := '{}'::jsonb, timeout_milliseconds := 170000
      ) INTO request_id;
      RETURN request_id;
    END $$;
    REVOKE ALL ON FUNCTION hani_internal.dispatch_grading() FROM PUBLIC,anon,authenticated;
  `);
    await db.query(
      "select cron.schedule('hani-studi-grade-pending','* * * * *','SELECT hani_internal.dispatch_grading()')",
    );
    await db.query("COMMIT");
    console.log(
      "Jadwal penilaian setiap menit aktif. API dipanggil hanya ketika ada antrean yang siap diproses.",
    );
  }
} catch (error) {
  await db.query("ROLLBACK").catch(() => {});
  console.error("Pemasangan jadwal gagal:", error.code || error.name);
  process.exitCode = 1;
} finally {
  await db.end();
}

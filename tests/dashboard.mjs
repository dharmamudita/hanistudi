import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes, createHmac } from "node:crypto";
import { exercises, seedExercise } from "./exercises.mjs";

const binary = (name) =>
  "./target/debug/" + name + (process.platform === "win32" ? ".exe" : "");
test(
  "Account settings, ownership, analytics and pagination on an isolated database",
  { timeout: 420000 },
  async () => {
    const db = await PGlite.create();
    const server = new PGLiteSocketServer({
      db,
      port: 0,
      host: "127.0.0.1",
      maxConnections: 4,
    });
    let api, liveDB;
    const live =
      process.env.HANI_LIVE_CHAT === "1" &&
      process.env.HANI_CHAT_BROWSER === "1";
    try {
      await db.exec("create role anon;create role authenticated");
      for (const name of (await readdir("supabase/migrations"))
        .filter((n) => n.endsWith(".sql"))
        .sort()) {
        await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
      }
      // Keep all profiles/messages in PGlite. Forward only random test topic names.
      if (live) {
        const { default: pg } = await import("pg");
        liveDB = new pg.Pool({
          max: 1,
          connectionString: process.env.DATABASE_URL,
          ssl: {
            rejectUnauthorized: true,
            ca: await readFile("supabase/prod-ca-2021.crt"),
          },
        });
        await liveDB.query("select 1");
      }
      await server.start();
      const address = server.getServerConn();
      assert.match(address, /^127\.0\.0\.1:\d+$/);
      const env = {
        ...process.env,
        SUPABASE_ANON_KEY: live ? process.env.SUPABASE_ANON_KEY : "",
        HANI_TEST_PGLITE: "1",
        SESSION_SECRET: randomBytes(32).toString("hex"),
        HANI_API_PORT: "0",
        HANI_GRADING_WORKER: process.env.HANI_TEST_QUEUE === "1" ? "on" : "off",
        ...(process.env.HANI_TEST_GEMINI === "1" ? {} : { GEMINI_API_KEY: "" }),
        DATABASE_URL:
          "postgres://postgres@" + address + "/postgres?sslmode=disable",
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      };
      const secret = randomBytes(16).toString("hex");
      const seed = spawn(binary("provision"), [], {
        env,
        windowsHide: true,
        stdio: ["pipe", "ignore", "inherit"],
      });
      seed.stdin.end(
        JSON.stringify([
          ["0001", secret],
          ["9999", secret],
        ]),
      );
      assert.equal((await once(seed, "exit"))[0], 0);
      // The in-memory server shares a PostgreSQL session across TCP clients.
      await db.exec("DEALLOCATE ALL");
      await db.exec(`INSERT INTO profiles(npm,full_name) SELECT (5000+i)::text,'Test '||i FROM generate_series(1,55) i;
 INSERT INTO tasks(user_id,course_name,topic,study_description,difficulty,question_count,status,created_at,started_at,deadline_at,submitted_at)
 SELECT p.id,'Uji', 'Topik '||i,'Test','MEDIUM',5,
 CASE WHEN i>20 THEN 'PENDING_GRADING' ELSE 'NOT_STARTED' END,
 now()-i*interval '1 day',
 CASE WHEN i>20 THEN now()-(i-21)*interval '1 day'-interval '1 hour' END,
 CASE WHEN i>20 THEN now()-(i-21)*interval '1 day'+interval '1 hour' END,
 CASE WHEN i>20 THEN now()-(i-21)*interval '1 day' END
 FROM profiles p CROSS JOIN generate_series(1,33) i WHERE p.npm='0001';
 INSERT INTO tasks(user_id,course_name,topic,study_description,difficulty,question_count)
 SELECT id,'Lain','Test','Test','EASY',5 FROM profiles WHERE npm='5001'`);
      if (
        process.env.HANI_TEST_QUEUE === "1" ||
        process.env.HANI_TEST_SCHEDULER === "1"
      ) {
        assert.notEqual(process.env.HANI_TEST_GEMINI, "1");
        await seedExercise(db);
        await db.exec(
          "update tasks set started_at=now()-interval '124 minutes',deadline_at=now()-interval '4 minutes' where course_name='Uji latihan'",
        );
      }
      api = spawn(binary("local"), [], {
        env,
        windowsHide: true,
        stdio: ["ignore", "pipe", "inherit"],
      });
      const host = String((await once(api.stdout, "data"))[0])
        .trim()
        .split(" ")
        .pop();
      assert.match(host, /^127\.0\.0\.1:\d+$/);
      if (process.env.HANI_TEST_SCHEDULER === "1") {
        const endpoint = "http://" + host + "/api/v1/jobs/grading";
        assert.equal((await fetch(endpoint)).status, 401);
        assert.equal(
          (
            await fetch(endpoint, {
              headers: { authorization: "Bearer " + "0".repeat(64) },
            })
          ).status,
          401,
        );
        const headers = {
          authorization:
            "Bearer " +
            createHmac("sha256", env.SESSION_SECRET)
              .update("hani:grading-scheduler:v1")
              .digest("hex"),
          "x-hani-request": "1",
        };
        assert.equal((await fetch(endpoint, { headers })).status, 200);
        const response = await fetch(endpoint, { method: "POST", headers });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).processed, true);
        assert.equal(
          (
            await db.query(
              "select status from tasks where course_name='Uji latihan'",
            )
          ).rows[0].status,
          "GRADING_FAILED",
        );
        console.log(
          "Authenticated scheduler processed expired work without browser or local worker",
        );
        return;
      }
      if (process.env.HANI_TEST_QUEUE === "1") {
        for (let n = 0; n < 50; n++) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          const row = (
            await db.query(
              "select status from tasks where course_name='Uji latihan'",
            )
          ).rows[0];
          if (row.status === "GRADING_FAILED") {
            console.log(
              "Expired task processed without browser, no provider key configured",
            );
            return;
          }
        }
        assert.fail("Worker timeout");
      }
      const origin = "http://" + host + "/api/v1/";
      const send = (path, cookie = "", data) =>
        fetch(origin + path, {
          method: data ? (path.startsWith("auth/") ? "POST" : "PATCH") : "GET",
          headers: {
            cookie,
            "X-Hani-Request": "1",
            "Content-Type": "application/json",
          },
          body: data ? JSON.stringify(data) : undefined,
          signal: AbortSignal.timeout(12000),
        });
      async function login(admin = false, password = secret) {
        const result = await send(
          admin ? "auth/admin/login" : "auth/login",
          "",
          { identifier: admin ? "9999" : "0001", password },
        );
        assert.equal(result.status, 200);
        return result.headers.get("set-cookie").split(";")[0];
      }
      const first = await login(),
        second = await login(),
        admin = await login(true);
      if (process.env.HANI_TEST_CHAT === "1") {
        const { chat } = await import("./chat.mjs");
        await chat(db, origin, first, admin);
        return;
      }
      const me = async (cookie, query = "") => {
        const result = await send("auth/me?" + query, cookie);
        assert.equal(result.status, 200);
        return result.json();
      };
      if (process.env.HANI_TEST_MANAGE === "1") {
        const manage = async (cookie, body) =>
          (
            await fetch(origin + "manage", {
              method: "POST",
              headers: {
                cookie,
                "Content-Type": "application/json",
                "X-Hani-Request": "1",
              },
              body: JSON.stringify(body),
            })
          ).status;
        const data = {
          action: "account",
          name: "Uji kelola",
          npm: "7777",
          enabled: true,
          password: secret,
        };
        assert.equal(await manage(first, data), 403);
        assert.equal(await manage(admin, data), 204);
        assert.equal(await manage(admin, data), 409);
        const person = (await me(admin, "view=users&q=7777")).students.list[0];
        const credentials = { identifier: "7777", password: secret };
        const login = await send("auth/login", "", credentials);
        assert.equal(login.status, 200);
        const session = login.headers.get("set-cookie").split(";")[0];
        assert.equal(
          await manage(admin, {
            ...data,
            id: person.id,
            npm: "7778",
            enabled: false,
            password: undefined,
          }),
          204,
        );
        assert.equal((await send("auth/me", session)).status, 401);
        assert.equal(
          (await send("auth/login", "", { ...credentials, identifier: "7778" }))
            .status,
          401,
        );
        assert.equal(
          await manage(admin, { ...data, id: person.id, npm: "7778" }),
          204,
        );
        assert.equal(
          (await send("auth/login", "", { ...credentials, identifier: "7778" }))
            .status,
          200,
        );
        const prefs = {
          action: "preferences",
          difficulty: "HARD",
          count: 10,
          target: 4,
          tasks: true,
          grades: false,
          messages: false,
        };
        assert.equal(await manage(first, prefs), 204);
        assert.equal((await me(first)).preferences.target, 4);
        const system = {
          action: "system",
          max: 5,
          enabled: false,
          courses: ["Biologi"],
          instructions: "Soal singkat",
        };
        assert.equal(await manage(first, system), 403);
        assert.equal(await manage(admin, system), 204);
        assert.equal((await me(first)).config.max, 5);
        assert.equal(await manage(first, prefs), 422);
        assert.equal(
          (await me(admin, "view=tasks&student=" + person.id)).students.profile
            .total,
          0,
        );
        return;
      }
      const account = await me(first, "view=history&page=2");
      if (process.env.HANI_API_EXERCISE_ONLY === "1") {
        await exercises(db, origin, first, admin);
        return;
      }
      assert.equal(account.stats.total, 33);
      assert.equal(account.students, null);
      assert.equal(account.matches, 13);
      assert.equal(account.recent.length, 3);
      assert.equal(account.streak, 13);
      assert.equal(account.week.length, 7);
      assert.equal((await me(first, "view=tasks&q=Lain")).matches, 0);
      assert.equal((await me(first, "view=history&days=1")).matches, 1);
      assert.equal(
        (await me(first, "view=tasks&status=NOT_STARTED")).matches,
        20,
      );
      assert.equal(
        (await me(admin, "view=users&page=6")).students.list.length,
        6,
      );
      assert.equal((await me(admin, "view=users&q=5001")).matches, 1);
      const person = (await me(admin, "view=users&q=5001")).students.list[0];
      const scoped = "view=tasks&student=" + person.id;
      assert.equal((await me(admin, scoped)).matches, 1);
      assert.equal((await me(first, scoped)).matches, 0);
      assert.equal((await me(admin, "view=tasks&q=Lain")).matches, 1);
      assert.equal((await send("users/me", "", { name: "Test" })).status, 401);
      assert.equal((await send("users/me", first, { name: "  " })).status, 422);
      assert.equal(
        (await send("users/me", first, { name: "Test", role: "ADMIN" })).status,
        422,
      );
      assert.equal(
        (
          await send("users/me", first, {
            name: "Nama Tes",
            program: "Akuntansi",
          })
        ).status,
        204,
      );
      assert.equal((await me(second)).name, "Nama Tes");
      assert.equal((await me(second)).program, "Akuntansi");
      const change = (currentPassword, newPassword) =>
        send("users/me/password", first, { currentPassword, newPassword });
      const next = randomBytes(16).toString("hex");
      assert.equal((await change("wrong", next)).status, 403);
      assert.equal((await change(secret, "short")).status, 422);
      assert.equal((await change(secret, next)).status, 204);
      for (const cookie of [first, second])
        assert.equal((await send("auth/me", cookie)).status, 401);
      assert.equal(
        (await send("auth/login", "", { identifier: "0001", password: secret }))
          .status,
        401,
      );
      await login(false, next);
      assert.equal((await me(admin)).role, "ADMIN");
      const { testBrowser } = await import("./dashboard-browser.mjs");
      await seedExercise(db);
      await testBrowser(host, next, secret, db, liveDB);
    } finally {
      api?.kill();
      await server.stop();
      await db.close();
      await liveDB?.end();
    }
  },
);

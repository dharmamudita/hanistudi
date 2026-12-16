import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
test("profiles enforces identity constraints and blocks public reads", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated;");
    await db.exec(
      await readFile("supabase/migrations/20261215000100_profiles.sql", "utf8"),
    );
    await db.exec(
      await readFile("supabase/migrations/20261215000200_learning.sql", "utf8"),
    );
    await db.exec(
      await readFile("supabase/migrations/20261215000300_auth.sql", "utf8"),
    );
    await db.exec(
      await readFile(
        "supabase/migrations/20261215000400_workspace.sql",
        "utf8",
      ),
    );
    await db.exec(
      await readFile("supabase/migrations/20261215000500_grading.sql", "utf8"),
    );
    await db.exec(
      await readFile("supabase/migrations/20261216000600_chat.sql", "utf8"),
    );
    await db.exec(await readFile("supabase/migrations/20261216000700_management.sql","utf8"));
    await db.exec(await readFile("supabase/migrations/20261216000800_paper.sql","utf8"));
    const auth = await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='hani_internal' AND rowsecurity",
    );
    assert.equal(auth.rows.length, 5);
    const { rows } = await db.query(`SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND rowsecurity
      AND NOT has_table_privilege('anon', format('%I.%I',schemaname,tablename), 'SELECT,INSERT,UPDATE,DELETE')
      AND NOT has_table_privilege('authenticated', format('%I.%I',schemaname,tablename), 'SELECT,INSERT,UPDATE,DELETE')`);
    assert.equal(rows.length, 10);
    const insert = "insert into profiles (npm,full_name) values ('001','Test')";
    await db.exec(insert);
    await assert.rejects(db.exec(insert), { code: "23505" });
    await assert.rejects(
      db.exec("insert into profiles(full_name) values ('Test')"),
      { code: "23514" },
    );
    await db.exec(
      "insert into profiles(full_name,role) values ('Test','ADMIN')",
    );
    await db.exec(`INSERT INTO tasks(user_id,course_name,topic,study_description,difficulty,question_count)
      SELECT id,'Test','Test','Test','EASY',5 FROM profiles WHERE npm = '001'`);
    await assert.rejects(
      db.exec(`INSERT INTO submissions(task_id,user_id)
      SELECT t.id,p.id FROM tasks t CROSS JOIN profiles p WHERE p.role='ADMIN'`),
      { code: "23503" },
    );
    await db.exec(
      "INSERT INTO submissions(task_id,user_id) SELECT id,user_id FROM tasks",
    );
    await assert.rejects(
      db.exec(
        "INSERT INTO evaluations(submission_id,final_score) SELECT id,101 FROM submissions",
      ),
      { code: "23514" },
    );
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      await assert.rejects(db.exec("select * from profiles"), {
        code: "42501",
      });
      await db.exec(
        "reset role; grant select on profiles to " +
          role +
          "; set role " +
          role,
      );
      assert.equal((await db.query("select * from profiles")).rows.length, 0);
      await db.exec("reset role");
    }
  } finally {
    await db.close();
  }
});

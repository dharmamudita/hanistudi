import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("login rejects identity or credential changes after password verification", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated");
    for (const name of (await readdir("supabase/migrations"))
      .filter((n) => n.endsWith(".sql"))
      .sort()) {
      await db.exec(await readFile("supabase/migrations/" + name, "utf8"));
    }
    const {
      rows: [profile],
    } = await db.query(
      "insert into profiles(npm,full_name) values('001','Test') returning id",
    );
    await db.query(
      "insert into hani_internal.credentials(profile_id,identifier,password_hash) values($1,'001','$argon2id$verified-hash')",
      [profile.id],
    );
    const sql = await readFile("apps/api/src/auth/login.sql", "utf8");
    const args = [
      null,
      new Uint8Array(32).fill(1),
      profile.id,
      new Uint8Array(32).fill(2),
      "$argon2id$verified-hash",
      "001",
      "USER",
    ];
    for (const change of [
      "update profiles set is_active=false",
      "update profiles set npm='002'; update hani_internal.credentials set identifier='002'",
      "update hani_internal.credentials set password_hash='$argon2id$new-hash'",
      "update hani_internal.credentials set identifier='002'",
    ]) {
      await db.exec("begin");
      await db.exec(change);
      await db.query(sql, args);
      const {
        rows: [result],
      } = await db.query(
        "select count(*)::int as count from hani_internal.sessions",
      );
      assert.equal(result.count, 0, change);
      await db.exec("rollback");
    }
    await db.query(sql, args);
    const {
      rows: [result],
    } = await db.query(
      "select count(*)::int as count from hani_internal.sessions where expires_at>now()",
    );
    assert.equal(result.count, 1);
  } finally {
    await db.close();
  }
});

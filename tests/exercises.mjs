import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
export async function exercises(db, origin, user, admin) {
  const request = (path, method = "GET", data, cookie = user) =>
    fetch(origin + "tasks" + path, {
      method,
      headers: {
        cookie,
        "Content-Type": "application/json",
        "X-Hani-Request": "1",
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(130000),
    });
  const course = "Akuntansi Syariah";
  const data = {
    request: randomUUID(),
    course,
    topic: "Murabahah",
    description:
      "Murabahah adalah akad jual beli dengan harga perolehan dan margin yang disepakati. Penjual mengungkapkan biaya perolehan kepada pembeli. Misalnya harga perolehan Rp10 juta dan margin Rp2 juta, sehingga harga jual Rp12 juta. Pembeli dapat melunasi dengan angsuran sama rata selama 12 bulan.",
    difficulty: "EASY",
    count: 5,
  };
  assert.equal((await request("", "POST", data, admin)).status, 403);
  assert.equal((await request("", "POST", { ...data, count: 7 })).status, 422);
  assert.equal(
    (
      await request("", "POST", {
        ...data,
        file: { name: "x.pdf", mime: "application/pdf", data: "YWJj" },
      })
    ).status,
    415,
  );
  if (process.env.HANI_TEST_GEMINI === "1") {
    const generated = await request("", "POST", data);
    assert.equal(
      generated.status,
      200,
      "Live Gemini status " + generated.status,
    );
    assert.equal((await generated.json()).id, data.request);
    assert.equal((await request("", "POST", data)).status, 200);
  } else {
    await seedExercise(db, data.request);
  }
  const path = "/" + data.request;
  const load = async () => {
    const r = await request(path);
    assert.equal(r.status, 200);
    return r.json();
  };
  const sheet = await load();
  const invalid = { name: "uji.jpg", mime: "image/jpeg", data: "YWJj" };
  assert.equal(
    (await request(path + "/evidence", "POST", invalid)).status,
    409,
  );
  assert.equal(sheet.questions.length, 5);
  assert.ok(
    Date.parse(sheet.deadline) - Date.parse(sheet.serverTime) > 7100000,
  );
  assert.equal((await request(path, "GET", undefined, admin)).status, 403);
  assert.equal((await request("/" + randomUUID())).status, 404);
  for (const q of sheet.questions)
    assert.deepEqual(Object.keys(q).sort(), ["id", "kind", "options", "text"]);
  const question = sheet.questions[0];
  const payload = {
    revision: 0,
    answers: {
      [question.id]:
        question.kind === "CHOICE" ? question.options[0] : "Jawaban tersimpan",
    },
  };
  assert.equal(
    (
      await request(path, "PATCH", {
        revision: 0,
        answers: { [randomUUID()]: "x" },
      })
    ).status,
    422,
  );
  assert.equal((await request(path, "PATCH", payload)).status, 200);
  assert.equal((await request(path, "PATCH", payload)).status, 409);
  const saved = await load();
  assert.deepEqual(saved.answers, payload.answers);
  assert.equal(saved.deadline, sheet.deadline);
  assert.equal(
    (await request(path, "POST", { ...payload, revision: 1 })).status,
    200,
  );
  assert.equal((await load()).status, "PENDING_GRADING");
  assert.equal(
    (await request(path + "/evidence", "POST", invalid)).status,
    415,
  );
  assert.equal(
    (await request(path + "/evidence", "POST", invalid, admin)).status,
    403,
  );
  assert.equal(
    (await request(path, "PATCH", { ...payload, revision: 2 })).status,
    410,
  );
  if (process.env.HANI_TEST_CLOUDINARY === "1") {
    const { createHash } = await import("node:crypto");
    const env = process.env;
    for (const key of [
      "CLOUDINARY_CLOUD_NAME",
      "CLOUDINARY_API_SECRET",
      "CLOUDINARY_API_KEY",
    ])
      assert.ok(env[key]);
    const photo = {
      name: "test.png",
      mime: "image/png",
      data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    };
    assert.equal(
      (await request(path + "/evidence", "POST", photo)).status,
      200,
    );
    const row = (
      await db.query(
        "select evidence_urls from submissions where task_id=$1::uuid",
        [data.request],
      )
    ).rows[0];
    const asset = new URL(row.evidence_urls[0]);
    const public_id = asset.pathname.match(
      /\/image\/authenticated\/(?:s--[\w-]+--\/)?v\d+\/(hani-studi\/evidence\/[\w-]+)\.png$/,
    )?.[1];
    assert.ok(public_id, "Unexpected test asset path");
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHash("sha256")
      .update(
        "public_id=" +
          public_id +
          "&timestamp=" +
          timestamp +
          "&type=authenticated" +
          env.CLOUDINARY_API_SECRET,
      )
      .digest("hex");
    const cleanup = await fetch(
      "https://api.cloudinary.com/v1_1/" +
        env.CLOUDINARY_CLOUD_NAME +
        "/image/destroy",
      {
        method: "POST",
        body: new URLSearchParams({
          public_id,
          timestamp,
          type: "authenticated",
          api_key: env.CLOUDINARY_API_KEY,
          signature,
        }),
      },
    );
    assert.equal((await cleanup.json()).result, "ok");
    assert.equal((await load()).hasEvidence, true);
    console.log("Cloudinary test upload and cleanup passed");
  }
  await db.query(
    `UPDATE tasks SET status='IN_PROGRESS',started_at=now()-interval '121 minutes',deadline_at=now()-interval '1 minute',submitted_at=null WHERE id=$1::uuid`,
    [data.request],
  );
  await db.query(
    "UPDATE submissions SET status='DRAFT',submitted_at=null WHERE task_id=$1::uuid",
    [data.request],
  );
  assert.equal(
    (await request(path, "POST", { revision: 2, answers: {} })).status,
    410,
  );
  const expired = await load();
  assert.deepEqual(expired.answers, payload.answers);
  assert.equal(expired.status, "PENDING_GRADING");
  assert.equal(expired.submitted, expired.deadline);
  console.log(
    "Exercise API passed. Source:",
    process.env.HANI_TEST_GEMINI === "1" ? "Gemini" : "isolated fixtures",
  );
}

export async function seedExercise(db, id = randomUUID()) {
  // Test fixtures stay inside the isolated database. No provider is called or imitated.
  await db.query(
    `INSERT INTO tasks(id,user_id,course_name,topic,study_description,difficulty,question_count,status,started_at,deadline_at)
 SELECT $1::uuid,id,'Uji latihan','Topik uji','Tes','EASY',5,'IN_PROGRESS',now(),now()+interval '2 hours' FROM profiles WHERE npm='0001'`,
    [id],
  );
  await db.query(
    `INSERT INTO questions(task_id,position,question_text,question_type,options,correct_answer,rubric,points)
 SELECT $1::uuid,i,'Pertanyaan uji '||i,case when i=2 then 'CHOICE' else 'ESSAY' end,
 '["Satu","Dua","Tiga","Empat"]','"Satu"','"Rubrik uji"',20 FROM generate_series(1,5) i`,
    [id],
  );
  await db.query(
    "insert into submissions(task_id,user_id) select id,user_id from tasks where id=$1::uuid",
    [id],
  );
}

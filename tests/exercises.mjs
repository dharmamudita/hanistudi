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
      signal: AbortSignal.timeout(170000),
    });
  if (process.env.HANI_TEST_JOURNAL === "1") {
    const { journal } = await import("./journal.mjs");
    return journal(request, db);
  }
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
  if (process.env.HANI_TEST_PAPER === "1") {
    await seedExercise(db, data.request);
    const path = "/" + data.request;
    await db.query(
      "update submissions set answers=jsonb_build_object('paper',true) where task_id=$1::uuid",
      [data.request],
    );
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "chrome",
    });
    let files;
    try {
      const page = await browser.newPage({
        viewport: { width: 640, height: 360 },
      });
      await page.setContent(
        "<main style='font:32px sans-serif'>1. Satu<br>2. A</main>",
      );
      const first = await page.screenshot();
      await page.setContent(
        "<main style='font:32px sans-serif'>3. Satu<br>4. Satu<br>5. Satu</main>",
      );
      const second = await page.pdf();
      files = [
        { name: "1.png", mime: "image/png", data: first.toString("base64") },
        {
          name: "2.pdf",
          mime: "application/pdf",
          data: second.toString("base64"),
        },
      ];
    } finally {
      await browser.close();
    }
    const submit = await request(path + "/paper", "POST", {
      revision: 0,
      files,
    });
    assert.equal(submit.status, 200);
    const report = async () => (await request(path + "/evaluation")).json();
    const result = await report();
    try {
      assert.equal(result.files.length, 2);
      assert.equal(result.paper, true);
      assert.equal(
        (await request(path + "/paper", "POST", { revision: 0, files })).status,
        410,
      );
      for (const url of result.files) {
        const r = url.startsWith("/")
          ? await request(path + "/paper/2.pdf")
          : await fetch(url, { redirect: "error" });
        console.log("Test attachment", r.status, r.headers.get("content-type"));
        assert.equal(r.status, 200);
        await r.arrayBuffer();
      }
      if (process.env.HANI_TEST_GEMINI === "1") {
        const run = await request(path + "/evaluation", "POST");
        assert.equal((await run.json()).status, "GRADED");
        const graded = await report();
        assert.equal(graded.items[1].percent, 100);
        assert.ok(graded.items[4].transcript);
        console.log("Grading across image and PDF passed");
      }
    } finally {
      const { createHash } = await import("node:crypto");
      for (const url of result.files) {
        if (url.startsWith("/")) continue;
        const [, kind, id] = new URL(url).pathname.match(
          /\/(image|raw)\/authenticated\/(?:s--[\w-]+--\/)?v\d+\/(hani-studi\/evidence\/[\w-]+\.(?:png|pdf))$/,
        );
        const public_id = kind === "raw" ? id : id.replace(/\.\w+$/, "");
        const timestamp = String(Math.floor(Date.now() / 1000));
        const signature = createHash("sha256")
          .update(
            "public_id=" +
              public_id +
              "&timestamp=" +
              timestamp +
              "&type=authenticated" +
              process.env.CLOUDINARY_API_SECRET,
          )
          .digest("hex");
        const cleanup = await fetch(
          "https://api.cloudinary.com/v1_1/" +
            process.env.CLOUDINARY_CLOUD_NAME +
            "/" +
            kind +
            "/destroy",
          {
            method: "POST",
            body: new URLSearchParams({
              public_id,
              timestamp,
              type: "authenticated",
              api_key: process.env.CLOUDINARY_API_KEY,
              signature,
            }),
          },
        );
        assert.equal((await cleanup.json()).result, "ok");
      }
      console.log("Temporary test attachments removed");
    }
    return;
  }
  if (process.env.HANI_TEST_GEMINI === "1") {
    const generated = await request("", "POST", data);
    assert.equal(
      generated.status,
      200,
      "Live Gemini status " + generated.status,
    );
    assert.equal((await generated.json()).id, data.request);
    assert.equal((await request("", "POST", data)).status, 200);
    assert.equal(
      (await request("/" + data.request, "POST", { revision: 0, answers: {} }))
        .status,
      422,
    );
    data.request = randomUUID();
  }
  // Keep checking legacy drafts and grading independently of new paper exercises.
  await seedExercise(db, data.request);
  const path = "/" + data.request;
  const load = async () => {
    const r = await request(path);
    assert.equal(r.status, 200);
    return r.json();
  };
  const sheet = await load();
  const endpoint = path + "/evaluation";
  assert.equal((await request(endpoint)).status, 404);
  assert.equal((await request(endpoint, "POST")).status, 409);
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
  const pdf = {
    name: "a.pdf",
    mime: "application/pdf",
    data: Buffer.from("%PDF-1.4\n%%EOF").toString("base64"),
  };
  const batch = { revision: 0, files: [pdf, pdf] };
  assert.equal(
    (await request(path + "/paper", "POST", { revision: 0, files: [] })).status,
    422,
  );
  assert.equal(
    (
      await request(path + "/paper", "POST", {
        revision: 0,
        files: [pdf, invalid],
      })
    ).status,
    415,
  );
  assert.equal(
    (
      await request(path + "/paper", "POST", {
        revision: 0,
        files: Array(9).fill(pdf),
      })
    ).status,
    413,
  );
  assert.equal(
    (await request(path + "/paper", "POST", batch, admin)).status,
    403,
  );
  assert.equal(
    (await request(path + "/paper", "POST", { ...batch, revision: 1 })).status,
    409,
  );
  assert.equal(
    (await request("", "POST", { ...data, files: [pdf, invalid] })).status,
    415,
  );
  const paperId = randomUUID();
  await seedExercise(db, paperId);
  await db.query(
    "update submissions set answers=jsonb_build_object('paper',true) where task_id=$1::uuid",
    [paperId],
  );
  assert.equal(
    (await request("/" + paperId, "POST", { revision: 0, answers: {} })).status,
    422,
  );
  const doc = "/" + paperId + "/paper";
  assert.equal((await request(doc, "POST", batch)).status, 200);
  assert.equal((await request(doc, "POST", batch)).status, 410);
  assert.equal(
    (await request(doc + "/1.pdf", "GET", undefined, "")).status,
    401,
  );
  assert.equal((await request(doc + "/3.pdf")).status, 404);
  assert.equal(
    (await request(doc + "/1.pdf", "GET", undefined, admin)).status,
    200,
  );
  assert.equal(await (await request(doc + "/2.pdf")).text(), "%PDF-1.4\n%%EOF");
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
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "chrome",
    });
    const page = await browser.newPage({
      viewport: { width: 640, height: 480 },
    });
    const readable = process.env.HANI_TEST_READABLE === "1";
    if (readable)
      await page.setContent(
        "<main style='padding:30px;font:26px sans-serif'>Jawaban soal 1<br>Akad murabahah<br>Harga jual = biaya + margin<br>Rp10.000.000 + Rp2.000.000<br>= Rp12.000.000</main>",
      );
    const capture = await page.screenshot();
    await browser.close();
    const photo = {
      name: "test.png",
      mime: "image/png",
      data: capture.toString("base64"),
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
    const vision =
      process.env.HANI_TEST_GEMINI === "1"
        ? await request(endpoint, "POST")
        : null;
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
    if (vision) {
      assert.equal(vision.status, 200);
      assert.equal(
        (await vision.json()).status,
        readable ? "GRADED" : "NEEDS_REVIEW",
      );
      console.log(
        readable
          ? "Gemini Vision evaluation passed"
          : "Blank image review passed",
      );
    }
    await db.query(
      "update submissions set evidence_urls='[]' where task_id=$1::uuid",
      [data.request],
    );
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
  const pending = await request(endpoint);
  assert.equal(pending.status, 200);
  assert.equal((await pending.json()).questions[0].key, null);
  const response = await request(endpoint, "POST");
  assert.equal(response.status, 200);
  const live = process.env.HANI_TEST_GEMINI === "1";
  const status = live ? "GRADED" : "GRADING_FAILED";
  assert.equal((await response.json()).status, status);
  const report = await (
    await request(endpoint, "GET", undefined, admin)
  ).json();
  assert.equal(report.status, status);
  assert.equal((await load()).status, status);
  assert.equal((await request(endpoint, "POST")).status, 409);
  if (live) {
    assert.ok(report.score >= 0 && report.score <= 100);
    assert.equal(report.items.length, 5);
    assert.ok(report.items.slice(1).every((q) => q.percent === 0));
    assert.ok(report.feedback.personal && report.feedback.advice);
    assert.equal(
      (await request(endpoint, "POST", undefined, admin)).status,
      409,
    );
    console.log("Live Gemini evaluation passed");
  } else {
    assert.equal(report.score, null);
    assert.equal(
      (await request(endpoint, "POST", undefined, admin)).status,
      200,
    );
  }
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

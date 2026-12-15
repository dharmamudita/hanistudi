import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

export async function chat(db, origin, user, admin) {
  const request = (cookie, query = "", method = "GET", data) =>
    fetch(origin + "chat" + query, {
      method,
      headers: {
        cookie,
        "Content-Type": "application/json",
        "X-Hani-Request": "1",
      },
      body: data ? JSON.stringify(data) : undefined,
    });
  const get = async (cookie, query) => {
    const r = await request(cookie, "?view=" + query);
    assert.equal(r.status, 200);
    return r.json();
  };
  const post = (cookie, data) =>
    request(cookie, "", "POST", { request: randomUUID(), ...data });
  const read = (cookie, data) => request(cookie, "", "PATCH", data);
  assert.equal((await request("", "?view=badge")).status, 401);
  assert.equal((await request(user, "?view=inbox")).status, 422);
  const inbox = await get(admin, "inbox&q=0001");
  assert.equal(inbox.total, 1);
  const student = inbox.contacts[0].id;
  const other = (await get(admin, "inbox&q=5001")).contacts[0].id;
  assert.equal((await post(user, { student: other, text: "x" })).status, 422);
  assert.equal(
    (await request(user, "?view=thread&student=" + other)).status,
    422,
  );
  assert.equal((await post(user, { text: "   " })).status, 422);
  assert.equal((await post(admin, { text: "x" })).status, 422);
  assert.equal(
    (
      await post(user, {
        text: "",
        file: { name: "file.pdf", mime: "application/pdf", data: "YWJj" },
      })
    ).status,
    415,
  );
  assert.equal((await read(user, {})).status, 204);
  const id = randomUUID();
  for (let i = 0; i < 2; i++)
    assert.equal((await post(user, { text: "Halo", request: id })).status, 200);
  const thread = await get(admin, "thread&student=" + student);
  assert.equal(thread.online, true);
  assert.equal(thread.messages.length, 1);
  assert.equal(thread.messages[0].mine, false);
  assert.equal(thread.unread, 1);
  assert.equal(
    (await get(admin, "thread&student=" + other)).messages.length,
    0,
  );
  assert.equal(
    (await get(admin, "inbox&unread=true")).contacts[0].preview,
    "Halo",
  );
  await post(user, { text: "Lanjutan" });
  assert.equal((await read(admin, { student, through: id })).status, 204);
  assert.equal((await get(admin, "badge")).unread, 1);
  const now = await get(user, "thread");
  assert.equal(now.messages[0].read, true);
  assert.equal(now.messages[1].read, false);
  assert.equal(
    (await read(admin, { student, through: now.messages[1].id })).status,
    204,
  );
  assert.equal((await get(admin, "badge")).unread, 0);
  assert.equal(
    (await post(admin, { student, text: "Pesan pengelola" })).status,
    200,
  );
  assert.equal((await get(user, "badge")).unread, 1);
  await db.exec(
    "INSERT INTO messages(conversation_id,sender_id,content,created_at) SELECT id,user_id,'Lama '||i,now()-i*interval '1 day' FROM conversations CROSS JOIN generate_series(1,32) i",
  );
  const recent = await get(user, "thread");
  assert.equal(recent.messages.length, 30);
  assert.equal(recent.more, true);
  const past = await get(user, "thread&before=" + recent.messages[0].id);
  assert.equal(past.more, false);
  assert.equal(past.messages.length, 5);
  assert.equal(
    new Set([...recent.messages, ...past.messages].map((m) => m.id)).size,
    35,
  );
  if (process.env.HANI_TEST_CLOUDINARY === "1") {
    const { createHash } = await import("node:crypto");
    const env = process.env;
    for (const key of [
      "CLOUDINARY_API_KEY",
      "CLOUDINARY_CLOUD_NAME",
      "CLOUDINARY_API_SECRET",
    ])
      assert.ok(env[key]);
    const file = {
      name: "uji.png",
      mime: "image/png",
      data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    };
    const sent = await post(user, { text: "", file });
    assert.equal(sent.status, 200);
    const { id } = await sent.json();
    const message = (
      await get(admin, "thread&student=" + student)
    ).messages.find((m) => m.id === id);
    const url = new URL(message.image);
    const public_id = url.pathname.match(
      /\/image\/authenticated\/(?:s--[\w-]+--\/)?v\d+\/(hani-studi\/chat\/[\w-]+)\.png$/,
    )?.[1];
    assert.ok(public_id);
    try {
      const image = await fetch(url);
      assert.equal(image.status, 200);
      assert.equal(
        Buffer.from(await image.arrayBuffer()).toString("base64"),
        file.data,
      );
    } finally {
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
      console.log("Test photo removed");
    }
  }
  console.log(
    "Chat participants, receipts, inbox, presence and pagination passed",
  );
}

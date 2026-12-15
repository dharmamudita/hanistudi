import assert from "node:assert/strict";
export async function chatBrowser(
  browser,
  baseURL,
  host,
  userPassword,
  adminPassword,
  liveDB,
) {
  const errors = [];
  const topics = new Map();
  const delivered = new Set();
  const login = async (admin) => {
    const p = await browser.newPage({
      baseURL,
      viewport: { width: 390, height: 840 },
      reducedMotion: "reduce",
    });
    p.on("websocket", (ws) =>
      ws.on("framereceived", ({ payload }) => {
        if (String(payload).includes("refresh")) delivered.add(admin);
      }),
    );
    p.setDefaultTimeout(18000);
    p.on("pageerror", (error) => errors.push(error.message));
    await p.route("**/api/v1/**", async (route) => {
      try {
        const response = await route.fetch({
          url: route
            .request()
            .url()
            .replace(baseURL, "http://" + host),
        });
        const request = route.request();
        if (response.status() >= 500)
          errors.push(
            "HTTP " + response.status() + " " + new URL(request.url()).pathname,
          );
        if (liveDB && request.url().endsWith("chat?view=badge")) {
          const { live } = await response.json();
          if (live?.topic) topics.set(admin, live.topic);
        }
        await route.fulfill({ response });
        // PGlite has no Realtime service. Run the same signal function on Supabase
        // after successful writes, forwarding only the isolated topic names.
        if (
          liveDB &&
          topics.size === 2 &&
          response.ok() &&
          request.url().endsWith("/chat") &&
          (request.method() === "POST" ||
            (request.method() === "PATCH" && request.postDataJSON().through))
        ) {
          await liveDB
            .query("select hani_internal.chat_changed($1,$2)", [
              topics.get(false),
              topics.get(true),
            ])
            .catch((e) => errors.push(e.code));
        }
      } catch {
        await route.abort().catch(() => {});
      }
    });
    await p.goto(admin ? "/admin" : "/login");
    await p.locator("#identifier").fill(admin ? "9999" : "0001");
    await p.locator("#password").fill(admin ? adminPassword : userPassword);
    await p.getByRole("button", { name: "Masuk", exact: true }).click();
    await p.waitForURL(baseURL + (admin ? "/admin" : "") + "/dashboard");
    return p;
  };
  const user = await login(false),
    admin = await login(true);
  const responsive = async (p, name) => {
    for (const width of [320, 390, 768, 1280]) {
      await p.setViewportSize({ width, height: 840 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow " + width,
      );
      if (
        process.env.HANI_SCREENSHOTS === "1" &&
        (width === 390 || width === 1280)
      )
        await p.screenshot({ path: "test-results/" + name + width + ".png" });
    }
  };
  for (const p of [user, admin]) {
    await p.getByRole("link", { name: "Buka percakapan" }).waitFor();
    assert.equal(await p.getByRole("navigation").getByRole("link").count(), 4);
    assert.equal(await p.locator("nav a[href$='/chat']").count(), 0);
    assert.equal(await p.locator("a[href$='/chat']").count(), 1);
  }
  await admin.getByRole("link", { name: "Buka percakapan" }).click();
  await admin.getByLabel("Cari pengguna").fill("0001");
  await admin.getByRole("button", { name: /0001/ }).click();
  await admin.getByLabel("Tulis pesan").fill("Selamat belajar");
  await admin.getByRole("button", { name: "Kirim pesan" }).click();
  await admin
    .getByRole("log")
    .getByText("Selamat belajar", { exact: true })
    .waitFor();
  await user
    .getByLabel("1 pesan belum dibaca", { exact: true })
    .first()
    .waitFor();
  await user.getByRole("link", { name: "Buka percakapan" }).click();
  await user.getByText("Selamat belajar", { exact: true }).waitFor();
  await admin.getByLabel("Dibaca", { exact: true }).waitFor();
  await user.getByLabel("Lampirkan gambar").setInputFiles({
    name: "uji.png",
    mimeType: "image/png",
    buffer: await user.screenshot(),
  });
  await user.getByRole("button", { name: "Hapus gambar" }).click();
  await user.getByLabel("Tulis pesan").fill("Terima kasih ");
  await user.getByLabel("Pilih emoji").click();
  await user.getByRole("button", { name: "😊" }).click();
  await user.getByLabel("Tulis pesan").press("Enter");
  await admin
    .getByRole("log")
    .getByText("Terima kasih 😊", { exact: true })
    .waitFor();
  await user.getByLabel("Dibaca", { exact: true }).waitFor();
  await responsive(user, "chat-user");
  await responsive(admin, "chat-admin");
  await user.reload();
  await user.getByText("Terima kasih 😊", { exact: true }).waitFor();
  await admin.goto("/admin/chat");
  await admin.getByLabel("Belum dibaca", { exact: true }).check();
  await admin.getByText("Tidak ada pesan belum dibaca.").waitFor();
  await user.getByLabel("Tulis pesan").fill("Tugas sudah selesai");
  await user.getByLabel("Tulis pesan").press("Enter");
  await admin.getByText("Tugas sudah selesai", { exact: true }).waitFor();
  if (process.env.HANI_LIVE_CHAT === "1")
    assert.equal(
      delivered.size,
      2,
      "Both browsers must receive a live broadcast",
    );
  assert.deepEqual(errors, []);
  await user.close();
  await admin.close();
  console.log("Two browser sessions passed");
}

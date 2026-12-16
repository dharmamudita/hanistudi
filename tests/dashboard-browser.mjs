import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { randomBytes } from "node:crypto";

export async function testBrowser(
  host,
  userPassword,
  adminPassword,
  db,
  liveDB,
) {
  const baseURL = "http://127.0.0.1:3287";
  const web = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "apps/web",
      "-H",
      "127.0.0.1",
      "-p",
      "3287",
    ],
    {
      windowsHide: true,
      env: {
        ...process.env,
        VERCEL_URL: "",
        HANI_API_PORT: host.split(":")[1],
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  let browser;
  try {
    let ready = false;
    web.stdout.on("data", (data) => {
      if (String(data).includes("Ready in")) ready = true;
    });
    for (let n = 0; !ready && n < 120 && web.exitCode === null; n++)
      await sleep(100);
    assert.ok(ready, "Next.js failed to start on port 3287");
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || "chrome",
    });
    if (process.env.HANI_CHAT_BROWSER === "1") {
      const { chatBrowser } = await import("./chat-browser.mjs");
      await chatBrowser(
        browser,
        baseURL,
        host,
        userPassword,
        adminPassword,
        liveDB,
      );
      return;
    }
    let submittedId;
    for (const admin of [false, true]) {
      const page = await browser.newPage({ baseURL, reducedMotion: "reduce" });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      // The production rewrite is fixed at build time. Route browser API calls to the isolated Rust process.
      await page.route("**/api/v1/**", async (route) => {
        const response = await route.fetch({
          url: route
            .request()
            .url()
            .replace(baseURL, "http://" + host),
        });
        await route.fulfill({ response });
      });
      page.setDefaultTimeout(12000);
      const prefix = admin ? "/admin" : "";
      await page.goto(admin ? "/admin" : "/login");
      const login = async (password) => {
        await page.locator("#identifier").fill(admin ? "9999" : "0001");
        await page.locator("#password").fill(password);
        const response = page.waitForResponse(
          (r) =>
            r.url().includes("/api/v1/auth/") &&
            r.request().method() === "POST",
        );
        await page.getByRole("button", { name: "Masuk", exact: true }).click();
        assert.equal((await response).status(), 200);
        await page.waitForURL(baseURL + prefix + "/dashboard");
        await page.getByText("Aktivitas 7 hari terakhir").waitFor();
      };
      await login(admin ? adminPassword : userPassword);
      async function responsive(name) {
        for (const width of [1280, 768, 390, 320]) {
          await page.setViewportSize({ width, height: 860 });
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            name + " overflows at " + width,
          );
          if (
            process.env.HANI_SCREENSHOTS === "1" &&
            (width === 390 || width === 1280)
          )
            await page.screenshot({
              path: "test-results/" + name + width + ".png",
              fullPage: true,
            });
        }
      }
      await responsive(admin ? "admin-overview" : "overview");
      // Header DOM and geometry must survive short/long page transitions.
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 860 });
        await page.evaluate(() => {
          window.__haniHeader = document.querySelector("[data-study-header]");
        });
        const before = await page.locator("[data-study-header]").boundingBox();
        for (const title of [
          admin ? "Pengguna" : "Tugas",
          "Pengaturan",
          admin ? "Ringkasan" : "Beranda",
        ]) {
          const link = page
            .getByRole("navigation", { name: "Menu utama" })
            .getByRole("link", { name: title, exact: true });
          const destination = await link.getAttribute("href");
          await link.click();
          await page.waitForURL(new URL(destination, baseURL).href);
          await page.locator("#study-content h1").waitFor();
          assert.equal(
            await page.evaluate(
              () =>
                window.__haniHeader ===
                document.querySelector("[data-study-header]"),
            ),
            true,
            "navigation must preserve the header DOM",
          );
          const after = await page.locator("[data-study-header]").boundingBox();
          for (const key of ["x", "width", "height"])
            assert.ok(
              Math.abs(before[key] - after[key]) < 1,
              `header ${key} shifted at ${width}px`,
            );
        }
      }
      await page.goto(admin ? "/admin/users" : "/history");
      await page.getByLabel("Berikutnya").click();
      await page
        .getByText(admin ? "Halaman 2 dari 6" : "Halaman 2 dari 2")
        .waitFor();
      await responsive(admin ? "directory" : "history");
      // Applying filters must preserve the document (client navigation), and
      // pages without a chat badge must not start badge polling.
      const badgeRequests = [];
      const onRequest = (request) => {
        if (request.url().includes("/api/v1/chat?view=badge"))
          badgeRequests.push(request.url());
      };
      page.on("request", onRequest);
      await page.evaluate(() => {
        window.__haniFilterDocument = true;
      });
      await page.getByLabel("Pencarian").fill(admin ? "5001" : "Topik 33");
      await page.getByRole("button", { name: "Terapkan" }).click();
      await page
        .getByText(admin ? "1 pengguna" : "1 tugas · Tanggal pengumpulan", {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await page.evaluate(() => window.__haniFilterDocument),
        true,
        "filter must not reload the document",
      );
      assert.equal(badgeRequests.length, 0, "hidden chat badge must not fetch");
      page.off("request", onRequest);
      if (admin) {
        await page
          .getByRole("link", { name: "Tugas Test 1", exact: true })
          .click();
        await page.getByText("Lain", { exact: true }).waitFor();
        await page
          .getByText("1 tugas · Tanggal dibuat", { exact: true })
          .waitFor();
      }
      await page.getByRole("link", { name: "Pengaturan" }).click();
      await page.getByText("Profil saya").waitFor();
      assert.equal(await page.locator("a[href$='/chat']").count(), 0);
      if (!admin) {
        await page.getByLabel("Target tugas per 7 hari").fill("6");
        await page.locator('select[name="count"]').selectOption("10");
        await page.getByRole("button", { name: "Simpan preferensi" }).click();
        await page.getByText("Perubahan tersimpan.").waitFor();
        await page.reload();
        assert.equal(
          await page.getByLabel("Target tugas per 7 hari").inputValue(),
          "6",
        );
      }
      await responsive(admin ? "admin-settings" : "settings");
      await page.getByLabel("Nama lengkap").fill("Profil Uji");
      if (!admin)
        await page.getByLabel("Program studi").fill("Akuntansi Syariah");
      await page.getByRole("button", { name: "Simpan profil" }).click();
      await page.getByText("Profil berhasil disimpan.").waitFor();
      await page.reload();
      assert.equal(
        await page.getByLabel("Nama lengkap").inputValue(),
        "Profil Uji",
      );
      if (!admin) {
        assert.equal(
          await page.getByLabel("Program studi").inputValue(),
          "Akuntansi Syariah",
        );
        const replacement = randomBytes(16).toString("hex");
        await page.locator("#currentPassword").fill(userPassword);
        await page.locator("#newPassword").fill(replacement);
        await page.locator("#confirm").fill("mismatch");
        await page.getByText("Ubah kata sandi", { exact: true }).click();
        await page.getByText("Konfirmasi kata sandi belum cocok.").waitFor();
        await page.locator("#confirm").fill(replacement);
        await page.getByText("Ubah kata sandi", { exact: true }).click();
        await page.getByText("Masuk kembali", { exact: true }).click();
        await login(replacement);
        await page.goto("/tasks");
        await page.getByRole("link", { name: "Buat tugas" }).click();
        assert.equal(
          await page.locator("input[name=count]:checked").inputValue(),
          "10",
        );
        await page.getByLabel("Mata kuliah").fill("Uji");
        await page.getByLabel("Topik atau subbab").fill("Uji");
        await page.getByRole("button", { name: "Buat latihan soal" }).click();
        await page.getByText(/Tulis minimal 30/).waitFor();
        const photo = {
          name: "satu.png",
          mimeType: "image/png",
          buffer: await page.screenshot(),
        };
        const second = { ...photo, name: "dua.png" };
        await page
          .getByLabel("Lampirkan materi")
          .setInputFiles([photo, second]);
        await page.getByText(/2 berkas dipilih/).waitFor();
        await page.getByLabel("Naikkan lampiran 2").click();
        await page.getByText("1. dua.png").waitFor();
        await page.getByLabel("Fokus latihan").selectOption("journal");
        await responsive("create");
        await db.query(
          "update questions set question_text=$1 where position=1 and task_id in (select id from tasks where course_name='Uji latihan')",
          ["Susun jurnal.\n| Tanggal | Transaksi | Nominal (Rp) |\n| 1 Mei | Setoran modal tunai | 1.000.000 |"],
        );
        await page.goto("/tasks");
        await page
          .getByRole("link", { name: "Lanjutkan", exact: true })
          .first()
          .click();
        await page.getByText("Pertanyaan uji 5").waitFor();
        await page.getByRole("cell", { name: "1.000.000" }).waitFor();
        assert.equal(
          await page.locator("textarea,input[type=radio]").count(),
          0,
        );
        const submit = page.getByRole("button", { name: "Kumpulkan jawaban" });
        assert.ok(await submit.isDisabled());
        const picker = page.getByLabel("Lampirkan jawaban");
        await picker.setInputFiles([photo, second]);
        await page.getByText(/2 berkas dipilih/).waitFor();
        await page.getByLabel("Hapus lampiran 2").click();
        await page.getByLabel("Hapus lampiran 1").click();
        const pdf = {
          name: "lembar.pdf",
          mimeType: "application/pdf",
          buffer: await page.pdf(),
        };
        await picker.setInputFiles([pdf, { ...pdf, name: "lanjutan.pdf" }]);
        await responsive("workspace");
        await submit.click();
        await page.getByText("Kirim 2 berkas jawaban?").waitFor();
        await page.getByRole("button", { name: "Ya, kumpulkan" }).click();
        await page.getByText("Jawaban berhasil dikumpulkan.").waitFor();
        submittedId = new URL(page.url()).pathname.split("/")[2];
        await page
          .getByRole("link", { name: "Lihat detail penilaian" })
          .click();
        await page.getByText("Rincian jawaban").waitFor();
        await page.getByText("Lembar jawaban (2 berkas)").click();
        assert.equal(
          await page.getByRole("link", { name: /Buka PDF/ }).count(),
          2,
        );
        await page.getByText("Penilaian gagal", { exact: true }).waitFor();
        assert.equal(await page.getByText("Ulangi penilaian").count(), 0);
        await responsive("evaluation-failure");
        await page.goto("/dashboard");
        await page.getByRole("link", { name: "Pengaturan" }).click();
      }
      if (admin) {
        await page.goto("/admin/tasks/" + submittedId);
        const retry = page.getByRole("button", { name: "Ulangi penilaian" });
        await retry.waitFor();
        const response = page.waitForResponse(
          (r) =>
            r.url().endsWith("/evaluation") && r.request().method() === "POST",
        );
        await retry.click();
        assert.equal((await response).status(), 200);
        await retry.waitFor();
        const items = Array.from({ length: 5 }, () => ({
          weight: 2,
          percent: 40,
          notes: "Catatan uji",
          discussion: "Pembahasan uji",
        }));
        items[0].checks = ["Selisih 100.000"];
        items[0].transcript = "| Akun | Debit | Kredit |\n| Kas | 100.000 | - |";
        await db.query("update tasks set status='GRADED' where id=$1::uuid", [
          submittedId,
        ]);
        await db.query(
          "update submissions set status='GRADED' where task_id=$1::uuid",
          [submittedId],
        );
        await db.query(
          "insert into evaluations(submission_id,grading_status,final_score,question_scores,feedback,graded_at) select id,'GRADED',40,$2,$3,now() from submissions where task_id=$1::uuid",
          [
            submittedId,
            JSON.stringify(items),
            JSON.stringify({ personal: "Evaluasi uji", advice: "Materi uji" }),
          ],
        );
        await page.reload();
        await page.getByText("Nilai akhir").waitFor();
        assert.equal(await page.getByText("Pembahasan uji").count(), 5);
        await page.getByText("Selisih 100.000").waitFor();
        await page.getByRole("cell", { name: "Kas", exact: true }).waitFor();
        await responsive("evaluation");
        await page.goto("/admin/tasks?min=40&max=40");
        await page.getByText("Topik uji", { exact: true }).waitFor();
        await page.getByLabel("Nilai minimum").fill("41");
        await page.getByLabel("Nilai maksimum").fill("100");
        await page.getByRole("button", { name: "Terapkan" }).click();
        await page.getByText(/0 tugas .*Tanggal dibuat/).waitFor();
        await page.goto("/admin/settings");
      }
      await page.getByRole("button", { name: "Keluar dari akun" }).click();
      await page.waitForURL(baseURL + (admin ? "/admin" : "/login"));
      assert.equal(
        await page.evaluate(() => localStorage.length + sessionStorage.length),
        0,
      );
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    web.kill();
    await browser?.close();
  }
}

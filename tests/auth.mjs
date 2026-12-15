import { chromium } from "playwright";
import assert from "node:assert/strict";

export async function run(pairs, baseURL = "http://localhost:3000") {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const index of [0, 1]) {
      const [id, password] = pairs[index];
      const admin = index === 1,
        login = admin ? "/admin" : "/login",
        prefix = admin ? "/admin" : "";
      const page = await browser.newPage({
        baseURL,
        viewport: { width: 1366, height: 850 },
      });
      page.setDefaultTimeout(25000);
      const auth = "/api/v1/auth/";
      const headers = { "x-hani-request": "1" };
      const wrong = await page.request.post(
        auth + (admin ? "login" : "admin/login"),
        { headers, data: { identifier: id, password } },
      );
      assert.equal(wrong.status(), 401);
      await page.goto(login);
      assert.equal(await page.getByRole("link").count(), 0);
      await page.locator("#identifier").fill(id);
      await page.locator("#password").fill(password);
      await page.getByRole("button", { name: "Tampilkan kata sandi" }).click();
      await page
        .getByRole("button", { name: "Sembunyikan kata sandi" })
        .click();
      const response = page.waitForResponse(
        (r) =>
          r.url().includes("/api/v1/auth/") && r.request().method() === "POST",
      );
      await page.getByRole("button", { name: "Masuk", exact: true }).click();
      assert.equal((await response).status(), 200);
      const session = (await page.context().cookies()).find(
        (c) => c.name === "hani_session",
      );
      assert.ok(session?.httpOnly);
      const res = await page.request.get(auth + "me");
      assert.equal(res.status(), 200);
      const account = await res.json();
      assert.equal(account.identifier, id);
      assert.equal(account.role, admin ? "ADMIN" : "USER");
      assert.equal(!!account.students, admin);
      await page.waitForURL(baseURL + prefix + "/dashboard", {
        waitUntil: "domcontentloaded",
      });
      await page.locator("nav").waitFor();
      assert.equal(await page.getByText("Keluar dari akun").count(), 0);
      for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 850 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        const nav = page.getByRole("navigation");
        assert.equal(await nav.getByRole("link").count(), 4);
        assert.equal(
          await nav.evaluate((el) => getComputedStyle(el).position),
          width < 768 ? "fixed" : "static",
        );
        if (!admin && width < 768)
          assert.ok(
            (await page
              .getByLabel("Pesan")
              .evaluate((el) => el.getBoundingClientRect().bottom)) <
              (await nav.evaluate((el) => el.getBoundingClientRect().top)),
          );
      }
      await page.goto(admin ? "/dashboard" : "/admin/dashboard");
      await page.waitForURL(baseURL + prefix + "/dashboard");
      await page.reload();
      await page.getByRole("link", { name: "Pengaturan" }).click();
      await page.getByRole("button", { name: "Keluar dari akun" }).click();
      await page.waitForURL(baseURL + login);
      assert.equal(
        (await page.context().cookies()).some((c) => c.name === "hani_session"),
        false,
      );
      const expired = await page.request.get(auth + "me", {
        headers: { cookie: "hani_session=" + session.value },
      });
      assert.equal(expired.status(), 401);
      await page.goto(prefix + "/dashboard");
      await page.waitForURL(baseURL + login);
      assert.equal(
        await page.evaluate(() => localStorage.length + sessionStorage.length),
        0,
      );
      console.log(account.role + " passed");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

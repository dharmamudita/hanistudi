import { test, expect } from "@playwright/test";
for (const width of [320, 390, 768, 1024, 1440]) {
  for (const admin of [false, true]) {
    test((admin ? "Admin " : "Pengguna ") + width, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 900 });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (r.method() === "POST") errors.push("POST " + r.url());
      });
      const fits = async () =>
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      await page.goto(admin ? "/admin" : "/");
      await expect(page).toHaveURL(admin ? /\/admin$/ : /\/login$/);
      await page.evaluate(() => document.fonts.ready);
      await fits();
      if ([390, 1440].includes(width))
        await page.screenshot({
          path: "test-results/" + (admin ? "admin" : "login") + width + ".png",
          fullPage: true,
        });
      const form = page.locator("form");
      await form.getByRole("button", { name: /^Masuk/ }).click();
      await expect(form.getByRole("alert")).toBeVisible();
      await page
        .locator("#identifier")
        .fill(admin ? "admin@example.test" : "001");
      await page.locator("#password").fill("uji");
      await page.getByLabel("Tampilkan kata sandi").click();
      await expect(page.locator("#password")).toHaveAttribute("type", "text");
      await page.getByLabel("Sembunyikan kata sandi").click();
      await form.getByRole("button", { name: /^Masuk/ }).click();
      await expect(form.getByRole("alert")).toContainText("belum tersedia");
      await expect(page.locator("#password")).toHaveValue("");
      await page.getByText(/Pratinjau dashboard/).click();
      const nav = page.getByRole("navigation");
      await expect(nav.getByRole("link")).toHaveCount(4);
      expect(await nav.evaluate((el) => getComputedStyle(el).position)).toBe(
        width < 768 ? "fixed" : "static",
      );
      await fits();
      if ([390, 1440].includes(width))
        await page.screenshot({
          path: "test-results/" + (admin ? "monitor" : "home") + width + ".png",
          fullPage: true,
        });
      if (!admin) {
        const chat = page.getByLabel("Chat admin");
        if (width < 768)
          expect(
            await chat.evaluate((el) => el.getBoundingClientRect().bottom),
          ).toBeLessThan(
            await nav.evaluate((el) => el.getBoundingClientRect().top),
          );
        await chat.click();
        await expect(page).toHaveURL(/\/chat$/);
      }
      for (const link of await nav.getByRole("link").all()) {
        await link.click();
        await expect(link).toHaveAttribute("aria-current", "page");
        await fits();
      }
      await page.getByText("Kembali ke login").click();
      await expect(form).toBeVisible();
      expect(await page.evaluate(() => window.localStorage.length)).toBe(0);
      expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
      expect(errors).toEqual([]);
    });
  }
}

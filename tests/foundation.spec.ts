import { test, expect } from "@playwright/test";
for (const width of [320, 390, 768, 1024, 1440]) {
  for (const admin of [false, true]) {
    test((admin ? "Pengelola " : "Pengguna ") + width, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (
          message.type() === "error" &&
          /hydrat|react error #418/i.test(message.text())
        ) {
          errors.push(message.text());
        }
      });
      const login = admin ? "/admin" : "/login";
      await page.setViewportSize({ width, height: width === 320 ? 640 : 900 });
      await page.goto(admin ? "/admin/dashboard" : "/dashboard");
      await expect(page).toHaveURL(new RegExp(login + "$"));
      await page.reload();
      await expect(page.locator("body")).not.toContainText(/admin|pratinjau/i);
      await expect(page.getByRole("link")).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const form = page.locator("form");
      await form.getByRole("button", { name: "Masuk" }).click();
      await expect(form.getByRole("alert")).toBeVisible();
      await page.locator("#identifier").fill("001");
      await page.locator("#password").fill("uji");
      await page.getByLabel("Tampilkan kata sandi").click();
      await expect(page.locator("#password")).toHaveAttribute("type", "text");
      await page.getByLabel("Sembunyikan kata sandi").click();
      await page.route("**/api/v1/auth/**", (route) =>
        route.fulfill({ status: 401 }),
      );
      await form.getByRole("button", { name: "Masuk" }).click();
      await expect(form.getByRole("alert")).toContainText("kata sandi salah");
      await expect(page.locator("#password")).toHaveValue("");
      expect(errors).toEqual([]);
      expect(
        await page.evaluate(() => localStorage.length + sessionStorage.length),
      ).toBe(0);
    });
  }
}

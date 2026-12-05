import { expect, test } from "@playwright/test";

test("redirects the root to a locale", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(en|zh-CN)$/);
});

test("home page shows the brand line and featured courses", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create more. Achieve more.");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: /AI Prompting in Practice/ })).toBeVisible();
});

test("switches the interface language without changing the page", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("combobox").selectOption("zh-CN");
  await expect(page).toHaveURL(/\/zh-CN$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("创造更多，成就更多");
});

import { expect, test } from "@playwright/test";

test("opens the root in Chinese, whatever the browser prefers", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/zh-CN$/);
  await context.close();
});

test("home page shows the brand line and featured courses", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create more. Achieve more.");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: /AI Prompting in Practice/ })).toBeVisible();
});

test("switches the interface language without changing the page", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("link", { name: "简体中文" }).click();
  await expect(page).toHaveURL(/\/zh-CN$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("创造更多，成就更多");
});

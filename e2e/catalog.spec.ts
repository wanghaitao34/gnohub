import { expect, test } from "@playwright/test";

// Relies on the sample seed (npm run db:seed).

test("catalog lists every sample course with prices", async ({ page }) => {
  await page.goto("/en/courses");
  await expect(page.getByText("9 courses")).toBeVisible();
  await expect(page.getByText("$49.00").first()).toBeVisible();
  await expect(page.getByText("Free").first()).toBeVisible();
});

test("search finds courses in any language", async ({ page }) => {
  await page.goto("/en/courses");
  await page.getByRole("searchbox").fill("提示词");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByText(/1 course for/)).toBeVisible();
  await expect(page.getByRole("link", { name: /AI Prompting in Practice/ })).toBeVisible();
});

test("category filter narrows the list", async ({ page }) => {
  await page.goto("/en/courses?category=programming");
  await expect(page.getByText("2 courses")).toBeVisible();
});

test("course page shows the outline with previews", async ({ page }) => {
  await page.goto("/zh-CN/courses/python-data-analysis");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Python 数据分析入门");
  await expect(page.getByText("第 1 章 · 准备工作")).toBeVisible();
  await expect(page.getByText("试看").first()).toBeVisible();
});

test("unknown course shows the not-found page and is not indexed", async ({ page }) => {
  // The page streams, so the status may already be 200 when the lookup fails;
  // Next.js then adds a noindex tag instead (see not-found docs).
  const res = await page.goto("/en/courses/does-not-exist");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  if (res?.status() !== 404) {
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  }
});

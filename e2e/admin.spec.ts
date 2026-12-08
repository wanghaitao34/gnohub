import { expect, test } from "@playwright/test";
import { mailpit, signIn, uniqueEmail } from "./helpers";

/**
 * Back office. CI sets ADMIN_EMAILS to admin-desktop@example.com and admin-mobile@example.com.
 * Skipped without the local auth server (MAILPIT_URL).
 */
test.skip(!mailpit, "MAILPIT_URL is not set");

test("the back office is hidden from visitors and other accounts", async ({ page }) => {
  await page.goto("/zh-CN/admin");
  await expect(page).toHaveURL(/\/zh-CN\/sign-in\?next=/);

  await signIn(page, uniqueEmail("not-admin", test.info().project.name), "zh-CN");
  await page.goto("/zh-CN/admin");
  await expect(page.getByRole("heading", { name: "页面不存在" })).toBeVisible();
  await expect(page.getByRole("link", { name: "管理后台" })).toHaveCount(0);
});

test("an admin creates a draft course, builds its outline and sets a price", async ({ page }) => {
  const project = test.info().project.name;
  const slug = `e2e-admin-${Date.now()}-${project}`;
  const title = `后台测试课 ${project} ${Date.now()}`;

  await signIn(page, `admin-${project}@example.com`, "zh-CN", "/zh-CN/sign-in?next=/admin");
  await expect(page.getByRole("heading", { name: "课程" })).toBeVisible();
  await page.getByRole("link", { name: "新建课程" }).click();

  await page.getByLabel("标题（简体中文）").fill(title);
  await page.getByLabel("网址").fill(slug);
  await page.getByLabel("讲师").fill("测试讲师");
  await page.getByRole("button", { name: "创建" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("草稿").first()).toBeVisible();

  // A draft is not on the site.
  const response = await page.request.get(`/zh-CN/courses/${slug}`);
  expect(await response.text()).not.toContain(title);

  // Outline: one chapter with one lesson.
  const addChapter = page.locator("div", { has: page.getByRole("heading", { name: "添加章节" }) }).last();
  await addChapter.getByLabel("章节标题（简体中文）").fill("第一章 入门");
  await addChapter.getByRole("button", { name: "添加" }).click();
  await expect(page.getByText("第 1 章")).toBeVisible();
  await page.getByText("添加课时").click();
  await page.getByLabel("课时标题（简体中文）").last().fill("后台测试课时");
  await page.getByRole("button", { name: "添加" }).first().click();
  await expect(page.getByText("后台测试课时", { exact: true })).toBeVisible();

  // Price and description save. The course stays a draft: other tests count the published catalog.
  await page.getByLabel("一句话简介").first().fill("后台创建的测试课程");
  await page.locator('input[name="price.INTL"]').fill("19.9");
  await page.getByRole("button", { name: "保存", exact: true }).first().click();
  await expect(page.getByText("已保存").first()).toBeVisible();
  await page.reload();
  await expect(page.locator('input[name="price.INTL"]')).toHaveValue("19.90");

  // A bad price is refused and the typed values stay in the form.
  await page.locator('input[name="price.INTL"]').fill("abc");
  await page.getByRole("button", { name: "保存", exact: true }).first().click();
  await expect(page.getByText("价格格式不对").first()).toBeVisible();
  await expect(page.locator('input[name="price.INTL"]')).toHaveValue("abc");

  // Users and orders are readable.
  await page.goto("/zh-CN/admin/users");
  await expect(page.getByRole("cell", { name: `admin-${project}@example.com` })).toBeVisible();
  await page.goto("/zh-CN/admin/orders");
  await expect(page.getByRole("heading", { name: "订单" })).toBeVisible();
});

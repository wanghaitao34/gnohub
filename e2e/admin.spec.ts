import { expect, test } from "@playwright/test";
import { mailpit, signIn, uniqueEmail } from "./helpers";

/**
 * Back office. CI sets ADMIN_EMAILS to admin-desktop@, admin-mobile@, admin-billing-desktop@ and
 * admin-billing-mobile@example.com: one address per test and project, as the auth server limits
 * how often one address can get a sign-in code.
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

test("an admin creates a draft course and builds its outline", async ({ page }) => {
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

  // The description saves. The course stays a draft: other tests count the published catalog.
  await page.getByLabel("一句话简介").first().fill("后台创建的测试课程");
  await page.getByRole("button", { name: "保存", exact: true }).first().click();
  await expect(page.getByText("已保存").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("一句话简介").first()).toHaveValue("后台创建的测试课程");

  // Users and subscriptions are readable.
  await page.goto("/zh-CN/admin/users");
  await expect(page.getByRole("cell", { name: `admin-${project}@example.com` })).toBeVisible();
  await page.goto("/zh-CN/admin/subscriptions");
  await expect(page.getByRole("heading", { name: "订阅", exact: true })).toBeVisible();
});

test("an admin sets membership prices and creates redeem codes", async ({ page }) => {
  const project = test.info().project.name;
  await signIn(page, `admin-billing-${project}@example.com`, "zh-CN", "/zh-CN/sign-in?next=/admin/billing");
  await expect(page.getByRole("heading", { name: "价格与优惠", level: 1 })).toBeVisible();
  // The default prices; without Stripe keys, coupons wait for Stripe.
  await expect(page.locator('input[name="price.INTL.month"]')).toHaveValue("19.90");
  await expect(page.locator('input[name="price.INTL.year"]')).toHaveValue("99.00");

  // A market of its own (each project uses its own, so parallel runs don't clash), then removed again.
  const market = project === "desktop" ? "HK" : "SG";
  const prices = page.locator("form", { has: page.locator('input[name="price.INTL.month"]') });
  await page.locator(`input[name="price.${market}.year"]`).fill("780");
  await prices.getByRole("button", { name: "保存" }).click();
  await expect(prices.getByText("已保存")).toBeVisible();
  await page.reload();
  await expect(page.locator(`input[name="price.${market}.year"]`)).toHaveValue("780.00");
  await page.locator(`input[name="price.${market}.year"]`).fill("");
  await prices.getByRole("button", { name: "保存" }).click();
  await expect(prices.getByText("已保存")).toBeVisible();

  // The default market can't be left without a price.
  await page.locator('input[name="price.INTL.month"]').fill("");
  await prices.getByRole("button", { name: "保存" }).click();
  await expect(page.getByText("默认市场的月付和年付价格都要填写。")).toBeVisible();

  // A chosen redeem code.
  const code = `E2E${Date.now()}${project === "desktop" ? "D" : "M"}`;
  const codes = page.locator("form", { has: page.locator('input[name="quantity"]') });
  await codes.locator('input[name="code"]').fill(code.toLowerCase());
  await codes.locator('input[name="months"]').fill("3");
  await codes.getByRole("button", { name: "生成兑换码" }).click();
  await expect(page.getByRole("cell", { name: code, exact: true })).toBeVisible();

  // A lifetime code: no months needed.
  const forever = `${code}L`;
  await codes.locator('input[name="code"]').fill(forever);
  await codes.locator('input[name="months"]').fill("");
  await codes.getByLabel(/永久会员/).check();
  await codes.getByRole("button", { name: "生成兑换码" }).click();
  await expect(page.getByRole("row", { name: new RegExp(forever) }).getByRole("cell", { name: "永久", exact: true })).toBeVisible();
});

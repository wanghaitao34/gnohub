import { expect, test } from "@playwright/test";
import { mailpit, signIn } from "./helpers";

/**
 * Sign-in, preferences and account deletion against a real auth server.
 * Needs a local GoTrue that sends mail to Mailpit (see CI); skipped without MAILPIT_URL.
 */
test.skip(!mailpit, "MAILPIT_URL is not set");

test("rejects a wrong code and an invalid email", async ({ page }) => {
  await page.goto("/en/sign-in");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Enter a valid email address.");

  const email = `wrong-${Date.now()}-${test.info().project.name}@example.com`;
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Code from the email").fill("000000");
  await page.getByRole("main").getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("That code is wrong or has expired");
});

test("account page asks visitors to sign in first", async ({ page }) => {
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Faccount|\/en\/sign-in\?next=\/account/);
});

test("sign up, set preferences, sign out, sign back in and delete the account", async ({ page }) => {
  const email = `learner-${Date.now()}-${test.info().project.name}@example.com`;

  await signIn(page, email, "zh-CN");
  // A new account starts in the language it signed up with.
  await expect(page).toHaveURL(/\/zh-CN\/account$/);
  await expect(page.getByText(`当前登录：${email}`)).toBeVisible();
  await expect(page.getByRole("link", { name: "账户" })).toBeVisible();

  // Language and market are independent: Chinese interface, Hong Kong pricing.
  await page.getByLabel("名字").fill("Ann");
  await page.getByLabel("购买地区").selectOption("HK");
  await page.getByRole("button", { name: "保存修改" }).click();
  await expect(page.getByRole("main").getByRole("status").getByText("已保存。")).toBeVisible();

  // Switching the interface language moves the account page to that language.
  await page.getByLabel("界面语言").selectOption("en");
  await page.getByRole("button", { name: "保存修改" }).click();
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByLabel("Market")).toHaveValue("HK");
  await expect(page.getByLabel("Name")).toHaveValue("Ann");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

  // Signing in again lands in the saved language, with preferences kept.
  await signIn(page, email, "zh-CN");
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(page.getByLabel("Market")).toHaveValue("HK");

  // The way out is a quiet link that has to be opened first.
  await expect(page.getByRole("button", { name: "Delete my account" })).toBeHidden();
  await page.getByText("Delete account", { exact: true }).click();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Tick the box to confirm.");
  await page.getByLabel("I understand that my account will be permanently deleted.").check();
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/sign-in/);
});

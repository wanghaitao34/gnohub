import { expect, type Page } from "@playwright/test";

export const mailpit = process.env.MAILPIT_URL;

async function latestCode(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string }[] };
    if (messages.length) {
      const msg = (await (await fetch(`${mailpit}/api/v1/message/${messages[0].ID}`)).json()) as { Text: string };
      const code = msg.Text.match(/code:?\s*(\d{6,10})/i)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No sign-in code arrived for ${email}`);
}

const copy = {
  en: { email: "Email", send: "Send code", sent: "We sent a code to", code: "Code from the email", submit: "Sign in" },
  "zh-CN": { email: "邮箱", send: "发送验证码", sent: "验证码已发送到", code: "邮件中的验证码", submit: "登录" },
};

/** Sign in (or sign up) with a one-time code read from Mailpit. Starts from `path` when given. */
export async function signIn(page: Page, email: string, locale: keyof typeof copy, path?: string) {
  const c = copy[locale];
  await page.goto(path ?? `/${locale}/sign-in`);
  await page.getByLabel(c.email).fill(email);
  await page.getByRole("button", { name: c.send }).click();
  await expect(page.getByText(`${c.sent} ${email}`)).toBeVisible();
  await page.getByLabel(c.code).fill(await latestCode(email));
  await page.getByRole("main").getByRole("button", { name: c.submit, exact: true }).click();
  // Signed in once the app has moved on from the sign-in page.
  await expect(page).not.toHaveURL(/\/sign-in/);
}

export const uniqueEmail = (prefix: string, project: string) => `${prefix}-${Date.now()}-${project}@example.com`;

import { expect, test } from "@playwright/test";
import postgres from "postgres";
import Stripe from "stripe";
import { mailpit, signIn, uniqueEmail } from "./helpers";

/**
 * Buying a course end to end: the app creates a Checkout Session (stripe-mock in
 * CI), the browser is sent to Stripe's hosted page (stubbed here), and Stripe's
 * signed webhook confirms the payment. Needs the services in compose.yaml.
 */
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const databaseUrl = process.env.DATABASE_URL;
test.skip(!mailpit || !webhookSecret || !databaseUrl, "Needs MAILPIT_URL, STRIPE_WEBHOOK_SECRET and DATABASE_URL");

const stripe = new Stripe("sk_test_signing_only");
const sql = postgres(databaseUrl ?? "", { max: 1 });
test.afterAll(() => sql.end());

/** Send a webhook the way Stripe does: raw JSON body with a Stripe-Signature header. */
async function sendWebhook(baseURL: string, event: object, secret = webhookSecret!) {
  const payload = JSON.stringify(event);
  return fetch(`${baseURL}/api/webhooks/stripe`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret }),
    },
    body: payload,
  });
}

const checkoutCompleted = (order: { id: string; amount_minor: number; currency: string }) => ({
  id: `evt_${order.id}`,
  object: "event",
  type: "checkout.session.completed",
  data: {
    object: {
      object: "checkout.session",
      metadata: { orderId: order.id },
      amount_total: order.amount_minor,
      currency: order.currency.toLowerCase(),
      payment_status: "paid",
    },
  },
});

test("buy a course: checkout, webhook confirmation, then owned", async ({ page, baseURL }) => {
  const email = uniqueEmail("buyer", test.info().project.name);
  // Stand-in for Stripe's hosted checkout page.
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Stripe Checkout (test)</h1>" }),
  );

  // Visitors are asked to sign in and come back to the course.
  await page.goto("/en/courses/ai-prompting-in-practice");
  await page.getByRole("button", { name: "Buy course" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/en\/sign-in\?next=/);
  await signIn(page, email, "en", page.url());
  await expect(page).toHaveURL(/\/en\/courses\/ai-prompting-in-practice$/);

  await page.getByRole("button", { name: "Buy course" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/^https:\/\/checkout\.stripe\.com\//);

  const [order] = await sql<{ id: string; amount_minor: number; currency: string; status: string }[]>`
    select o.id, o.amount_minor, o.currency, o.status from orders o join users u on u.id = o.user_id
    where u.email = ${email} order by o.created_at desc limit 1`;
  expect(order).toMatchObject({ amount_minor: 4900, currency: "USD", status: "pending" });

  // Back from Stripe before the webhook arrives: the page waits for confirmation.
  await page.goto(`/en/checkout?order=${order.id}`);
  await expect(page.getByRole("heading", { name: "Confirming your payment…" })).toBeVisible();

  // A forged event is rejected; the real one is applied once, a redelivery is a no-op.
  expect((await sendWebhook(baseURL!, checkoutCompleted(order), "whsec_wrong")).status).toBe(400);
  const first = await sendWebhook(baseURL!, checkoutCompleted(order));
  expect(await first.json()).toMatchObject({ result: "applied" });
  const again = await sendWebhook(baseURL!, checkoutCompleted(order));
  expect(await again.json()).toMatchObject({ result: "duplicate" });

  // The waiting page picks up the confirmation by itself.
  await expect(page.getByRole("heading", { name: "You’re enrolled" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Payment received: $49.00")).toBeVisible();
  await page.getByRole("link", { name: "Go to the course" }).click();
  await expect(page.getByText("You have this course").filter({ visible: true }).first()).toBeVisible();
});

test("join a free course without checkout", async ({ page }) => {
  await signIn(page, uniqueEmail("free", test.info().project.name), "en");
  await page.goto("/en/courses/personal-finance-101");
  await page.getByRole("button", { name: "Join for free" }).filter({ visible: true }).first().click();
  await expect(page.getByText("You have this course").filter({ visible: true }).first()).toBeVisible();
});

test("prices follow the account's market, not its language", async ({ page }) => {
  await signIn(page, uniqueEmail("market", test.info().project.name), "zh-CN");
  await page.getByLabel("购买地区").selectOption("HK");
  await page.getByRole("button", { name: "保存修改" }).click();
  await expect(page.getByRole("main").getByRole("status").getByText("已保存。")).toBeVisible();
  await page.goto("/zh-CN/courses/ai-prompting-in-practice");
  await expect(page.getByText("HK$").filter({ visible: true }).first()).toBeVisible();
});

test("other people's orders are not shown", async ({ page }) => {
  await signIn(page, uniqueEmail("snoop", test.info().project.name), "en");
  await page.goto("/en/checkout?order=00000000-0000-4000-8000-000000000000");
  await expect(page.getByText("We couldn’t find this order.")).toBeVisible();
});

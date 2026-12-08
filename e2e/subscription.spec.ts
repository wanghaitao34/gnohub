import { expect, test } from "@playwright/test";
import postgres from "postgres";
import Stripe from "stripe";
import { mailpit, signIn, uniqueEmail } from "./helpers";

/**
 * Membership end to end: the app creates a subscription Checkout Session
 * (stripe-mock in CI), the browser is sent to Stripe's hosted page (stubbed here),
 * and Stripe's signed webhook reports the subscription. Needs the services in compose.yaml.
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

const subscriptionEvent = (sub: { id: string; userId: string; priceId: string; status: string; created: number }) => ({
  id: `evt_${sub.id}_${sub.created}`,
  object: "event",
  type: "customer.subscription.updated",
  created: sub.created,
  data: {
    object: {
      id: sub.id,
      object: "subscription",
      customer: `cus_${sub.userId.slice(0, 8)}`,
      status: sub.status,
      cancel_at_period_end: false,
      cancel_at: null,
      metadata: { userId: sub.userId, priceId: sub.priceId },
      items: { object: "list", data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 3600 }] },
    },
  },
});

test("subscribe: course page, pricing, checkout, webhook, then every course opens", async ({ page, baseURL }) => {
  const email = uniqueEmail("member", test.info().project.name);
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Stripe Checkout (test)</h1>" }),
  );

  // A course leads to the membership page.
  await page.goto("/en/courses/ai-prompting-in-practice");
  await expect(page.getByText("Subscribe to watch every course").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("From $19.90/month").filter({ visible: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Subscribe" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/en\/pricing$/);
  await expect(page.getByText("$99.00")).toBeVisible();
  await expect(page.getByText("Save 58%")).toBeVisible();

  // Visitors sign in first and come back here.
  await page.getByRole("button", { name: "Subscribe yearly" }).click();
  await expect(page).toHaveURL(/\/en\/sign-in\?next=/);
  await signIn(page, email, "en", page.url());
  await expect(page).toHaveURL(/\/en\/pricing$/);
  await page.getByRole("button", { name: "Subscribe yearly" }).click();
  await expect(page).toHaveURL(/^https:\/\/checkout\.stripe\.com\//);

  // Back from Stripe before the webhook arrives: the page waits for it.
  await page.goto("/en/checkout");
  await expect(page.getByRole("heading", { name: "Confirming your payment…" })).toBeVisible();

  const [{ id: userId }] = await sql<{ id: string }[]>`select id from users where email = ${email}`;
  const [{ id: priceId }] = await sql<{ id: string }[]>`
    select pr.id from prices pr join products p on p.id = pr.product_id
    where p.type = 'subscription' and pr.market = 'INTL' and pr.interval = 'year' and pr.active`;
  const sub = { id: `sub_e2e_${userId.slice(0, 8)}`, userId, priceId, status: "active", created: Math.floor(Date.now() / 1000) };

  // A forged event is rejected; the real one is applied, a redelivery changes nothing, a late older one is ignored.
  expect((await sendWebhook(baseURL!, subscriptionEvent(sub), "whsec_wrong")).status).toBe(400);
  expect(await (await sendWebhook(baseURL!, subscriptionEvent(sub))).json()).toMatchObject({ result: "applied" });
  expect(await (await sendWebhook(baseURL!, subscriptionEvent(sub))).json()).toMatchObject({ result: "applied" });
  expect(await (await sendWebhook(baseURL!, subscriptionEvent({ ...sub, status: "incomplete", created: sub.created - 60 }))).json()).toMatchObject({
    result: "stale",
  });

  await expect(page.getByRole("heading", { name: "You're a member" })).toBeVisible({ timeout: 10_000 });
  await page.goto("/en/courses/ai-prompting-in-practice");
  await expect(page.getByText("You can watch every course").filter({ visible: true }).first()).toBeVisible();
  await page.goto("/en/account");
  await expect(page.getByText(/^Yearly, renews on /)).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage subscription and billing" })).toBeVisible();

  // Subscription ended at Stripe: the courses close again.
  await sendWebhook(baseURL!, subscriptionEvent({ ...sub, status: "canceled", created: sub.created + 60 }));
  await page.goto("/en/courses/ai-prompting-in-practice");
  await expect(page.getByText("Subscribe to watch every course").filter({ visible: true }).first()).toBeVisible();
});

test("a redeem code opens every course for its months", async ({ page }) => {
  const project = test.info().project.name;
  const code = `GIFT${Date.now()}${project === "desktop" ? "D" : "M"}`;
  await sql`insert into redeem_codes (code, months, max_redemptions) values (${code}, 3, 1)`;

  await signIn(page, uniqueEmail("gift", project), "zh-CN", "/zh-CN/sign-in?next=/pricing");
  await expect(page).toHaveURL(/\/zh-CN\/pricing$/);
  await page.getByLabel("兑换码").fill(`${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`);
  await page.getByRole("button", { name: "兑换", exact: true }).click();
  await expect(page.getByText(/兑换成功，已开通 3 个月会员/)).toBeVisible();
  await expect(page.getByText("你已经可以观看全部课程")).toBeVisible();

  await page.getByLabel("兑换码").fill(code);
  await page.getByRole("button", { name: "兑换", exact: true }).click();
  await expect(page.getByText("你已经用过这个兑换码了。")).toBeVisible();

  await page.goto("/zh-CN/account");
  await expect(page.getByText(/^兑换码开通的会员，有效期到/)).toBeVisible();
});

test("a lifetime redeem code opens every course for good, with no push to subscribe", async ({ page }) => {
  const project = test.info().project.name;
  const code = `LIFE${Date.now()}${project === "desktop" ? "D" : "M"}`;
  await sql`insert into redeem_codes (code, months, max_redemptions) values (${code}, null, 1)`;

  await signIn(page, uniqueEmail("life", project), "zh-CN", "/zh-CN/sign-in?next=/pricing");
  await expect(page).toHaveURL(/\/zh-CN\/pricing$/);
  await page.getByLabel("兑换码").fill(code);
  await page.getByRole("button", { name: "兑换", exact: true }).click();
  await expect(page.getByText("兑换成功，你已是永久会员，可以一直观看全部课程。")).toBeVisible();
  await expect(page.getByText("你已经可以观看全部课程")).toBeVisible();

  await page.goto("/zh-CN/account");
  await expect(page.getByText("兑换码开通的永久会员，可以一直观看全部课程。")).toBeVisible();
  await expect(page.getByRole("link", { name: "订阅会员" })).toHaveCount(0);
});

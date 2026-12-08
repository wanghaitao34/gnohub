import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { mailpit, signIn, uniqueEmail } from "./helpers";

/**
 * Learning progress: the player reports the position through Cloudflare Stream's
 * Player API (stubbed here), the outline ticks off finished lessons, and the course
 * and account pages lead back to where the learner left off.
 */
const databaseUrl = process.env.DATABASE_URL;
test.skip(!mailpit || !databaseUrl || !process.env.CLOUDFLARE_STREAM_KEY_PEM, "Needs MAILPIT_URL, DATABASE_URL and CLOUDFLARE_STREAM_*");

const sql = postgres(databaseUrl ?? "", { max: 1 });
test.afterAll(() => sql.end());

/** A stand-in for the Player API: tests move the playhead and fire events through window.__stream. */
const fakeSdk = `
window.Stream = function (frame) {
  var listeners = {};
  var player = {
    currentTime: 0,
    duration: 109,
    addEventListener: function (e, f) { (listeners[e] = listeners[e] || []).push(f); },
    removeEventListener: function (e, f) { listeners[e] = (listeners[e] || []).filter(function (x) { return x !== f; }); },
  };
  window.__stream = { player: player, emit: function (e) { (listeners[e] || []).forEach(function (f) { f(); }); } };
  return player;
};`;

async function play(page: Page, event: "pause" | "ended", currentTime: number) {
  await page.waitForFunction(() => "__stream" in window);
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/progress") && r.request().method() === "POST");
  await page.evaluate(
    ([e, t]) => {
      const s = (window as unknown as { __stream: { player: { currentTime: number }; emit: (e: string) => void } }).__stream;
      s.player.currentTime = t as number;
      s.emit("timeupdate");
      s.emit(e as string);
    },
    [event, currentTime] as const,
  );
  expect((await saved).status()).toBe(204);
}

test("saves where a member is, ticks off finished lessons and leads back to the next one", async ({ page }) => {
  const project = test.info().project.name;
  const email = uniqueEmail("progress", project);
  await page.route("https://*.cloudflarestream.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Stream player (test)</p>" }),
  );
  await page.route("https://embed.cloudflarestream.com/**", (route) => route.fulfill({ contentType: "text/javascript", body: fakeSdk }));

  const lessons = await sql<{ id: string }[]>`
    select l.id from lessons l
    join chapters ch on ch.id = l.chapter_id join courses c on c.id = ch.course_id
    where c.slug = 'ai-literacy' order by ch.position, l.position`;
  const [first, second] = lessons;
  const [video] = await sql<{ id: string }[]>`
    insert into video_assets (provider, provider_asset_id) values ('cloudflare-stream', ${`e2e-progress-${project}-${Date.now()}`})
    returning id`;
  await sql`update lessons set video_asset_id = ${video.id} where id in ${sql([first.id, second.id])}`;

  await signIn(page, email, "en");
  await sql`insert into access_passes (user_id, starts_at, ends_at)
    select id, now(), now() + interval '1 month' from users where email = ${email}`;

  // Pausing part way saves the position; the lesson starts there next time.
  await page.goto(`/en/courses/ai-literacy/lessons/${first.id}`);
  await play(page, "pause", 60);
  await page.reload();
  await expect(page.locator('iframe[src^="https://customer-"]')).toHaveAttribute("src", /[?&]startTime=60(&|$)/);

  // Reaching the end ticks the lesson off at once, and it stays ticked.
  const outline = page.getByRole("navigation", { name: "Course content" });
  const firstEntry = outline.locator(`a[href$="/lessons/${first.id}"]`);
  await expect(firstEntry).not.toContainText("Finished");
  await play(page, "ended", 109);
  await expect(firstEntry).toContainText("Finished");
  await page.reload();
  await expect(firstEntry).toContainText("Finished");
  await expect(outline.getByText(`1/${lessons.length} finished`)).toBeVisible();
  // A finished lesson starts from the beginning again.
  await expect(page.locator('iframe[src^="https://customer-"]')).not.toHaveAttribute("src", /startTime/);

  // The course page shows the progress and continues with the next lesson.
  await page.goto("/en/courses/ai-literacy");
  await expect(page.getByText(`1 of ${lessons.length} lessons finished`).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Continue learning" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(new RegExp(`/en/courses/ai-literacy/lessons/${second.id}$`));

  // So does the account page.
  await page.goto("/en/account");
  const mine = page.getByRole("listitem").filter({ hasText: `1 of ${lessons.length} lessons finished` });
  await expect(mine).toBeVisible();
  await expect(mine.getByRole("link", { name: "Continue" })).toHaveAttribute("href", new RegExp(`/lessons/${second.id}$`));
});

test("visitors' progress is not recorded", async ({ request }) => {
  const res = await request.post("/api/progress", {
    data: { courseId: "8f6c1a52-3e2b-4f7a-9c1d-0a1b2c3d4e5f", lessonId: "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d", positionSeconds: 1 },
  });
  expect(res.status()).toBe(401);
});

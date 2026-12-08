import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { mailpit, signIn, uniqueEmail } from "./helpers";

/**
 * Lesson playback: the server decides who may watch before it issues a signed
 * Cloudflare Stream player URL (the player itself is stubbed). Needs the services
 * in compose.yaml and CLOUDFLARE_STREAM_* test values (see .github/workflows/ci.yml).
 */
const databaseUrl = process.env.DATABASE_URL;
test.skip(!mailpit || !databaseUrl || !process.env.CLOUDFLARE_STREAM_KEY_PEM, "Needs MAILPIT_URL, DATABASE_URL and CLOUDFLARE_STREAM_*");

const sql = postgres(databaseUrl ?? "", { max: 1 });
test.afterAll(() => sql.end());

test("preview lessons play for everyone, other lessons only for students", async ({ page }) => {
  const project = test.info().project.name;
  const email = uniqueEmail("student", project);
  await page.route("https://*.cloudflarestream.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Stream player (test)</p>" }),
  );

  const lessons = await sql<{ id: string; course_id: string; is_preview: boolean }[]>`
    select l.id, c.id as course_id, l.is_preview from lessons l
    join chapters ch on ch.id = l.chapter_id join courses c on c.id = ch.course_id
    where c.slug = 'ai-literacy' order by ch.position, l.position`;
  const preview = lessons.find((l) => l.is_preview)!;
  const paid = lessons.find((l) => !l.is_preview)!;
  const [video] = await sql<{ id: string }[]>`
    insert into video_assets (provider, provider_asset_id) values ('cloudflare-stream', ${`e2e-${project}-${Date.now()}`})
    returning id`;
  await sql`update lessons set video_asset_id = ${video.id} where id in ${sql([preview.id, paid.id])}`;

  const player = page.locator('iframe[src^="https://customer-"]');

  await page.goto(`/en/courses/ai-literacy/lessons/${preview.id}`);
  await expect(player).toHaveAttribute("src", /cloudflarestream\.com\/[\w-]+\.[\w-]+\.[\w-]+\/iframe\?defaultTextTrack=zh$/);
  const outline = page.getByRole("navigation", { name: "Course content" });
  await expect(outline.getByText("Preview").first()).toBeVisible();

  await page.goto(`/en/courses/ai-literacy/lessons/${paid.id}`);
  await expect(page.getByText("Sign in to watch this lesson.")).toBeVisible();
  await expect(player).toHaveCount(0);

  await page.getByRole("main").getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/sign-in\?next=/);
  await signIn(page, email, "en", page.url());
  await expect(page).toHaveURL(new RegExp(`/en/courses/ai-literacy/lessons/${paid.id}$`));
  await expect(page.getByText("Get the course to watch every lesson.")).toBeVisible();
  await expect(player).toHaveCount(0);

  await sql`insert into enrollments (user_id, course_id, source)
    select id, ${paid.course_id}, 'free' from users where email = ${email}`;
  await page.reload();
  await expect(player).toBeVisible();
  // Students already have every lesson, so nothing is marked as a preview.
  await expect(outline.getByText("Preview")).toHaveCount(0);

  // Moving to another lesson unloads the hidden one's player, so its sound stops.
  await outline.locator("details").evaluateAll((all) => all.forEach((d) => ((d as HTMLDetailsElement).open = true)));
  await outline.locator(`a[href$="/lessons/${preview.id}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/lessons/${preview.id}$`));
  await expect(page.locator('iframe[src="about:blank"]')).toHaveCount(1);

  // The course page now leads straight to the first lesson.
  await page.goto("/en/courses/ai-literacy");
  await page.getByRole("link", { name: "Start learning" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(new RegExp(`/en/courses/ai-literacy/lessons/${lessons[0].id}$`));
});

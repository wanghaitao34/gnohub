import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { PreferencesForm } from "@/components/account/preferences-form";
import { ProgressBar } from "@/components/course/access-box";
import { buttonClasses } from "@/components/ui/button";
import { getRegionConfig } from "@/config/region";
import { ensureAccount, getAccount } from "@/core/account/account";
import { getBillingCustomerId, getMembership } from "@/core/billing/billing";
import { db } from "@/db/client";
import { Link, redirect } from "@/i18n/navigation";
import { signOutAction } from "@/server/account-actions";
import { isAllAccessUser } from "@/server/access";
import { billingPortalAction } from "@/server/billing-actions";
import { getCurrentUser } from "@/server/auth/session";
import { getCourse, listCourses } from "@/server/catalog";
import { pickResumeLesson } from "@/core/learning/progress";
import { viewerCourseProgress, viewerStartedCourses } from "@/server/progress";
import { SiteChrome } from "@/components/site-chrome";

const region = getRegionConfig();

export async function generateMetadata({ params }: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Account" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AccountPage({ params }: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Account");

  return (
    <SiteChrome>
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-8 sm:py-16">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
        <Suspense fallback={<p className="text-mute mt-4">{t("loading")}</p>}>
          <AccountContent locale={locale} />
        </Suspense>
      </section>
    </SiteChrome>
  );
}

async function AccountContent({ locale }: { locale: string }) {
  const user = await getCurrentUser();
  if (!user) return redirect({ href: "/sign-in?next=/account", locale });
  const account =
    (await getAccount(db, user.id)) ?? (await ensureAccount(db, user, { locale, market: region.defaultMarket }));
  const t = await getTranslations("Account");

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-mute">{t("signedInAs", { email: account.email ?? account.phone ?? "" })}</p>
        <form action={signOutAction}>
          <button type="submit" className={buttonClasses("secondary")}>
            {t("signOut")}
          </button>
        </form>
      </div>

      <div id="learning" className="border-line mt-10 scroll-mt-20 border-t pt-8">
        <h2 className="mb-4 text-xl font-semibold">{t("learning")}</h2>
        <MyLearning locale={locale} />
      </div>

      <div className="border-line mt-10 border-t pt-8">
        <h2 className="mb-4 text-xl font-semibold">{t("membership")}</h2>
        <MembershipStatus userId={user.id} allAccess={isAllAccessUser(user)} />
      </div>

      <div className="border-line mt-10 border-t pt-8">
        <h2 className="mb-6 text-xl font-semibold">{t("profile")}</h2>
        <PreferencesForm account={account} locales={region.locales} markets={region.markets.map((m) => m.id)} />
      </div>

      {/* Kept out of the way on purpose: a small grey link in the corner that opens the confirmation. */}
      <details className="group mt-24 text-right">
        <summary className="text-mute/70 hover:text-mute inline-block cursor-pointer list-none text-xs [&::-webkit-details-marker]:hidden">
          {t("danger")}
        </summary>
        <div className="border-line mt-4 rounded-xl border p-5 text-left">
          <p className="text-mute mb-4 text-sm">{t("dangerLead")}</p>
          <DeleteAccountForm />
        </div>
      </details>
    </>
  );
}

/** The person's membership and what they can do about it: subscribe, or manage it at Stripe. */
async function MembershipStatus({ userId, allAccess }: { userId: string; allAccess: boolean }) {
  const [t, format, membership, customerId] = await Promise.all([
    getTranslations("Account"),
    getFormatter(),
    getMembership(db, userId),
    getBillingCustomerId(db, userId, "stripe"),
  ]);
  const date = (d: Date) => format.dateTime(d, { dateStyle: "long" });

  let text: string;
  if (membership?.kind === "subscription") {
    const plan = t(membership.interval === "year" ? "planYearly" : "planMonthly");
    text = membership.cancelAtPeriodEnd
      ? t("subscriptionEnds", { plan, date: date(membership.endsAt) })
      : membership.status === "past_due"
        ? t("subscriptionPastDue", { plan })
        : t("subscriptionRenews", { plan, date: date(membership.endsAt) });
  } else if (membership?.kind === "pass") {
    text = membership.endsAt ? t("passUntil", { date: date(membership.endsAt) }) : t("passForever");
  } else {
    text = allAccess ? t("allAccess") : t("notMember");
  }

  return (
    <div className="grid gap-4">
      <p>{text}</p>
      <div className="flex flex-wrap gap-2">
        {/* A member forever is never sent to subscribe. */}
        {membership?.kind !== "subscription" && !(membership && membership.endsAt === null) ? (
          <Link href="/pricing" className={buttonClasses(membership || allAccess ? "secondary" : "primary")}>
            {t("subscribe")}
          </Link>
        ) : null}
        {customerId ? (
          <form action={billingPortalAction}>
            <button type="submit" className={buttonClasses("secondary")}>
              {t("manageBilling")}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

/** Courses the person has started, most recent first, each with a link to carry on. */
async function MyLearning({ locale }: { locale: string }) {
  const [t, started, catalog] = await Promise.all([getTranslations("Account"), viewerStartedCourses(), listCourses({ locale })]);
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const items = (
    await Promise.all(
      started.map(async (s) => {
        const summary = byId.get(s.courseId);
        if (!summary) return null;
        const [course, progress] = await Promise.all([getCourse(summary.slug, locale), viewerCourseProgress(s.courseId)]);
        if (!course) return null;
        const lessonIds = course.chapters.flatMap((ch) => ch.lessons.map((l) => l.id));
        const resumeId = pickResumeLesson(lessonIds, progress) ?? lessonIds[0];
        return { course, done: s.completedLessons, total: lessonIds.length, resumeId };
      }),
    )
  ).filter((i) => i !== null);

  if (!items.length) {
    return (
      <p className="text-mute">
        {t("learningEmpty")}{" "}
        <Link href="/courses" className="text-accent hover:underline">
          {t("browseCourses")}
        </Link>
      </p>
    );
  }

  return (
    <ul className="grid gap-3">
      {items.map(({ course, done, total, resumeId }) => (
        <li key={course.id} className="border-line flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border p-4">
          <div className="grid min-w-48 flex-1 gap-2">
            <Link href={`/courses/${course.slug}`} className="font-semibold hover:underline">
              {course.title}
            </Link>
            <ProgressBar done={done} total={total} />
            <p className="text-mute text-xs tabular-nums">{t("learningProgress", { done, total })}</p>
          </div>
          {resumeId ? (
            <Link href={`/courses/${course.slug}/lessons/${resumeId}`} className={buttonClasses(done >= total ? "secondary" : "primary")}>
              {done >= total ? t("rewatch") : t("continueLearning")}
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

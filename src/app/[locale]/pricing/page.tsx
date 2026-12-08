import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { RedeemForm } from "@/components/billing/redeem-form";
import { SubscribeButton } from "@/components/billing/subscribe-button";
import { SiteChrome } from "@/components/site-chrome";
import { buttonClasses } from "@/components/ui/button";
import type { PlanPrice } from "@/core/billing/billing";
import { formatMoney } from "@/core/money/format";
import { Link } from "@/i18n/navigation";
import { viewerHasAllCourses, viewerMembership } from "@/server/access";
import { getCurrentUser } from "@/server/auth/session";
import { getViewerPlans } from "@/server/billing";

export async function generateMetadata({ params }: PageProps<"/[locale]/pricing">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Pricing" });
  return { title: t("title"), description: t("lead") };
}

/** Membership: one subscription, every course. Also where redeem codes are entered. */
export default async function PricingPage({ params }: PageProps<"/[locale]/pricing">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Pricing");

  return (
    <SiteChrome>
      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">{t("title")}</h1>
          <p className="text-mute mt-4 text-lg">{t("lead")}</p>
        </div>
        <Suspense fallback={<div className="mt-10 h-72" />}>
          <Plans locale={locale} />
        </Suspense>
        <ul className="text-mute mt-8 grid gap-1.5 text-sm sm:grid-cols-2">
          <li>{t("perkAll")}</li>
          <li>{t("perkNew")}</li>
          <li>{t("perkDevices")}</li>
          <li>{t("perkCancel")}</li>
        </ul>

        <div className="border-line mt-16 max-w-md border-t pt-8">
          <h2 className="mb-1 text-lg font-semibold">{t("redeemTitle")}</h2>
          <p className="text-mute mb-4 text-sm">{t("redeemLead")}</p>
          <Suspense fallback={null}>
            <Redeem />
          </Suspense>
        </div>
      </section>
    </SiteChrome>
  );
}

async function Plans({ locale }: { locale: string }) {
  const [t, plans, member, membership] = await Promise.all([
    getTranslations("Pricing"),
    getViewerPlans(),
    viewerHasAllCourses(),
    viewerMembership(),
  ]);

  if (member) {
    return (
      <div className="border-line mt-10 rounded-2xl border p-6" role="status">
        <p className="text-lg font-semibold">{t("alreadyMember")}</p>
        <p className="text-mute mt-1 text-sm">{t("alreadyMemberLead")}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/courses" className={buttonClasses("primary")}>
            {t("browse")}
          </Link>
          {membership ? (
            <Link href="/account" className={buttonClasses("secondary")}>
              {t("manage")}
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  const { month, year } = plans;
  if (!month && !year) return <p className="text-mute mt-10">{t("unavailable")}</p>;
  const money = (p: PlanPrice, amount = p.amountMinor) => formatMoney(amount, p.currency, locale);
  const saving = month && year ? Math.floor((1 - year.amountMinor / (month.amountMinor * 12)) * 100) : 0;

  return (
    <div className="mt-10 grid gap-5 sm:grid-cols-2">
      {month ? (
        <div className="border-line flex flex-col rounded-2xl border p-6">
          <h2 className="font-semibold">{t("monthly")}</h2>
          <p className="mt-3">
            <span className="text-highlight text-4xl font-bold tabular-nums">{money(month)}</span>
            <span className="text-mute ml-1">{t("perMonth")}</span>
          </p>
          <p className="text-mute mt-2 text-sm">{t("monthlyNote")}</p>
          <div className="mt-auto pt-6">
            <SubscribeButton interval="month" primary={!year} />
          </div>
        </div>
      ) : null}
      {year ? (
        <div className="border-accent relative flex flex-col rounded-2xl border-2 p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            {t("yearly")}
            {saving > 0 ? <span className="bg-accent rounded-md px-2 py-0.5 text-xs font-semibold text-white">{t("save", { percent: saving })}</span> : null}
          </h2>
          <p className="mt-3">
            <span className="text-highlight text-4xl font-bold tabular-nums">{money(year)}</span>
            <span className="text-mute ml-1">{t("perYear")}</span>
          </p>
          <p className="text-mute mt-2 text-sm">{t("yearlyNote", { monthly: money(year, Math.round(year.amountMinor / 12)) })}</p>
          <div className="mt-auto pt-6">
            <SubscribeButton interval="year" primary />
          </div>
        </div>
      ) : null}
      <p className="text-mute text-sm sm:col-span-2">{t("couponHint")}</p>
    </div>
  );
}

async function Redeem() {
  const [t, user] = await Promise.all([getTranslations("Pricing"), getCurrentUser()]);
  if (!user) {
    return (
      <Link href={`/sign-in?next=${encodeURIComponent("/pricing")}`} className={buttonClasses("secondary")}>
        {t("signInToRedeem")}
      </Link>
    );
  }
  return <RedeemForm />;
}

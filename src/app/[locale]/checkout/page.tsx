import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { RefreshWhilePending } from "@/components/checkout/refresh-while-pending";
import { SiteChrome } from "@/components/site-chrome";
import { buttonClasses } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import { viewerMembership } from "@/server/access";
import { getCurrentUser } from "@/server/auth/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/checkout">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Checkout" });
  return { title: t("title"), robots: { index: false } };
}

/** Where Stripe sends the subscriber back. Waits until the signed webhook has recorded the subscription. */
export default async function CheckoutResultPage({ params }: PageProps<"/[locale]/checkout">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <SiteChrome>
      <section className="mx-auto max-w-xl px-4 py-16 sm:py-24">
        <Suspense>
          <Status locale={locale} />
        </Suspense>
      </section>
    </SiteChrome>
  );
}

async function Status({ locale }: { locale: string }) {
  const user = await getCurrentUser();
  if (!user) return redirect({ href: `/sign-in?next=${encodeURIComponent("/checkout")}`, locale });
  const [t, format, membership] = await Promise.all([getTranslations("Checkout"), getFormatter(), viewerMembership()]);

  if (membership?.kind !== "subscription") {
    return (
      <div role="status">
        <h1 className="text-3xl font-bold tracking-tight">{t("pendingTitle")}</h1>
        <p className="text-mute mt-4">{t("pending")}</p>
        <RefreshWhilePending />
      </div>
    );
  }
  return (
    <div role="status">
      <h1 className="text-3xl font-bold tracking-tight">{t("activeTitle")}</h1>
      <p className="text-mute mt-4">{t("active", { date: format.dateTime(membership.endsAt, { dateStyle: "long" }) })}</p>
      <Link href="/courses" className={buttonClasses("primary", "mt-8")}>
        {t("browse")}
      </Link>
    </div>
  );
}

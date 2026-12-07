import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { RefreshWhilePending } from "@/components/checkout/refresh-while-pending";
import { buttonClasses } from "@/components/ui/button";
import { getOrderForUser } from "@/core/commerce/commerce";
import { formatMoney } from "@/core/money/format";
import { db } from "@/db/client";
import { Link, redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { SiteChrome } from "@/components/site-chrome";

export async function generateMetadata({ params }: PageProps<"/[locale]/checkout">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Checkout" });
  return { title: t("title"), robots: { index: false } };
}

/** Where Stripe sends the buyer back (/checkout?order=…). Shows the order's state as the webhook settles it. */
export default async function CheckoutResultPage({ params, searchParams }: PageProps<"/[locale]/checkout">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <SiteChrome>
      <section className="mx-auto max-w-xl px-4 py-16 sm:py-24">
        <Suspense>
          <OrderStatus locale={locale} searchParams={searchParams} />
        </Suspense>
      </section>
    </SiteChrome>
  );
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function OrderStatus({
  locale,
  searchParams,
}: {
  locale: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { order: param } = await searchParams;
  const orderId = typeof param === "string" ? param : "";
  const user = await getCurrentUser();
  if (!user) return redirect({ href: `/sign-in?next=${encodeURIComponent(`/checkout?order=${orderId}`)}`, locale });
  const t = await getTranslations("Checkout");
  const order = uuid.test(orderId) ? await getOrderForUser(db, orderId, user.id) : null;
  if (!order) return <p className="text-mute">{t("notFound")}</p>;

  const amount = formatMoney(order.amountMinor, order.currency, locale);
  const copy = {
    pending: [t("pendingTitle"), t("pending")],
    paid: [t("paidTitle"), t("paid", { amount })],
    failed: [t("failedTitle"), t("failed")],
    refunded: [t("refundedTitle"), t("refunded")],
  }[order.status];

  return (
    <div role="status">
      <h1 className="text-3xl font-bold tracking-tight">{copy[0]}</h1>
      <p className="text-mute mt-4">{copy[1]}</p>
      <Link href={`/courses/${order.courseSlug}`} className={buttonClasses(order.status === "paid" ? "primary" : "secondary", "mt-8")}>
        {t("toCourse")}
      </Link>
      {order.status === "pending" ? <RefreshWhilePending /> : null}
    </div>
  );
}

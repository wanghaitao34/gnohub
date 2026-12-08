import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AdminLoading, AdminShell, StatusBadge, tableClass } from "@/components/admin/admin-shell";
import { LocalTime } from "@/components/admin/local-time";
import { listSubscriptions, PAGE_SIZE } from "@/core/admin/people";
import { formatMoney } from "@/core/money/format";
import { db } from "@/db/client";
import { requireAdmin } from "@/server/admin";

export default function AdminSubscriptionsPage(props: PageProps<"/[locale]/admin/subscriptions">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

const knownStatuses = new Set(["active", "trialing", "past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]);

async function Content({ params }: PageProps<"/[locale]/admin/subscriptions">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const [t, subs] = await Promise.all([getTranslations("Admin"), listSubscriptions(db)]);

  return (
    <AdminShell section="subscriptions">
      <h1 className="mb-2 text-2xl font-bold tracking-tight">{t("subscriptions.title")}</h1>
      <p className="text-mute mb-6 text-sm">{t("subscriptions.lead")}</p>
      {subs.length === 0 ? (
        <p className="text-mute">{t("subscriptions.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr>
                <th>{t("subscriptions.columns.created")}</th>
                <th>{t("subscriptions.columns.subscriber")}</th>
                <th>{t("subscriptions.columns.plan")}</th>
                <th>{t("subscriptions.columns.status")}</th>
                <th>{t("subscriptions.columns.periodEnd")}</th>
                <th>{t("subscriptions.columns.stripe")}</th>
              </tr>
            </thead>
            <tbody>
              {subs.map((sub) => (
                <tr key={sub.id}>
                  <td className="text-mute whitespace-nowrap">
                    <LocalTime value={sub.createdAt} />
                  </td>
                  <td>{sub.subscriber ?? <span className="text-mute">{t("subscriptions.deleted")}</span>}</td>
                  <td className="whitespace-nowrap">
                    {formatMoney(sub.amountMinor, sub.currency, locale)} / {t(sub.interval === "year" ? "billing.year" : "billing.month")}
                  </td>
                  <td>
                    <StatusBadge
                      status={sub.status}
                      label={knownStatuses.has(sub.status) ? t(`subscriptionStatus.${sub.status}` as "subscriptionStatus.active") : sub.status}
                    />
                    {sub.cancelAtPeriodEnd && sub.status !== "canceled" ? <span className="text-mute ml-2 text-xs">{t("subscriptions.cancelling")}</span> : null}
                  </td>
                  <td className="text-mute whitespace-nowrap">
                    <LocalTime value={sub.currentPeriodEnd} dateOnly />
                  </td>
                  <td className="text-mute max-w-48 truncate font-mono text-xs" title={sub.providerSubscriptionId}>
                    {sub.providerSubscriptionId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {subs.length === PAGE_SIZE ? <p className="text-mute mt-3 text-xs">{t("subscriptions.limit", { count: PAGE_SIZE })}</p> : null}
        </div>
      )}
    </AdminShell>
  );
}

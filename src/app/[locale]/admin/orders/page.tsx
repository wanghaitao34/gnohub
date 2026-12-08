import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AdminLoading, AdminShell, StatusBadge, tableClass } from "@/components/admin/admin-shell";
import { LocalTime } from "@/components/admin/local-time";
import { getRegionConfig } from "@/config/region";
import { listOrders, type OrderStatus, PAGE_SIZE } from "@/core/admin/people";
import { formatMoney } from "@/core/money/format";
import * as s from "@/db/schema";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin";

const region = getRegionConfig();

export default function AdminOrdersPage(props: PageProps<"/[locale]/admin/orders">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[locale]/admin/orders">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const wanted = (await searchParams).status;
  const status = s.orderStatus.enumValues.find((v) => v === wanted) as OrderStatus | undefined;
  const [t, orders] = await Promise.all([
    getTranslations("Admin"),
    listOrders(db, { status, locale, fallbacks: [region.defaultLocale, "en"] }),
  ]);
  const filters = [undefined, ...s.orderStatus.enumValues];

  return (
    <AdminShell section="orders">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{t("orders.title")}</h1>
        <nav className="flex flex-wrap gap-1 text-sm">
          {filters.map((f) => (
            <Link
              key={f ?? "all"}
              href={f ? `/admin/orders?status=${f}` : "/admin/orders"}
              aria-current={f === status ? "page" : undefined}
              className="aria-[current=page]:bg-soft rounded-lg px-3 py-1.5 hover:bg-soft dark:hover:bg-white/5 dark:aria-[current=page]:bg-white/10"
            >
              {t(`orderStatus.${f ?? "all"}`)}
            </Link>
          ))}
        </nav>
      </div>
      {orders.length === 0 ? (
        <p className="text-mute">{t("orders.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr>
                <th>{t("orders.columns.created")}</th>
                <th>{t("orders.columns.buyer")}</th>
                <th>{t("orders.columns.course")}</th>
                <th>{t("orders.columns.amount")}</th>
                <th>{t("orders.columns.status")}</th>
                <th>{t("orders.columns.payment")}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="text-mute whitespace-nowrap">
                    <LocalTime value={o.createdAt} />
                  </td>
                  <td>{o.buyer ?? <span className="text-mute">{t("orders.deleted")}</span>}</td>
                  <td>{o.courses.join("、")}</td>
                  <td className="whitespace-nowrap">
                    {formatMoney(o.amountMinor, o.currency, locale)} <span className="text-mute text-xs">{o.market}</span>
                  </td>
                  <td>
                    <StatusBadge status={o.status} label={t(`orderStatus.${o.status}`)} />
                  </td>
                  <td className="text-mute max-w-48 truncate font-mono text-xs" title={o.providerPaymentId ?? undefined}>
                    {o.providerPaymentId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {orders.length === PAGE_SIZE ? <p className="text-mute mt-3 text-xs">{t("orders.limit", { count: PAGE_SIZE })}</p> : null}
        </div>
      )}
    </AdminShell>
  );
}

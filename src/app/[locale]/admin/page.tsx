import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AdminLoading, AdminShell, StatusBadge, tableClass } from "@/components/admin/admin-shell";
import { LocalTime } from "@/components/admin/local-time";
import { buttonClasses } from "@/components/ui/button";
import { getRegionConfig } from "@/config/region";
import { listCourses } from "@/core/admin/catalog";
import { formatMoney } from "@/core/money/format";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin";

const region = getRegionConfig();

export default function AdminCoursesPage(props: PageProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const [t, courses] = await Promise.all([
    getTranslations("Admin"),
    listCourses(db, locale, region.defaultMarket, [region.defaultLocale, "en"]),
  ]);

  return (
    <AdminShell section="courses">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{t("courses.title")}</h1>
        <Link href="/admin/courses/new" className={buttonClasses("primary")}>
          {t("courses.new")}
        </Link>
      </div>
      {courses.length === 0 ? (
        <p className="text-mute">{t("courses.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr>
                <th>{t("courses.columns.title")}</th>
                <th>{t("courses.columns.status")}</th>
                <th>{t("courses.columns.lessons")}</th>
                <th>{t("courses.columns.price", { market: region.defaultMarket })}</th>
                <th>{t("courses.columns.updated")}</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/admin/courses/${c.id}`} className="font-medium hover:underline">
                      {c.title}
                    </Link>
                    <div className="text-mute text-xs">{c.slug}</div>
                  </td>
                  <td>
                    <StatusBadge status={c.status} label={t(`status.${c.status}`)} />
                  </td>
                  <td>{c.lessonCount}</td>
                  <td className="whitespace-nowrap">
                    {c.price ? formatMoney(c.price.amountMinor, c.price.currency, locale) : <span className="text-mute">{t("courses.notForSale")}</span>}
                  </td>
                  <td className="text-mute whitespace-nowrap">
                    <LocalTime value={c.updatedAt} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}

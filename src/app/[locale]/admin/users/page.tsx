import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { fieldClass } from "@/components/admin/styles";
import { AdminLoading, AdminShell, tableClass } from "@/components/admin/admin-shell";
import { LocalTime } from "@/components/admin/local-time";
import { buttonClasses } from "@/components/ui/button";
import { listUsers, PAGE_SIZE } from "@/core/admin/people";
import { db } from "@/db/client";
import { requireAdmin } from "@/server/admin";

const none = "\u2014";

export default function AdminUsersPage(props: PageProps<"/[locale]/admin/users">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: PageProps<"/[locale]/admin/users">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const q = (await searchParams).q;
  const search = typeof q === "string" ? q.slice(0, 100) : "";
  const [t, users] = await Promise.all([getTranslations("Admin"), listUsers(db, search)]);

  return (
    <AdminShell section="users">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{t("users.title")}</h1>
        <form className="flex gap-2" role="search">
          <input type="search" name="q" defaultValue={search} aria-label={t("users.search")} placeholder={t("users.search")} className={`${fieldClass} w-64`} />
          <button type="submit" className={buttonClasses("secondary", "min-h-9")}>
            {t("users.searchButton")}
          </button>
        </form>
      </div>
      {users.length === 0 ? (
        <p className="text-mute">{t("users.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr>
                <th>{t("users.columns.email")}</th>
                <th>{t("users.columns.name")}</th>
                <th>{t("users.columns.market")}</th>
                <th>{t("users.columns.member")}</th>
                <th>{t("users.columns.joined")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="font-medium">{u.email ?? u.phone}</td>
                  <td>{u.displayName}</td>
                  <td>{u.market}</td>
                  <td className="whitespace-nowrap">
                    {u.memberForever ? (
                      t("users.memberForever")
                    ) : u.memberUntil ? (
                      <>
                        {t("users.memberUntil")} <LocalTime value={u.memberUntil} dateOnly />
                      </>
                    ) : (
                      <span className="text-mute">{none}</span>
                    )}
                  </td>
                  <td className="text-mute whitespace-nowrap">
                    <LocalTime value={u.createdAt} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === PAGE_SIZE ? <p className="text-mute mt-3 text-xs">{t("users.limit", { count: PAGE_SIZE })}</p> : null}
        </div>
      )}
    </AdminShell>
  );
}

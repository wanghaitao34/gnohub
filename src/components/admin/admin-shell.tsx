import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export type AdminSection = "courses" | "users" | "orders";

/** Header and frame of every back-office page. Kept plain: it is a tool, not a showcase. */
export async function AdminShell({ section, children }: { section: AdminSection; children: React.ReactNode }) {
  const t = await getTranslations("Admin");
  const item = (key: AdminSection, href: string) => (
    <Link
      href={href}
      aria-current={section === key ? "page" : undefined}
      className="aria-[current=page]:bg-soft rounded-lg px-3 py-2 hover:bg-soft dark:hover:bg-white/5 dark:aria-[current=page]:bg-white/10"
    >
      {t(`nav.${key}`)}
    </Link>
  );
  return (
    <>
      <header className="border-line border-b">
        <div className="flex h-14 items-center gap-2 px-4 sm:px-6">
          <Link href="/admin" className="flex items-center gap-3">
            <Image src="/brand/logo.svg" alt="GnoHub" width={110} height={24} className="h-5 w-auto dark:invert" />
            <span className="text-mute text-sm">{t("title")}</span>
          </Link>
          <nav className="ml-auto flex items-center gap-1 text-sm font-medium whitespace-nowrap">
            {item("courses", "/admin")}
            {item("users", "/admin/users")}
            {item("orders", "/admin/orders")}
            <Link href="/" className="text-mute rounded-lg px-3 py-2 hover:underline">
              {t("nav.site")}
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}

export function AdminLoading() {
  return <div className="flex-1" />;
}

export const tableClass = "w-full text-left text-sm [&_td]:border-line [&_td]:border-t [&_td]:px-3 [&_td]:py-2.5 [&_th]:text-mute [&_th]:px-3 [&_th]:py-2 [&_th]:font-medium";

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const tone =
    status === "published" || status === "paid"
      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
      : status === "failed" || status === "refunded"
        ? "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300"
        : "bg-soft text-mute dark:bg-white/10";
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone}`}>{label}</span>;
}

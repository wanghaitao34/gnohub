import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { isAdminUser } from "@/server/admin";
import { getCurrentUser } from "@/server/auth/session";

const linkClass = {
  light: "hover:bg-soft rounded-lg px-3 py-2 dark:hover:bg-white/5",
  dark: "rounded-lg px-3 py-2 text-white/80 hover:bg-white/10 hover:text-white",
};

/** Sign-in or account link. Reads the session, so render it inside <Suspense>. */
export async function UserNav({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [t, user] = await Promise.all([getTranslations("Header"), getCurrentUser()]);
  return user ? (
    <>
      {isAdminUser(user) ? (
        <Link href="/admin" className={linkClass[tone]}>
          {t("admin")}
        </Link>
      ) : null}
      <Link href="/account" className={linkClass[tone]}>
        {t("account")}
      </Link>
    </>
  ) : (
    <Link href="/sign-in" className={linkClass[tone]}>
      {t("signIn")}
    </Link>
  );
}

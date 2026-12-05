import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/session";

const linkClass = "hover:bg-soft rounded-lg px-3 py-2 dark:hover:bg-white/5";

/** Sign-in or account link. Reads the session, so render it inside <Suspense>. */
export async function UserNav() {
  const [t, user] = await Promise.all([getTranslations("Header"), getCurrentUser()]);
  return user ? (
    <Link href="/account" className={linkClass}>
      {t("account")}
    </Link>
  ) : (
    <Link href="/sign-in" className={linkClass}>
      {t("signIn")}
    </Link>
  );
}

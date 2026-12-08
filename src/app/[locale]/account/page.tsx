import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { PreferencesForm } from "@/components/account/preferences-form";
import { buttonClasses } from "@/components/ui/button";
import { getRegionConfig } from "@/config/region";
import { ensureAccount, getAccount } from "@/core/account/account";
import { db } from "@/db/client";
import { redirect } from "@/i18n/navigation";
import { signOutAction } from "@/server/account-actions";
import { getCurrentUser } from "@/server/auth/session";
import { SiteChrome } from "@/components/site-chrome";

const region = getRegionConfig();

export async function generateMetadata({ params }: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Account" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AccountPage({ params }: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Account");

  return (
    <SiteChrome>
      <section className="mx-auto max-w-2xl px-4 py-12 sm:px-8 sm:py-16">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
        <Suspense fallback={<p className="text-mute mt-4">{t("loading")}</p>}>
          <AccountContent locale={locale} />
        </Suspense>
      </section>
    </SiteChrome>
  );
}

async function AccountContent({ locale }: { locale: string }) {
  const user = await getCurrentUser();
  if (!user) return redirect({ href: "/sign-in?next=/account", locale });
  const account =
    (await getAccount(db, user.id)) ?? (await ensureAccount(db, user, { locale, market: region.defaultMarket }));
  const t = await getTranslations("Account");

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-mute">{t("signedInAs", { email: account.email ?? account.phone ?? "" })}</p>
        <form action={signOutAction}>
          <button type="submit" className={buttonClasses("secondary")}>
            {t("signOut")}
          </button>
        </form>
      </div>

      <div className="border-line mt-10 border-t pt-8">
        <h2 className="mb-6 text-xl font-semibold">{t("profile")}</h2>
        <PreferencesForm account={account} locales={region.locales} markets={region.markets.map((m) => m.id)} />
      </div>

      {/* Kept out of the way on purpose: a small grey link in the corner that opens the confirmation. */}
      <details className="group mt-24 text-right">
        <summary className="text-mute/70 hover:text-mute inline-block cursor-pointer list-none text-xs [&::-webkit-details-marker]:hidden">
          {t("danger")}
        </summary>
        <div className="border-line mt-4 rounded-xl border p-5 text-left">
          <p className="text-mute mb-4 text-sm">{t("dangerLead")}</p>
          <DeleteAccountForm />
        </div>
      </details>
    </>
  );
}

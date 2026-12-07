import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/sign-in-form";
import { safeNextPath } from "@/core/auth/input";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { SiteChrome } from "@/components/site-chrome";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-in">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "SignIn" });
  return { title: t("title"), robots: { index: false } };
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[locale]/sign-in">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("SignIn");

  return (
    <SiteChrome>
      <section className="mx-auto max-w-md px-4 py-16 sm:py-24">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-mute mt-3 mb-8">{t("lead")}</p>
        <Suspense>
          <Form locale={locale} searchParams={searchParams} />
        </Suspense>
      </section>
    </SiteChrome>
  );
}

async function Form({
  locale,
  searchParams,
}: {
  locale: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = safeNextPath((await searchParams).next);
  if (await getCurrentUser()) redirect({ href: next, locale });
  return <SignInForm next={next} />;
}

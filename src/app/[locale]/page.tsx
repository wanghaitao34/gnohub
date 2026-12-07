import { getTranslations, setRequestLocale } from "next-intl/server";
import { CourseGrid } from "@/components/course/course-card";
import { buttonClasses } from "@/components/ui/button";
import { courseCategories } from "@/core/catalog/types";
import { Link } from "@/i18n/navigation";
import { listCourses } from "@/server/catalog";
import { SiteChrome } from "@/components/site-chrome";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tc, featured] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Category"),
    listCourses({ locale, featuredOnly: true, limit: 3 }),
  ]);

  return (
    <SiteChrome>
      <>
        <section className="bg-ink text-white">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-28">
            <h1 className="max-w-3xl text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-6xl">
              {t("headline")}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/75">{t("lead")}</p>
            <Link href="/courses" className={buttonClasses("primary", "mt-8")}>
              {t("browse")}
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-8">
          <h2 className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">{t("featured")}</h2>
          <CourseGrid courses={featured} />
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-8">
          <h2 className="mb-6 text-2xl font-bold tracking-tight sm:text-3xl">{t("categories")}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {courseCategories.map((c) => (
              <li key={c}>
                <Link
                  href={{ pathname: "/courses", query: { category: c } }}
                  className="border-line hover:bg-soft flex min-h-16 items-center rounded-2xl border px-5 font-semibold dark:hover:bg-white/5"
                >
                  {tc(c)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </>
    </SiteChrome>
  );
}

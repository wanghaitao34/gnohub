import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { CourseGrid } from "@/components/course/course-card";
import { buttonClasses } from "@/components/ui/button";
import { courseCategories, type CourseCategory } from "@/core/catalog/types";
import { Link } from "@/i18n/navigation";
import { listCourses } from "@/server/catalog";
import { SiteChrome } from "@/components/site-chrome";

type Filters = { q?: string; category?: CourseCategory };

function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : undefined;
  const category = courseCategories.find((c) => c === sp.category);
  return { q: q || undefined, category };
}

export async function generateMetadata({ params }: PageProps<"/[locale]/courses">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Catalog" });
  return { title: t("title") };
}

export default async function CoursesPage({ params, searchParams }: PageProps<"/[locale]/courses">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Catalog");

  return (
    <SiteChrome>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
        <h1 className="mb-6 text-3xl font-bold tracking-tight sm:text-4xl">{t("title")}</h1>
        <Suspense fallback={<p className="text-mute">{t("loading")}</p>}>
          <Results locale={locale} searchParams={searchParams} />
        </Suspense>
      </section>
    </SiteChrome>
  );
}

async function Results({
  locale,
  searchParams,
}: {
  locale: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseFilters(await searchParams);
  const [t, tc, courses] = await Promise.all([
    getTranslations("Catalog"),
    getTranslations("Category"),
    listCourses({ locale, search: filters.q, category: filters.category }),
  ]);
  const chip = (active: boolean) =>
    `inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium ${
      active ? "border-ink bg-ink text-white dark:border-white dark:bg-white dark:text-ink" : "border-line hover:bg-soft dark:hover:bg-white/5"
    }`;

  return (
    <>
      <form role="search" className="mb-5 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">
          {t("searchLabel")}
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder={t("searchPlaceholder")}
          className="border-line min-h-11 flex-1 rounded-xl border bg-transparent px-4 text-base"
        />
        {filters.category ? <input type="hidden" name="category" value={filters.category} /> : null}
        <button type="submit" className={buttonClasses("primary")}>
          {t("searchButton")}
        </button>
      </form>

      <nav className="mb-8 flex flex-wrap gap-2">
        <Link href={{ pathname: "/courses", query: filters.q ? { q: filters.q } : {} }} className={chip(!filters.category)}>
          {tc("all")}
        </Link>
        {courseCategories.map((c) => (
          <Link
            key={c}
            href={{ pathname: "/courses", query: { ...(filters.q ? { q: filters.q } : {}), category: c } }}
            className={chip(filters.category === c)}
            aria-current={filters.category === c ? "page" : undefined}
          >
            {tc(c)}
          </Link>
        ))}
      </nav>

      <p className="text-mute mb-4 text-sm" aria-live="polite">
        {filters.q ? t("resultsWithQuery", { query: filters.q, count: courses.length }) : t("results", { count: courses.length })}
      </p>

      {courses.length ? (
        <CourseGrid courses={courses} />
      ) : (
        <div className="border-line text-mute rounded-2xl border border-dashed p-10 text-center">
          <p>{t("empty")}</p>
          <Link href="/courses" className={buttonClasses("secondary", "mt-4")}>
            {t("clear")}
          </Link>
        </div>
      )}
    </>
  );
}

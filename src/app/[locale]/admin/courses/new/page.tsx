import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { ActionForm, Field } from "@/components/admin/action-form";
import { fieldClass } from "@/components/admin/styles";
import { AdminLoading, AdminShell } from "@/components/admin/admin-shell";
import { getRegionConfig } from "@/config/region";
import * as s from "@/db/schema";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/server/admin";
import { createCourseAction } from "@/server/admin-actions";

const region = getRegionConfig();

export default function NewCoursePage(props: PageProps<"/[locale]/admin/courses/new">) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ params }: PageProps<"/[locale]/admin/courses/new">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin();
  const [t, tc, tl, tn] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Category"),
    getTranslations("Level"),
    getTranslations("LocaleSwitcher"),
  ]);
  const defaultLanguage = tn(`names.${region.defaultLocale}`);

  return (
    <AdminShell section="courses">
      <p className="text-mute mb-2 text-sm">
        <Link href="/admin" className="hover:underline">
          {t("course.back")}
        </Link>
      </p>
      <h1 className="text-2xl font-bold tracking-tight">{t("newCourse.title")}</h1>
      <p className="text-mute mt-2 mb-8 max-w-xl text-sm">{t("newCourse.lead")}</p>
      <ActionForm action={createCourseAction} className="max-w-xl space-y-5" submitLabel={t("form.create")} errorValues={{ locale: defaultLanguage }}>
        <Field label={t("course.titleIn", { locale: defaultLanguage })}>
          <input name="title" required className={fieldClass} />
        </Field>
        <Field label={t("course.slug")} hint={t("course.slugHint")}>
          <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="ai-literacy" className={fieldClass} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("course.category")}>
            <select name="category" className={fieldClass}>
              {s.courseCategory.enumValues.map((c) => (
                <option key={c} value={c}>
                  {tc(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("course.level")}>
            <select name="level" className={fieldClass}>
              {s.courseLevel.enumValues.map((l) => (
                <option key={l} value={l}>
                  {tl(l)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("course.instructorName")}>
            <input name="instructorName" required className={fieldClass} />
          </Field>
          <Field label={t("course.courseLanguage")} hint={t("course.courseLanguageHint")}>
            <input name="courseLanguage" required defaultValue="zh" className={fieldClass} />
          </Field>
        </div>
      </ActionForm>
    </AdminShell>
  );
}

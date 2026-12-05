import { useTranslations } from "next-intl";
import type { CourseSummary } from "@/core/catalog/types";
import { Link } from "@/i18n/navigation";
import { CourseCover } from "./course-cover";
import { useDuration } from "./duration";
import { PriceTag } from "./price-tag";

export function CourseCard({ course }: { course: CourseSummary }) {
  const t = useTranslations("Common");
  const duration = useDuration();
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group border-line flex flex-col overflow-hidden rounded-2xl border transition-colors hover:border-current"
    >
      <CourseCover slug={course.slug} category={course.category} />
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="text-base leading-snug font-semibold">{course.title}</h3>
        <p className="text-mute line-clamp-2 text-sm">{course.subtitle}</p>
        <p className="text-mute flex flex-wrap gap-x-3 text-sm">
          <span>{course.instructorName}</span>
          <span>{t("lessons", { count: course.lessonCount })}</span>
          <span>{duration(course.durationSeconds)}</span>
        </p>
        <div className="mt-auto pt-2">
          <PriceTag price={course.price} />
        </div>
      </div>
    </Link>
  );
}

export function CourseGrid({ courses }: { courses: CourseSummary[] }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((c) => (
        <CourseCard key={c.id} course={c} />
      ))}
    </div>
  );
}

import { Suspense } from "react";
import { viewerHasCourse } from "@/server/access";

/**
 * The "preview" mark on a lesson, shown only to visitors who don't have the whole
 * course: a student or an all-access account can already watch every lesson.
 * Nothing shows while the session is read, so owners never see it flash.
 */
export function PreviewBadge({ courseId, label, className }: { courseId: string; label: string; className: string }) {
  return (
    <Suspense fallback={null}>
      <Badge courseId={courseId} label={label} className={className} />
    </Suspense>
  );
}

async function Badge({ courseId, label, className }: { courseId: string; label: string; className: string }) {
  if (await viewerHasCourse(courseId)) return null;
  return <span className={className}>{label}</span>;
}

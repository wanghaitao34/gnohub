import { viewerCourseProgress } from "@/server/progress";
import { FinishedSeed } from "./progress-marks";

/** Reads the session: tells the page which of the course's lessons the visitor has finished. Render inside <Suspense>. */
export async function CourseFinishedSeed({ courseId, lessonIds }: { courseId: string; lessonIds: string[] }) {
  const progress = await viewerCourseProgress(courseId);
  return <FinishedSeed lessonIds={lessonIds} finishedIds={progress.filter((p) => p.completed).map((p) => p.lessonId)} />;
}

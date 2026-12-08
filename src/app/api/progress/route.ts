import { checkPlayback } from "@/core/learning/access";
import { isFinished, parseProgressReport, recordProgress } from "@/core/learning/progress";
import { db } from "@/db/client";
import { isAllAccessUser } from "@/server/access";
import { getCurrentUser } from "@/server/auth/session";

/**
 * The player reports where a signed-in learner is in a lesson while they watch.
 * Only lessons they may play are recorded. Sent with `keepalive` when the page
 * closes, so the answer carries no body.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const report = parseProgressReport(await request.json().catch(() => null));
  if (!report) return new Response(null, { status: 400 });

  const playback = await checkPlayback(db, {
    courseId: report.courseId,
    lessonId: report.lessonId,
    userId: user.id,
    allAccess: isAllAccessUser(user),
  });
  if (!playback.allowed) return new Response(null, { status: 403 });

  await recordProgress(db, {
    userId: user.id,
    lessonId: report.lessonId,
    positionSeconds: report.positionSeconds,
    finished: isFinished(report),
  });
  return new Response(null, { status: 204 });
}

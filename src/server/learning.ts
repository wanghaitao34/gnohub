import "server-only";
import { getRegionConfig } from "@/config/region";
import { checkPlayback } from "@/core/learning/access";
import type { VideoPlayback, VideoProvider } from "@/core/providers/video";
import { db } from "@/db/client";
import { isAllAccessUser } from "@/server/access";
import { getCurrentUser } from "@/server/auth/session";
import { cloudflareStream } from "@/server/video/cloudflare-stream";

const region = getRegionConfig();

function videoProvider(name: string): VideoProvider {
  if (name === "cloudflare-stream") return cloudflareStream;
  throw new Error(`Video provider "${name}" is not implemented`);
}

/** Long enough to finish a lesson; the player stops loading new segments after it. */
const PLAYBACK_TTL_SECONDS = 3 * 60 * 60;

export type LessonPlayback =
  | { state: "ready"; playback: VideoPlayback }
  | { state: "sign-in" | "locked" | "no-video" };

/** Checks the current visitor's access on the server, then issues a short-lived player URL. */
export async function getLessonPlayback(
  courseId: string,
  lessonId: string,
  captionLanguage?: string,
): Promise<LessonPlayback> {
  const user = await getCurrentUser();
  const decision = await checkPlayback(db, {
    courseId,
    lessonId,
    userId: user?.id ?? null,
    allAccess: isAllAccessUser(user),
  });
  if (!decision.allowed) {
    return { state: decision.reason === "not-found" ? "no-video" : decision.reason };
  }
  if (decision.provider !== region.providers.video) return { state: "no-video" };
  const playback = await videoProvider(decision.provider).createPlayback(decision.providerAssetId, {
    expiresInSeconds: PLAYBACK_TTL_SECONDS,
    captionLanguage,
  });
  return { state: "ready", playback };
}

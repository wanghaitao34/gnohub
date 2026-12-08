"use client";

import { useLayoutEffect, useRef } from "react";
import { markLessonFinished } from "./finished-lessons";

/** What a signed-in learner's player reports, so they can carry on where they left off. */
export interface ProgressTarget {
  courseId: string;
  lessonId: string;
}

/** Cloudflare Stream's Player API (https://developers.cloudflare.com/stream/viewing-videos/using-the-stream-player/using-the-player-api/). */
interface StreamPlayer {
  currentTime: number;
  duration: number;
  addEventListener(event: "timeupdate" | "pause" | "ended", listener: () => void): void;
  removeEventListener(event: "timeupdate" | "pause" | "ended", listener: () => void): void;
}
type StreamFactory = (frame: HTMLIFrameElement) => StreamPlayer;

const SDK_URL = "https://embed.cloudflarestream.com/embed/sdk.latest.js";
let sdk: Promise<StreamFactory> | null = null;

function loadSdk(): Promise<StreamFactory> {
  sdk ??= new Promise<StreamFactory>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => {
      const factory = (window as unknown as { Stream?: StreamFactory }).Stream;
      if (factory) resolve(factory);
      else reject(new Error("Stream SDK did not load"));
    };
    script.onerror = () => {
      sdk = null;
      reject(new Error("Stream SDK did not load"));
    };
    document.head.append(script);
  });
  return sdk;
}

/** Save at most this often while the video plays, and always on pause, at the end and when leaving. */
const SAVE_EVERY_MS = 15_000;
/** Same share as the server's rule (FINISHED_RATIO), to tick the lesson off right away. */
const FINISHED_RATIO = 0.9;

/**
 * Follows playback through the Player API and reports the position to the server.
 * Returns a function that sends the last position and stops listening.
 */
function trackProgress(frame: HTMLIFrameElement, target: ProgressTarget): () => void {
  let player: StreamPlayer | null = null;
  let stopped = false;
  let position = 0;
  let duration = 0;
  let lastSaved = -1;
  let lastSentAt = 0;

  const send = (ended = false) => {
    if (!ended && Math.floor(position) === lastSaved) return;
    lastSaved = Math.floor(position);
    lastSentAt = Date.now();
    void fetch("/api/progress", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...target, positionSeconds: position, durationSeconds: duration, ended }),
      keepalive: true,
    }).catch(() => undefined);
  };

  const onTime = () => {
    if (!player) return;
    position = player.currentTime || 0;
    duration = player.duration || duration;
    if (duration > 0 && position >= duration * FINISHED_RATIO) markLessonFinished(target.lessonId);
    if (Date.now() - lastSentAt >= SAVE_EVERY_MS) send();
  };
  const onPause = () => send();
  const onEnded = () => {
    markLessonFinished(target.lessonId);
    send(true);
  };
  const onHide = () => {
    if (document.visibilityState === "hidden") send();
  };

  loadSdk()
    .then((Stream) => {
      if (stopped) return;
      player = Stream(frame);
      lastSentAt = Date.now();
      player.addEventListener("timeupdate", onTime);
      player.addEventListener("pause", onPause);
      player.addEventListener("ended", onEnded);
    })
    .catch(() => undefined);
  document.addEventListener("visibilitychange", onHide);

  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", onHide);
    if (player) {
      player.removeEventListener("timeupdate", onTime);
      player.removeEventListener("pause", onPause);
      player.removeEventListener("ended", onEnded);
      if (position > 0) send();
    }
  };
}

/**
 * The provider's player in an <iframe>. With Cache Components, Next.js keeps the
 * previous lesson mounted but hidden after a navigation, and a hidden iframe goes
 * on playing its sound. So the player is unloaded when the lesson is hidden and
 * loaded again if the learner comes back to it. For signed-in learners the
 * position is saved while they watch.
 */
export function StreamFrame({ src, title, progress }: { src: string; title: string; progress?: ProgressTarget }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const courseId = progress?.courseId;
  const lessonId = progress?.lessonId;

  useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    if (frame.src !== src) frame.src = src;
    const stopTracking = courseId && lessonId ? trackProgress(frame, { courseId, lessonId }) : null;
    return () => {
      stopTracking?.();
      frame.src = "about:blank";
    };
  }, [src, courseId, lessonId]);

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      className="absolute inset-0 h-full w-full border-0"
      allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}

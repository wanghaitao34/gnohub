"use client";

import { useEffect } from "react";
import { FinishedIcon } from "@/components/course/finished-icon";
import { seedFinished, useFinishedCount, useLessonFinished } from "./finished-lessons";

/** Hands the server's list of finished lessons to the tab. Renders nothing. */
export function FinishedSeed({ lessonIds, finishedIds }: { lessonIds: string[]; finishedIds: string[] }) {
  const key = finishedIds.join(",");
  useEffect(() => {
    seedFinished(lessonIds, key ? key.split(",") : []);
  }, [lessonIds, key]);
  return null;
}

/** A tick once the lesson is finished. */
export function FinishedMark({ lessonId, label }: { lessonId: string; label: string }) {
  return useLessonFinished(lessonId) ? <FinishedIcon label={label} /> : null;
}

/** Outline icon: a tick once the lesson is finished, otherwise a play mark (filled for the current lesson). */
export function LessonStatusIcon({ lessonId, active, finishedLabel }: { lessonId: string; active: boolean; finishedLabel: string }) {
  if (useLessonFinished(lessonId)) return <FinishedIcon label={finishedLabel} className="mt-0.5" />;
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" className={`mt-0.5 shrink-0 ${active ? "text-accent" : "text-mute"}`}>
      <circle cx="10" cy="10" r="8.5" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.3" />
      <path d="M8.3 6.8v6.4l5-3.2z" fill={active ? "#fff" : "currentColor"} />
    </svg>
  );
}

/** "3/17 finished", shown once at least one lesson is finished. `label` holds {done} and {total}. */
export function FinishedCount({ lessonIds, label }: { lessonIds: string[]; label: string }) {
  const done = useFinishedCount(lessonIds);
  if (!done) return null;
  return (
    <span className="text-mute text-xs font-normal tabular-nums">
      {label.replace("{done}", String(done)).replace("{total}", String(lessonIds.length))}
    </span>
  );
}

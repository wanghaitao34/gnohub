import { useSyncExternalStore } from "react";

/**
 * Finished lessons as this tab knows them: seeded from the server for the course on
 * screen, and updated the moment the player reaches a lesson's end, so the outline
 * ticks it off without reloading the page (which would restart the player).
 * Kept out of the server-rendered outline so the outline itself stays static.
 */
const finished = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function markLessonFinished(lessonId: string) {
  if (finished.has(lessonId)) return;
  finished.add(lessonId);
  notify();
}

/** Replace what is known about one course's lessons with what the server says. */
export function seedFinished(courseLessonIds: readonly string[], finishedIds: readonly string[]) {
  const done = new Set(finishedIds);
  for (const id of courseLessonIds) {
    if (done.has(id)) finished.add(id);
    else finished.delete(id);
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLessonFinished(lessonId: string): boolean {
  return useSyncExternalStore(subscribe, () => finished.has(lessonId), () => false);
}

export function useFinishedCount(lessonIds: readonly string[]): number {
  return useSyncExternalStore(
    subscribe,
    () => lessonIds.reduce((n, id) => n + (finished.has(id) ? 1 : 0), 0),
    () => 0,
  );
}

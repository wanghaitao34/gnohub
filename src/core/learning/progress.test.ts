import { describe, expect, it } from "vitest";
import { isFinished, parseProgressReport, pickResumeLesson, resumePosition, type LessonProgress } from "./progress";

describe("isFinished", () => {
  it("is finished when the player reports the end", () => {
    expect(isFinished({ positionSeconds: 3, durationSeconds: 600, ended: true })).toBe(true);
  });
  it("is finished after 90% of the lesson", () => {
    expect(isFinished({ positionSeconds: 540, durationSeconds: 600, ended: false })).toBe(true);
    expect(isFinished({ positionSeconds: 539, durationSeconds: 600, ended: false })).toBe(false);
  });
  it("needs a known duration otherwise", () => {
    expect(isFinished({ positionSeconds: 540, durationSeconds: 0, ended: false })).toBe(false);
  });
});

describe("resumePosition", () => {
  it("starts from the beginning without progress, after finishing, or near either end", () => {
    expect(resumePosition(undefined, 600)).toBe(0);
    expect(resumePosition({ positionSeconds: 300, completed: true }, 600)).toBe(0);
    expect(resumePosition({ positionSeconds: 5, completed: false }, 600)).toBe(0);
    expect(resumePosition({ positionSeconds: 595, completed: false }, 600)).toBe(0);
  });
  it("continues where the learner left off", () => {
    expect(resumePosition({ positionSeconds: 300, completed: false }, 600)).toBe(300);
    expect(resumePosition({ positionSeconds: 300, completed: false }, 0)).toBe(300);
  });
});

describe("pickResumeLesson", () => {
  const ids = ["a", "b", "c", "d"];
  const p = (lessonId: string, minute: number, completed: boolean): LessonProgress => ({
    lessonId,
    positionSeconds: 0,
    completed,
    updatedAt: new Date(2026, 0, 1, 0, minute),
  });

  it("is null before the course is started", () => {
    expect(pickResumeLesson(ids, [])).toBeNull();
    expect(pickResumeLesson(ids, [p("other-course", 1, false)])).toBeNull();
  });
  it("continues the lesson watched last when it is unfinished", () => {
    expect(pickResumeLesson(ids, [p("a", 1, true), p("c", 2, false), p("b", 0, false)])).toBe("c");
  });
  it("moves on to the next unfinished lesson after a finished one", () => {
    expect(pickResumeLesson(ids, [p("a", 1, true), p("b", 2, true)])).toBe("c");
    expect(pickResumeLesson(ids, [p("c", 1, true), p("b", 2, true)])).toBe("d");
  });
  it("goes back to an earlier gap after the last lesson", () => {
    expect(pickResumeLesson(ids, [p("a", 1, true), p("c", 2, true), p("d", 3, true)])).toBe("b");
  });
  it("stays on the last lesson watched once everything is finished", () => {
    expect(pickResumeLesson(ids, ids.map((id, i) => p(id, i, true)))).toBe("d");
  });
});

describe("parseProgressReport", () => {
  const ok = {
    courseId: "8f6c1a52-3e2b-4f7a-9c1d-0a1b2c3d4e5f",
    lessonId: "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
    positionSeconds: 12.5,
    durationSeconds: 600,
    ended: false,
  };
  it("accepts a well-formed report", () => {
    expect(parseProgressReport(ok)).toEqual(ok);
    expect(parseProgressReport({ ...ok, durationSeconds: undefined })).toEqual({ ...ok, durationSeconds: 0 });
  });
  it("rejects bad ids and times", () => {
    expect(parseProgressReport(null)).toBeNull();
    expect(parseProgressReport({ ...ok, lessonId: "x" })).toBeNull();
    expect(parseProgressReport({ ...ok, positionSeconds: -1 })).toBeNull();
    expect(parseProgressReport({ ...ok, positionSeconds: Number.NaN })).toBeNull();
    expect(parseProgressReport({ ...ok, positionSeconds: "12" })).toBeNull();
    expect(parseProgressReport({ ...ok, durationSeconds: 1e9 })).toBeNull();
  });
});

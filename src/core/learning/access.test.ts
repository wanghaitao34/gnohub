import { describe, expect, it } from "vitest";
import { decidePlayback } from "./access";

describe("decidePlayback", () => {
  it("lets anyone watch a preview lesson", () => {
    expect(decidePlayback({ isPreview: true, signedIn: false, enrolled: false })).toBe("allowed");
  });
  it("asks visitors to sign in for other lessons", () => {
    expect(decidePlayback({ isPreview: false, signedIn: false, enrolled: false })).toBe("sign-in");
  });
  it("keeps lessons locked for signed-in users without the course", () => {
    expect(decidePlayback({ isPreview: false, signedIn: true, enrolled: false })).toBe("locked");
  });
  it("lets enrolled users watch every lesson", () => {
    expect(decidePlayback({ isPreview: false, signedIn: true, enrolled: true })).toBe("allowed");
  });
});

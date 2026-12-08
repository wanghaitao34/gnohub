import { describe, expect, it } from "vitest";
import { decidePlayback } from "./access";

describe("decidePlayback", () => {
  it("lets anyone watch a preview lesson", () => {
    expect(decidePlayback({ isPreview: true, signedIn: false, member: false })).toBe("allowed");
  });
  it("asks visitors to sign in for other lessons", () => {
    expect(decidePlayback({ isPreview: false, signedIn: false, member: false })).toBe("sign-in");
  });
  it("keeps lessons locked for signed-in users without a membership", () => {
    expect(decidePlayback({ isPreview: false, signedIn: true, member: false })).toBe("locked");
  });
  it("lets members watch every lesson", () => {
    expect(decidePlayback({ isPreview: false, signedIn: true, member: true })).toBe("allowed");
  });
});

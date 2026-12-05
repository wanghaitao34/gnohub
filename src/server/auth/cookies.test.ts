import { describe, expect, it } from "vitest";
import { needsRefresh, tokenExpiry } from "./cookies";

const jwt = (payload: object) =>
  ["e30", Buffer.from(JSON.stringify(payload)).toString("base64url"), "sig"].join(".");

describe("session token expiry", () => {
  it("reads exp from a JWT", () => {
    expect(tokenExpiry(jwt({ exp: 1000 }))).toBe(1000);
    expect(tokenExpiry("not-a-jwt")).toBeNull();
  });
  it("refreshes shortly before expiry, or when there is no usable token", () => {
    expect(needsRefresh(jwt({ exp: 1000 }), 900)).toBe(false);
    expect(needsRefresh(jwt({ exp: 1000 }), 950)).toBe(true);
    expect(needsRefresh(undefined, 0)).toBe(true);
    expect(needsRefresh("garbage", 0)).toBe(true);
  });
});

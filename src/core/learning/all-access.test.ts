import { describe, expect, it } from "vitest";
import { hasAllAccess, parseEmailList } from "./all-access";

describe("all-access list", () => {
  const list = parseEmailList(" Tester+1@Example.com, tester+2@example.com;\ntester+3@example.com ,, not-an-email ");

  it("reads addresses separated by commas, semicolons or new lines", () => {
    expect([...list]).toEqual(["tester+1@example.com", "tester+2@example.com", "tester+3@example.com"]);
  });
  it("matches addresses regardless of case", () => {
    expect(hasAllAccess("TESTER+1@example.com", list)).toBe(true);
  });
  it("does not match other addresses, missing addresses or an empty list", () => {
    expect(hasAllAccess("tester@example.com", list)).toBe(false);
    expect(hasAllAccess(null, list)).toBe(false);
    expect(hasAllAccess("tester+1@example.com", parseEmailList(undefined))).toBe(false);
  });
});

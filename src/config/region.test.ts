import { describe, expect, it } from "vitest";
import { getRegionConfig } from "./region";

describe("getRegionConfig", () => {
  it("defaults to the global region when REGION is unset", () => {
    expect(getRegionConfig(undefined).id).toBe("global");
    expect(getRegionConfig("").id).toBe("global");
  });

  it("returns the requested region", () => {
    expect(getRegionConfig("cn").siteUrl).toBe("https://gnohub.cn");
    expect(getRegionConfig(" global ").siteUrl).toBe("https://gnohub.com");
  });

  it("rejects unknown regions", () => {
    expect(() => getRegionConfig("eu")).toThrow(/Unknown REGION "eu"/);
    expect(() => getRegionConfig("toString")).toThrow();
  });

  it("keeps every region internally consistent", () => {
    for (const id of ["global", "cn"]) {
      const region = getRegionConfig(id);
      expect(region.locales).toContain(region.defaultLocale);
      expect(region.markets.map((m) => m.id)).toContain(region.defaultMarket);
    }
  });
});

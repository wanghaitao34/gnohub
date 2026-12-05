import { cnRegion } from "./regions/cn";
import { globalRegion } from "./regions/global";
import type { RegionConfig, RegionId } from "./regions/types";

const regions: Record<RegionId, RegionConfig> = {
  global: globalRegion,
  cn: cnRegion,
};

export function isRegionId(value: string): value is RegionId {
  return Object.hasOwn(regions, value);
}

/**
 * Resolve the region of this deployment from the REGION environment variable.
 * Unset means "global" so local development works without configuration;
 * an unknown value fails fast instead of silently serving the wrong region.
 */
export function getRegionConfig(value: string | undefined = process.env.REGION): RegionConfig {
  const id = value?.trim() || "global";
  if (!isRegionId(id)) {
    throw new Error(`Unknown REGION "${id}". Expected one of: ${Object.keys(regions).join(", ")}`);
  }
  return regions[id];
}

export type { RegionConfig, RegionId } from "./regions/types";

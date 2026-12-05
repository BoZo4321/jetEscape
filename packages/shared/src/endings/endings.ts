import type { Ending } from "../types";

export interface EndingConfig {
  /** Minimum percent (inclusive) for Survivor. Brief §6: 60. */
  survivorThresholdPercent: number;
  /** Minimum percent (inclusive) for Hero. Brief §6: 90. */
  heroThresholdPercent: number;
}

export const DEFAULT_ENDING_CONFIG: EndingConfig = {
  survivorThresholdPercent: 60,
  heroThresholdPercent: 90,
};

/**
 * below survivor threshold -> system-failure
 * survivor..below hero     -> survivor
 * hero and above           -> hero
 * Compared in integers: scoreUnits × 100 >= threshold × maxUnits.
 */
export function determineEnding(
  scoreUnits: number,
  maxUnits: number,
  config: EndingConfig = DEFAULT_ENDING_CONFIG,
): Ending {
  const { survivorThresholdPercent: s, heroThresholdPercent: h } = config;
  if (!Number.isInteger(s) || !Number.isInteger(h) || s < 0 || h > 100 || s > h) {
    throw new RangeError(`Invalid ending thresholds: ${s} / ${h}`);
  }
  if (!Number.isSafeInteger(scoreUnits) || !Number.isSafeInteger(maxUnits) || maxUnits <= 0 || scoreUnits < 0 || scoreUnits > maxUnits) {
    throw new RangeError(`Invalid score: ${scoreUnits} / ${maxUnits}`);
  }
  const scaled = scoreUnits * 100;
  if (scaled >= h * maxUnits) return "hero";
  if (scaled >= s * maxUnits) return "survivor";
  return "system-failure";
}

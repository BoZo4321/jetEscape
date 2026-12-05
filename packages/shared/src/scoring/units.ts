/**
 * Canonical score representation shared by client and server:
 * integer units, 1 point = 1000 units. All score math stays in integers,
 * so threshold comparisons never hit float errors like 59.99999.
 */
export const UNITS_PER_POINT = 1000;

export function pointsToUnits(points: number): number {
  const units = points * UNITS_PER_POINT;
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new RangeError(`Points must map to a non-negative whole number of units: ${points}`);
  }
  return units;
}

/**
 * Display format: one decimal, truncated (not rounded).
 * 89960 units (89.96) -> "89.9", never "90.0".
 */
export function formatScore(units: number): string {
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new RangeError(`Invalid score units: ${units}`);
  }
  const whole = Math.floor(units / UNITS_PER_POINT);
  const tenths = Math.floor((units % UNITS_PER_POINT) / (UNITS_PER_POINT / 10));
  return `${whole}.${tenths}`;
}

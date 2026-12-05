import { describe, expect, it } from "vitest";
import { determineEnding } from "../../../packages/shared/src";

const MAX = 100_000;

describe("endings (brief §6)", () => {
  it.each([
    [0, "system-failure"],
    [59_900, "system-failure"], // 59.9
    [59_999, "system-failure"], // 59.999
    [60_000, "survivor"], // exactly 60
    [89_900, "survivor"], // 89.9
    [89_999, "survivor"], // 89.999
    [90_000, "hero"], // exactly 90
    [100_000, "hero"],
  ] as const)("%i units -> %s", (units, ending) => {
    expect(determineEnding(units, MAX)).toBe(ending);
  });

  it("uses percent of max, not raw points", () => {
    expect(determineEnding(30, 50)).toBe("survivor");
    expect(determineEnding(44, 50)).toBe("survivor");
    expect(determineEnding(45, 50)).toBe("hero");
  });

  it("thresholds are configurable", () => {
    const cfg = { survivorThresholdPercent: 50, heroThresholdPercent: 80 };
    expect(determineEnding(49_999, MAX, cfg)).toBe("system-failure");
    expect(determineEnding(50_000, MAX, cfg)).toBe("survivor");
    expect(determineEnding(80_000, MAX, cfg)).toBe("hero");
  });

  it("rejects invalid input", () => {
    expect(() => determineEnding(-1, MAX)).toThrow(RangeError);
    expect(() => determineEnding(MAX + 1, MAX)).toThrow(RangeError);
    expect(() =>
      determineEnding(1, MAX, { survivorThresholdPercent: 90, heroThresholdPercent: 60 }),
    ).toThrow(RangeError);
  });
});

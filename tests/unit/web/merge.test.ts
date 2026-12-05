import { describe, expect, it } from "vitest";
import { INCOMING, MERGE_CONFLICTS, YOURS, countCorrectMerges } from "../../../apps/web/src/game/minigames/merge";
import { computeObjectiveUnits, formatScore } from "../../../packages/shared/src";

const points = (k: number) => formatScore(computeObjectiveUnits(13, { correct: k, total: MERGE_CONFLICTS.length }));

describe("Merge Conflict", () => {
  it("[incoming, yours, yours] resolves all 3 and is worth 13", () => {
    const k = countCorrectMerges([INCOMING, YOURS, YOURS]);
    expect(k).toBe(3);
    expect(points(k)).toBe("13.0");
  });

  it("2 of 3 correct displays as 8.6 with shared partial-credit rules", () => {
    const k = countCorrectMerges([INCOMING, YOURS, INCOMING]);
    expect(k).toBe(2);
    expect(points(k)).toBe("8.6");
  });

  it("accepting all mine or all theirs breaks something", () => {
    expect(countCorrectMerges([YOURS, YOURS, YOURS])).toBe(2);
    expect(countCorrectMerges([INCOMING, INCOMING, INCOMING])).toBe(1);
    expect(countCorrectMerges([null, null, null])).toBe(0);
  });
});

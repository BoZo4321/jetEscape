import { describe, expect, it } from "vitest";
import {
  CHALLENGES,
  CORRECT,
  INCORRECT,
  compareRuns,
  computeObjectiveUnits,
  formatScore,
  maxScoreUnits,
  pendingObjective,
  skipObjective,
  submitObjective,
  totalScoreUnits,
} from "../../../packages/shared/src";
import type { RankedRun } from "../../../packages/shared/src";

describe("units & display", () => {
  it("max score is 100 points = 100000 units", () => {
    expect(maxScoreUnits(CHALLENGES)).toBe(100_000);
  });

  it.each([
    [89_960, "89.9"],
    [89_999, "89.9"],
    [90_000, "90.0"],
    [59_900, "59.9"],
    [0, "0.0"],
    [100_000, "100.0"],
    [8_666, "8.6"],
  ])("formatScore(%i) = %s (truncated, not rounded)", (units, text) => {
    expect(formatScore(units)).toBe(text);
  });
});

describe("objective scoring", () => {
  it("correct first submission locks full weight", () => {
    const r = submitObjective(pendingObjective("x"), 12, CORRECT);
    expect(r).toMatchObject({ status: "locked", scoreUnits: 12_000 });
  });

  it("incorrect first submission locks zero", () => {
    const r = submitObjective(pendingObjective("x"), 12, INCORRECT);
    expect(r).toMatchObject({ status: "locked", scoreUnits: 0 });
  });

  it("second submission does not change the score (either direction)", () => {
    const wrong = submitObjective(pendingObjective("x"), 5, INCORRECT);
    expect(submitObjective(wrong, 5, CORRECT)).toEqual(wrong);
    const right = submitObjective(pendingObjective("y"), 5, CORRECT);
    expect(submitObjective(right, 5, INCORRECT)).toEqual(right);
  });

  it("skip earns zero, and cannot be scored afterwards", () => {
    const s = skipObjective(pendingObjective("x"));
    expect(s).toMatchObject({ status: "skipped", scoreUnits: 0 });
    expect(submitObjective(s, 10, CORRECT)).toEqual(s);
  });

  it("skip after lock has no effect", () => {
    const r = submitObjective(pendingObjective("x"), 10, CORRECT);
    expect(skipObjective(r)).toEqual(r);
  });

  it("partial credit rounds down to whole units", () => {
    expect(computeObjectiveUnits(13, { correct: 2, total: 3 })).toBe(8_666);
  });

  it("rejects invalid correctness", () => {
    expect(() => computeObjectiveUnits(5, { correct: 2, total: 1 })).toThrow(RangeError);
  });

  it("total counts only locked objectives", () => {
    const results = [
      submitObjective(pendingObjective("a"), 5, CORRECT),
      skipObjective(pendingObjective("b")),
      pendingObjective("c"),
      submitObjective(pendingObjective("d"), 12, CORRECT),
      undefined,
    ];
    expect(totalScoreUnits(results)).toBe(17_000);
  });
});

describe("leaderboard order", () => {
  const run = (id: string, scoreUnits: number, timeMs: number, submittedAt: number): RankedRun => ({
    id, scoreUnits, timeMs, submittedAt,
  });

  it("higher score, then shorter time, then earlier submission", () => {
    const runs = [
      run("fast95", 95_000, 100_000, 1),
      run("slow98", 98_000, 900_000, 2),
      run("late98", 98_000, 500_000, 9),
      run("early98", 98_000, 500_000, 3),
    ];
    expect([...runs].sort(compareRuns).map((r) => r.id)).toEqual([
      "early98",
      "late98",
      "slow98",
      "fast95",
    ]);
  });
});

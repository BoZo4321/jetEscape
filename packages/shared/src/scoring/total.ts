import type { ChallengeDefinition, ObjectiveResult } from "../types";
import { pointsToUnits } from "./units";

/** Sum of locked objectives; pending and skipped count as zero. */
export function totalScoreUnits(results: Iterable<ObjectiveResult | undefined>): number {
  let sum = 0;
  for (const r of results) {
    if (r?.status === "locked") sum += r.scoreUnits;
  }
  return sum;
}

/** Maximum achievable score for a set of challenges (100 points for the MVP). */
export function maxScoreUnits(challenges: readonly ChallengeDefinition[]): number {
  return challenges
    .flatMap((c) => c.objectives)
    .reduce((sum, o) => sum + pointsToUnits(o.weight), 0);
}

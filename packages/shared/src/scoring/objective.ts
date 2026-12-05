import type { ObjectiveId, ObjectiveResult } from "../types";
import { pointsToUnits } from "./units";

/**
 * How much of an objective was answered correctly, e.g. 3 of 4 stack frames.
 * Placeholder challenges use 1/1 (correct) or 0/1 (incorrect).
 */
export interface Correctness {
  correct: number;
  total: number;
}

export const CORRECT: Correctness = { correct: 1, total: 1 };
export const INCORRECT: Correctness = { correct: 0, total: 1 };

export function isValidCorrectness({ correct, total }: Correctness): boolean {
  return Number.isInteger(correct) && Number.isInteger(total) && total > 0 && correct >= 0 && correct <= total;
}

export function pendingObjective(objectiveId: ObjectiveId): ObjectiveResult {
  return { objectiveId, status: "pending", scoreUnits: 0 };
}

/**
 * Score for one objective in integer units.
 * Allocation rule: floor(weight × correct / total), always rounds down.
 */
export function computeObjectiveUnits(weightPoints: number, correctness: Correctness): number {
  const { correct, total } = correctness;
  if (!isValidCorrectness(correctness)) {
    throw new RangeError(`Invalid correctness: ${correct}/${total}`);
  }
  return Math.floor((pointsToUnits(weightPoints) * correct) / total);
}

/**
 * First submission locks the objective with its score.
 * Later submissions (corrections) never change the score.
 */
export function submitObjective(
  result: ObjectiveResult,
  weightPoints: number,
  correctness: Correctness,
): ObjectiveResult {
  if (result.status !== "pending") return result;
  return {
    ...result,
    status: "locked",
    scoreUnits: computeObjectiveUnits(weightPoints, correctness),
  };
}

/** Skipping earns zero and closes the objective. No effect once locked. */
export function skipObjective(result: ObjectiveResult): ObjectiveResult {
  if (result.status !== "pending") return result;
  return { ...result, status: "skipped", scoreUnits: 0 };
}

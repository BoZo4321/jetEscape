import type { ObjectiveId, ObjectiveResult } from "../types";
import { DEFAULT_SCORING_CONFIG, type ScoringConfig } from "./config";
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

export function pendingObjective(objectiveId: ObjectiveId): ObjectiveResult {
  return { objectiveId, status: "pending", scoreUnits: 0, hintUsed: false };
}

/** Records hint use. Only counts before the objective is locked or skipped. */
export function markHintUsed(result: ObjectiveResult): ObjectiveResult {
  if (result.status !== "pending" || result.hintUsed) return result;
  return { ...result, hintUsed: true };
}

/**
 * Score for one objective in integer units.
 * Allocation rule: floor(weight × correct / total), then
 * floor(× hintPercent / 100) if a hint was used. Always rounds down.
 */
export function computeObjectiveUnits(
  weightPoints: number,
  correctness: Correctness,
  hintUsed: boolean,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): number {
  const { correct, total } = correctness;
  if (!Number.isInteger(correct) || !Number.isInteger(total) || total <= 0 || correct < 0 || correct > total) {
    throw new RangeError(`Invalid correctness: ${correct}/${total}`);
  }
  const { hintPercent } = config;
  if (!Number.isInteger(hintPercent) || hintPercent < 0 || hintPercent > 100) {
    throw new RangeError(`Invalid hintPercent: ${hintPercent}`);
  }
  const earned = Math.floor((pointsToUnits(weightPoints) * correct) / total);
  return hintUsed ? Math.floor((earned * hintPercent) / 100) : earned;
}

/**
 * First submission locks the objective with its score.
 * Later submissions (corrections) never change the score.
 */
export function submitObjective(
  result: ObjectiveResult,
  weightPoints: number,
  correctness: Correctness,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): ObjectiveResult {
  if (result.status !== "pending") return result;
  return {
    ...result,
    status: "locked",
    scoreUnits: computeObjectiveUnits(weightPoints, correctness, result.hintUsed, config),
  };
}

/** Skipping earns zero and closes the objective. No effect once locked. */
export function skipObjective(result: ObjectiveResult): ObjectiveResult {
  if (result.status !== "pending") return result;
  return { ...result, status: "skipped", scoreUnits: 0 };
}

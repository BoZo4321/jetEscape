import { CORRECT, INCORRECT, type Correctness } from "../scoring";
import type { ChallengeDefinition, ObjectiveAnswer, ObjectiveId } from "../types";

/**
 * Pure evaluator shared by browser and server: definition + raw answer ->
 * correctness. Returns null when the answer does not fit the challenge or
 * objective (wrong kind, malformed), so the caller can reject it.
 */
export function evaluateObjective(
  challenge: ChallengeDefinition,
  objectiveId: ObjectiveId,
  answer: ObjectiveAnswer,
): Correctness | null {
  if (!challenge.objectives.some((o) => o.id === objectiveId)) return null;
  switch (answer.kind) {
    case "placeholder":
      if (!challenge.placeholder || typeof answer.correct !== "boolean") return null;
      return answer.correct ? CORRECT : INCORRECT;
    default:
      return null;
  }
}

import { CHALLENGES, sampleAnswer, type ObjectiveAnswer } from "../../../packages/shared/src";

/** A valid, fully right or fully wrong raw answer for an objective of the default content. */
export function answerFor(objectiveId: string, correct: boolean, runId: string): ObjectiveAnswer {
  const challenge = CHALLENGES.find((c) => c.objectives.some((o) => o.id === objectiveId));
  const answer = challenge && sampleAnswer(challenge, objectiveId, correct, runId);
  if (!answer) throw new Error(`no sample answer for ${objectiveId}`);
  return answer;
}

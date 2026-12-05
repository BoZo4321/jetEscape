import { describe, expect, it } from "vitest";
import { CHALLENGES, CORRECT, INCORRECT, evaluateObjective } from "../../../packages/shared/src";
import type { ChallengeDefinition, ObjectiveAnswer } from "../../../packages/shared/src";

const quiz = CHALLENGES.find((c) => c.id === "forest-quiz")!;

describe("placeholder evaluator", () => {
  it("maps correct / incorrect", () => {
    expect(evaluateObjective(quiz, "forest-quiz", { kind: "placeholder", correct: true })).toEqual(CORRECT);
    expect(evaluateObjective(quiz, "forest-quiz", { kind: "placeholder", correct: false })).toEqual(INCORRECT);
  });

  it("rejects an objective that does not belong to the challenge", () => {
    expect(evaluateObjective(quiz, "forest-binary", { kind: "placeholder", correct: true })).toBeNull();
  });

  it("rejects malformed answers", () => {
    const bad = [
      { kind: "placeholder", correct: "yes" },
      { kind: "unknown" },
    ] as unknown as ObjectiveAnswer[];
    for (const a of bad) expect(evaluateObjective(quiz, "forest-quiz", a)).toBeNull();
  });

  it("rejects placeholder answers once a challenge is no longer a placeholder", () => {
    const real: ChallengeDefinition = { ...quiz, placeholder: false };
    expect(evaluateObjective(real, "forest-quiz", { kind: "placeholder", correct: true })).toBeNull();
  });
});

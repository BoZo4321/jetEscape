import { describe, expect, it } from "vitest";
import { CH, KOTLIN, type QuizData } from "../../../apps/web/src/game/challenges";
import { CHALLENGES } from "../../../packages/shared/src";

/** Quiz texts live in the front end, the right option in the shared answer key: they must line up. */
const quizzes: [string, QuizData | undefined][] = [
  ["forest-quiz", CH[1]?.[0] as QuizData | undefined],
  ["pond-quiz", CH[2]?.[0] as QuizData | undefined],
  ["cave-quiz", CH[3]?.[0] as QuizData | undefined],
  ["cave-kotlin-quiz", KOTLIN],
];

describe("quiz texts match the shared answer keys", () => {
  it.each(quizzes)("%s has as many options as its key", (id, quiz) => {
    const key = CHALLENGES.find((c) => c.id === id)!.objectives[0]!.key;
    expect(key.kind).toBe("choice");
    if (key.kind !== "choice") return;
    expect(quiz?.o).toHaveLength(key.options);
    expect(key.correct).toBeLessThan(key.options);
  });
});

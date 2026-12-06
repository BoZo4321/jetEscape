import { binaryCode } from "../minigames";
import type { ChallengeDefinition, ObjectiveAnswer, ObjectiveId } from "../types";

/**
 * A valid answer that is fully right (or fully wrong) for one objective. For tests and the
 * dev-only test helpers; real play always sends what the player chose.
 */
export function sampleAnswer(
  challenge: ChallengeDefinition,
  objectiveId: ObjectiveId,
  correct: boolean,
  runId: string,
): ObjectiveAnswer | null {
  const key = challenge.objectives.find((o) => o.id === objectiveId)?.key;
  if (key === undefined) return null;
  switch (key.kind) {
    case "choice":
      return { kind: "choice", choice: correct ? key.correct : (key.correct + 1) % key.options };
    case "line":
      return { kind: "line", line: correct ? key.correct : (key.correct + 1) % key.lines };
    case "digits": {
      const code = binaryCode(runId);
      return { kind: "digits", digits: String(correct ? code : code === 9999 ? 1000 : code + 1) };
    }
    case "frames":
      // Rotating distinct frames by one puts every frame in a wrong slot.
      return { kind: "frames", frames: correct ? [...key.answer] : [...key.answer.slice(1), key.answer[0]!] };
    case "verdicts":
      return { kind: "verdicts", allow: key.expected.map((v) => (correct ? v : !v)) };
    case "sides":
      return { kind: "sides", sides: key.correct.map((s) => (correct === (s === "yours") ? "yours" : "incoming")) };
    case "commands":
      return { kind: "commands", commands: correct ? [1, 2, 3] : [] };
  }
}

import { binaryCode, gitPlay, GIT_CMDS } from "../minigames";
import type { Correctness } from "../scoring";
import type { ChallengeDefinition, ObjectiveAnswer, ObjectiveId, ObjectiveKey } from "../types";

/** Run facts an evaluator may need (the Binary Lock code comes from the run ID). */
export interface EvaluationContext {
  runId: string;
}

/** Upper bound for list answers (Git commands); real play stays far below it. */
export const MAX_ANSWER_ITEMS = 100;

const isIndex = (n: unknown, size: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < size;
const share = (correct: number, total: number): Correctness => ({ correct, total });
const allOrNothing = (ok: boolean): Correctness => share(ok ? 1 : 0, 1);

/**
 * Pure evaluator shared by browser and server: definition + raw answer -> how much of the
 * objective is correct. Returns null when the answer does not fit the objective (wrong kind,
 * wrong length, duplicate or unknown items, out of range), so the caller can reject it.
 */
export function evaluateObjective(
  challenge: ChallengeDefinition,
  objectiveId: ObjectiveId,
  answer: ObjectiveAnswer,
  context: EvaluationContext,
): Correctness | null {
  const objective = challenge.objectives.find((o) => o.id === objectiveId);
  if (objective === undefined || typeof answer !== "object" || answer === null) return null;
  return evaluateKey(objective.key, answer, context);
}

function evaluateKey(key: ObjectiveKey, answer: ObjectiveAnswer, context: EvaluationContext): Correctness | null {
  switch (key.kind) {
    case "choice":
      if (answer.kind !== key.kind || !isIndex(answer.choice, key.options)) return null;
      return allOrNothing(answer.choice === key.correct);

    case "line":
      if (answer.kind !== key.kind || !isIndex(answer.line, key.lines)) return null;
      return allOrNothing(answer.line === key.correct);

    case "digits":
      if (answer.kind !== key.kind || typeof answer.digits !== "string" || !/^[0-9]{4}$/.test(answer.digits)) return null;
      return allOrNothing(answer.digits === String(binaryCode(context.runId)));

    case "frames": {
      if (answer.kind !== key.kind || !Array.isArray(answer.frames)) return null;
      const { frames } = answer;
      if (frames.length !== key.answer.length) return null;
      if (frames.some((f) => typeof f !== "string" || !key.choices.includes(f))) return null;
      if (new Set(frames).size !== frames.length) return null;
      return share(frames.filter((f, i) => f === key.answer[i]).length, key.answer.length);
    }

    case "verdicts": {
      if (answer.kind !== key.kind || !Array.isArray(answer.allow)) return null;
      const { allow } = answer;
      if (allow.length !== key.expected.length || allow.some((v) => typeof v !== "boolean")) return null;
      return share(allow.filter((v, i) => v === key.expected[i]).length, key.expected.length);
    }

    case "sides": {
      if (answer.kind !== key.kind || !Array.isArray(answer.sides)) return null;
      const { sides } = answer;
      if (sides.length !== key.correct.length || sides.some((s) => s !== "yours" && s !== "incoming")) return null;
      return share(sides.filter((s, i) => s === key.correct[i]).length, key.correct.length);
    }

    case "commands": {
      if (answer.kind !== key.kind || !Array.isArray(answer.commands)) return null;
      const { commands } = answer;
      if (commands.length > MAX_ANSWER_ITEMS || commands.some((c) => !isIndex(c, GIT_CMDS.length))) return null;
      const [branch, stage, commit] = gitPlay(commands).ob;
      return allOrNothing(key.goal === "branch" ? branch : key.goal === "stage" ? stage : commit);
    }
  }
}

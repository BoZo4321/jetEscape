import type { ObjectiveAnswer, ObjectiveDefinition, ObjectiveKey } from "@jetescape/shared";
import { run } from "./run";

/**
 * Bridge from the minigames to the run store. Minigames send only what the player chose;
 * the shared evaluators in the reducer decide how much of it is correct.
 */

function activeObjective(suffix?: string): ObjectiveDefinition | undefined {
  const objectives = run.activeChallenge()?.objectives ?? [];
  return suffix === undefined ? objectives[0] : objectives.find((x) => x.id === suffix || x.id.endsWith("." + suffix));
}

/** Answer key of an objective of the active challenge (first one without suffix), for feedback. */
export function activeKey<K extends ObjectiveKey["kind"]>(kind: K, suffix?: string): Extract<ObjectiveKey, { kind: K }> | undefined {
  const key = activeObjective(suffix)?.key;
  return key?.kind === kind ? (key as Extract<ObjectiveKey, { kind: K }>) : undefined;
}

/** The scored answer of an objective of the active challenge, once it is locked (e.g. after a reload). */
export function lockedAnswer(suffix: string): ObjectiveAnswer | undefined {
  const o = activeObjective(suffix);
  if (!o || run.state.objectiveResults[o.id]?.status !== "locked") return undefined;
  return run.state.answers[o.id];
}

/** Submits the same raw answer for every objective of the active challenge (single-objective games). */
export function submitActive(answer: ObjectiveAnswer): boolean {
  const ch = run.activeChallenge();
  if (!ch) return false;
  let changed = false;
  for (const o of ch.objectives) changed = run.dispatch({ type: "SUBMIT", objectiveId: o.id, answer }) || changed;
  return changed;
}

export function submitObjective(suffix: string, answer: ObjectiveAnswer): boolean {
  const o = activeObjective(suffix);
  if (!o) return false;
  return run.dispatch({ type: "SUBMIT", objectiveId: o.id, answer });
}

export function skipActive(): boolean {
  return run.dispatch({ type: "SKIP" });
}

export function closeFeedback(): boolean {
  return run.dispatch({ type: "CLOSE_FEEDBACK" });
}

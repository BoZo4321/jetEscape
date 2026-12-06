import { run } from "./run";

export function submitActive(correct: boolean): boolean {
  const ch = run.activeChallenge();
  if (!ch) return false;
  let changed = false;
  for (const o of ch.objectives)
    changed = run.dispatch({ type: "SUBMIT", objectiveId: o.id, answer: { kind: "placeholder", correct } }) || changed;
  return changed;
}

export function skipActive(): boolean {
  return run.dispatch({ type: "SKIP" });
}

export function closeFeedback(): boolean {
  return run.dispatch({ type: "CLOSE_FEEDBACK" });
}

export function submitObjective(suffix: string, correct: boolean): boolean {
  const o = run.activeChallenge()?.objectives.find((x) => x.id === suffix || x.id.endsWith("." + suffix));
  if (!o) return false;
  return run.dispatch({ type: "SUBMIT", objectiveId: o.id, answer: { kind: "placeholder", correct } });
}
